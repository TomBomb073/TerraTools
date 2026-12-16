import { describe, expect, it } from "vitest";
import { bobberOverlay, locateBobber, sampleColor } from "./detector";
import { Detection, Fisher, MotionTracker, castPoint, type TrackReading } from "./logic";

function feed(samples: Array<number | null>, dip = 8, vanish = true) {
  const tracker = new MotionTracker();
  const readings = [];
  let now = 0;
  for (const sample of samples) {
    const detection = sample == null ? null : { cx: 10, cy: sample, x: 5, y: sample, w: 8, h: 8, area: 64, confidence: 1 };
    readings.push(tracker.push(detection, now, dip, vanish));
    now += 0.03;
  }
  return readings;
}

const none = (): TrackReading => ({ detection: null, baselineY: null, dy: null, stable: false, event: null });

function frame(width: number, height: number, fills: Array<[number, number, number, number, number, number, number]>) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (const [x0, y0, x1, y1, r, g, b] of fills) {
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const offset = (y * width + x) * 4;
        pixels[offset] = r;
        pixels[offset + 1] = g;
        pixels[offset + 2] = b;
        pixels[offset + 3] = 255;
      }
    }
  }
  return pixels;
}

describe("cast click", () => {
  const region = { x: 100, y: 80, width: 200, height: 120 };

  it("aims at the bottom-right corner", () => {
    expect(castPoint(region, "bottom-right")).toEqual([294, 194]);
  });

  it("aims at the top-right corner", () => {
    expect(castPoint(region, "right")).toEqual([294, 86]);
  });
});

describe("bobber motion", () => {
  it("reports a dip after a steady rest", () => {
    const readings = feed([...Array(8).fill(100), 114]);
    expect(readings[6].event).toBeNull();
    expect(readings[6].stable).toBe(true);
    expect(readings.at(-1)?.event).toBe("dip");
    expect(readings.at(-1)?.dy ?? 0).toBeGreaterThan(8);
  });

  it("ignores jitter and a slow drift", () => {
    expect(feed([100, 102, 99, 101, 100, 103, 99, 101, 104]).every((item) => item.event == null)).toBe(true);
    expect(feed(Array.from({ length: 30 }, (_, index) => 100 + index)).every((item) => item.event == null)).toBe(true);
  });

  it("treats a dunk as a bite and a gentle bob as waiting", () => {
    const wave = Array.from({ length: 20 }, (_, index) => 100 + (Math.floor(index / 2) % 2 === 0 ? 4 : -4));
    expect(feed(wave).every((item) => item.event == null)).toBe(true);
    expect(feed([...wave, 118]).at(-1)?.event).toBe("dip");
  });

  it("can report a vanished hook only after it was locked", () => {
    expect(feed([...Array(30).fill(80), null, null, null, null]).at(-1)?.event).toBe("vanish");
    expect(feed([...Array(30).fill(80), null, null, null, null], 8, false).every((item) => item.event == null)).toBe(true);
    expect(feed(Array(12).fill(null)).every((item) => item.event == null)).toBe(true);
  });
});

describe("fishing loop", () => {
  it("casts once, then waits", () => {
    const fisher = new Fisher(1, 1, 5);
    expect(fisher.start(0, false)).toContain("Cast");
    const step = fisher.update(none(), [40, 50], 0.1);
    expect(step.kind).toBe("cast");
    expect(step.click).toEqual([40, 50]);
    expect(fisher.casts).toBe(1);
    expect(fisher.update(none(), [40, 50], 0.2).click).toBeNull();
    expect(fisher.phase).toBe("settling");
  });

  it("arms on a visible hook and reels on a dip", () => {
    const fisher = new Fisher();
    fisher.start(0, true);
    expect(fisher.update(none(), [3, 4], 0.2).click).toBeNull();
    const bite: TrackReading = {
      detection: { cx: 3, cy: 20, x: 0, y: 16, w: 6, h: 8, area: 40, confidence: 1 },
      baselineY: 8,
      dy: 12,
      stable: true,
      event: "dip",
    };
    const step = fisher.update(bite, [3, 4], 0.4);
    expect(step.kind).toBe("reel");
    expect(fisher.bites).toBe(1);
    expect(fisher.update(bite, [3, 4], 0.6).click).toBeNull();
  });

  it("recasts a miss and keeps a hook that was seen", () => {
    const fisher = new Fisher(1, 1, 5);
    fisher.start(0, false);
    fisher.update(none(), [9, 9], 0);
    expect(fisher.update(none(), [9, 9], 1.1).resetTracker).toBe(true);
    expect(fisher.update(none(), [9, 9], 6.2).kind).toBe("miss");
    expect(fisher.update(none(), [9, 9], 6.3).kind).toBe("cast");
    expect(fisher.casts).toBe(2);

    const patient = new Fisher(0.5, 1, 2);
    patient.start(0, false);
    patient.update(none(), [1, 1], 0);
    patient.update(none(), [1, 1], 0.6);
    const seen: TrackReading = {
      detection: { cx: 4, cy: 10, x: 0, y: 8, w: 6, h: 6, area: 30, confidence: 1 } satisfies Detection,
      baselineY: 10,
      dy: 0,
      stable: false,
      event: null,
    };
    patient.update(seen, [1, 1], 0.8);
    expect(patient.update(none(), [1, 1], 6).kind).not.toBe("miss");
    expect(patient.phase).toBe("watching");
  });
});

describe("bobber finder", () => {
  it("finds the red blob and ignores a distant one while tracking", () => {
    const found = locateBobber(frame(100, 80, [[40, 30, 52, 42, 220, 40, 40]]), 100, 80, [220, 40, 40], 20);
    expect(found?.cx).toBeCloseTo(45.5, 0);
    expect(found?.cy).toBeCloseTo(35.5, 0);
    const tracked = locateBobber(
      frame(220, 200, [
        [20, 20, 32, 32, 210, 30, 30],
        [170, 160, 182, 172, 210, 30, 30],
      ]),
      220,
      200,
      [210, 30, 30],
      24,
      [26, 26],
    );
    expect(tracked && tracked.cx < 50 && tracked.cy < 50).toBe(true);
    expect(locateBobber(frame(40, 40, []), 40, 40, [200, 0, 0], 10)).toBeNull();
  });

  it("trusts a compact bobber over a long streak of the same color", () => {
    const pixels = frame(120, 40, [
      [8, 12, 20, 24, 210, 40, 40],
      [30, 18, 110, 20, 210, 40, 40],
    ]);
    const found = locateBobber(pixels, 120, 40, [210, 40, 40], 24);
    expect(found?.cx ?? 0).toBeLessThan(25);
    expect(found?.confidence ?? 0).toBeGreaterThan(0.7);
    expect(locateBobber(frame(80, 20, [[0, 8, 80, 10, 210, 40, 40]]), 80, 20, [210, 40, 40], 24)).toBeNull();
  });

  it("scores an exact color higher than a washed-out one", () => {
    const exact = locateBobber(frame(40, 40, [[10, 10, 24, 24, 200, 30, 30]]), 40, 40, [200, 30, 30], 40);
    const pale = locateBobber(frame(40, 40, [[10, 10, 24, 24, 170, 50, 50]]), 40, 40, [200, 30, 30], 40);
    expect(exact?.confidence ?? 0).toBeGreaterThan(pale?.confidence ?? 1);
  });

  it("places the bobber caption above the box and the percent at the right", () => {
    const overlay = bobberOverlay({ cx: 16, cy: 30, x: 10, y: 24, w: 12, h: 14, area: 80, confidence: 0.864 });
    expect(overlay).toEqual({ label: "bobber", percent: "86%", above: true });
    expect(bobberOverlay({ cx: 4, cy: 4, x: 1, y: 2, w: 8, h: 8, area: 40, confidence: 0.5 }).above).toBe(false);
  });

  it("averages a sampled patch", () => {
    const pixels = frame(20, 20, [[8, 8, 13, 13, 200, 20, 10]]);
    expect(sampleColor(pixels, 20, 20, 10, 10, 1)).toEqual([200, 20, 10]);
  });
});
