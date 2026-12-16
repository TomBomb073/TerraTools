import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { BackButton } from "../../ui/BackButton";
import { bobberOverlay, locateBobber, sampleColor } from "./detector";
import { SegmentedControl } from "../../ui/SegmentedControl";
import {
  DEFAULT_COLOR_RGB,
  DEFAULT_DIP_PX,
  DEFAULT_MISS_S,
  DEFAULT_REEL_S,
  DEFAULT_SETTLE_S,
  DEFAULT_TOLERANCE,
  Fisher,
  MotionTracker,
  castPoint,
  type CastAim,
  type Detection,
} from "./logic";
import { captureRegion, desktopAvailable, mouseClick, mouseMove, pngToImageData, snipRegion } from "./native";

interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

const TARGET_FRAME_MS = 1000 / 30;

export function FishingTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(true);
  const paused = useRef(false);
  const generation = useRef(0);
  const activeRef = useRef(false);
  const regionRef = useRef<Region | null>(null);
  const colorRef = useRef<[number, number, number]>(DEFAULT_COLOR_RGB);
  const toleranceRef = useRef(DEFAULT_TOLERANCE);
  const dipRef = useRef(DEFAULT_DIP_PX);
  const settleRef = useRef(DEFAULT_SETTLE_S);
  const reelRef = useRef(DEFAULT_REEL_S);
  const missRef = useRef(DEFAULT_MISS_S);
  const castAimRef = useRef<CastAim>("bottom-right");
  const frameRef = useRef<ImageData | null>(null);
  const tracker = useRef(new MotionTracker());
  const fisher = useRef(new Fisher());
  const statusText = useRef("Snip the water the bobber will land in.");

  const [desktop] = useState(desktopAvailable);
  const [region, setRegion] = useState<Region | null>(null);
  const [status, setStatus] = useState(statusText.current);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [fps, setFps] = useState(0);
  const [dip, setDip] = useState(DEFAULT_DIP_PX);
  const [settle, setSettle] = useState(DEFAULT_SETTLE_S);
  const [reel, setReel] = useState(DEFAULT_REEL_S);
  const [miss, setMiss] = useState(DEFAULT_MISS_S);
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE);
  const [color, setColor] = useState<[number, number, number]>(DEFAULT_COLOR_RGB);
  const [castAim, setCastAim] = useState<CastAim>("bottom-right");

  function showStatus(text: string) {
    if (statusText.current === text) return;
    statusText.current = text;
    setStatus(text);
  }

  useEffect(() => {
    live.current = true;
    let frames = 0;
    let windowStart = performance.now();

    const tick = async () => {
      while (live.current) {
        const started = performance.now();
        const area = regionRef.current;
        if (area && !paused.current) {
          const gen = generation.current;
          try {
            const shot = await captureRegion(area.x, area.y, area.width, area.height);
            if (!live.current || paused.current || gen !== generation.current) continue;
            const pixels = await pngToImageData(shot.pngBase64);
            frameRef.current = pixels;
            const canvas = canvasRef.current;
            const context = canvas?.getContext("2d");
            if (canvas && context) {
              if (canvas.width !== pixels.width || canvas.height !== pixels.height) {
                canvas.width = pixels.width;
                canvas.height = pixels.height;
              }
              context.putImageData(pixels, 0, 0);
              const previous = tracker.current.lastDetection
                ? ([tracker.current.lastDetection.cx, tracker.current.lastDetection.cy] as [number, number])
                : null;
              const detection = locateBobber(
                pixels.data,
                pixels.width,
                pixels.height,
                colorRef.current,
                toleranceRef.current,
                previous,
              );
              if (detection) drawBobber(context, detection);
              drawCastCorner(context, pixels.width, pixels.height, castAimRef.current);
              if (activeRef.current) {
                const now = seconds();
                const reading = tracker.current.push(
                  detection,
                  now,
                  dipRef.current,
                  fisher.current.phase === "watching",
                );
                const clickAt = castPoint(area, castAimRef.current);
                await mouseMove(clickAt[0], clickAt[1]);
                const step = fisher.current.update(reading, clickAt, now);
                if (step.resetTracker) tracker.current.reset();
                if (step.click) await mouseClick(clickAt[0], clickAt[1]);
                if (step.detail) showStatus(step.detail);
              }
            }
            frames += 1;
            const elapsed = performance.now() - windowStart;
            if (elapsed >= 500) {
              setFps(Math.round((frames * 1000) / elapsed));
              frames = 0;
              windowStart = performance.now();
            }
          } catch (error) {
            if (live.current) showStatus(message(error));
            await sleep(250);
          }
        }
        const remain = TARGET_FRAME_MS - (performance.now() - started);
        await sleep(remain > 0 ? remain : 16);
      }
    };

    void tick();
    return () => {
      live.current = false;
      activeRef.current = false;
    };
  }, []);

  async function snip() {
    generation.current += 1;
    paused.current = true;
    setBusy(true);
    try {
      const picked = await snipRegion();
      if (!picked) {
        showStatus(regionRef.current ? "Kept the previous water." : "Snip cancelled.");
        return;
      }
      regionRef.current = picked;
      setRegion(picked);
      frameRef.current = null;
      tracker.current.reset();
      setFps(0);
      showStatus("Click the bobber in the preview to set its color, then Start.");
    } catch (error) {
      showStatus(message(error));
    } finally {
      paused.current = false;
      setBusy(false);
    }
  }

  function start() {
    if (!regionRef.current) return;
    fisher.current = new Fisher(settleRef.current, reelRef.current, missRef.current);
    tracker.current.reset();
    const frame = frameRef.current;
    const seen = frame
      ? locateBobber(frame.data, frame.width, frame.height, colorRef.current, toleranceRef.current, null) !== null
      : false;
    const text = fisher.current.start(seconds(), seen);
    activeRef.current = true;
    setActive(true);
    showStatus(text);
  }

  function stop() {
    if (!activeRef.current) return;
    activeRef.current = false;
    fisher.current.stop();
    tracker.current.reset();
    setActive(false);
    showStatus("Stopped.");
  }

  const stopRef = useRef(stop);
  stopRef.current = stop;

  useEffect(() => {
    if (!desktop) return;
    let alive = true;
    let unlisten: (() => void) | undefined;
    void listen("fishing-stop", () => stopRef.current()).then((fn) => {
      if (alive) unlisten = fn;
      else fn();
    });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, [desktop]);

  function sample(event: ReactMouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * frame.width;
    const y = ((event.clientY - rect.top) / rect.height) * frame.height;
    const picked = sampleColor(frame.data, frame.width, frame.height, x, y);
    if (!picked) return;
    colorRef.current = picked;
    setColor(picked);
  }

  return (
    <main className="page">
      <div className="row">
        <BackButton />
      </div>
      <p className="lede">A bite is a sharp downward jerk of the bobber. The click stays in the chosen corner of the water, away from where you stand.</p>
      {!desktop && <p className="notice">Screen capture and mouse control run in the TerraTools desktop window, not in a browser tab.</p>}
      <div className="split">
        <section className="panel">
          <canvas
            ref={canvasRef}
            className="preview"
            onClick={sample}
            title="Click the bobber to set its color"
          />
          <p>{status}</p>
          {region && <p>Water {region.width}×{region.height} at {region.x}, {region.y}. Preview {fps} fps.</p>}
        </section>
        <aside className="panel">
          <div className="row" style={{ marginBottom: "0.6rem" }}>
            <button className="ghost" disabled={!desktop || busy || active} onClick={() => void snip()}>Snip water</button>
            <button className="solid" disabled={!desktop || !region || active} onClick={start}>Start</button>
            <button className="ghost" disabled={!active} onClick={stop}>Stop</button>
          </div>
          {desktop && <p style={{ margin: "0 0 0.7rem" }}>Backspace stops fishing even while Terraria is the window in front.</p>}
          <div style={{ marginBottom: "0.7rem" }}>
            <p style={{ margin: "0 0 0.35rem" }}>Cast click</p>
            <SegmentedControl
              label="Cast click"
              options={["Bottom right", "Top right"]}
              value={castAim === "right" ? "Top right" : "Bottom right"}
              onChange={(option) => {
                const next: CastAim = option === "Top right" ? "right" : "bottom-right";
                castAimRef.current = next;
                setCastAim(next);
              }}
            />
          </div>
          <NumberField label="Dip (px)" value={dip} onChange={(value) => { dipRef.current = value; setDip(value); }} />
          <NumberField label="Settle (s)" value={settle} onChange={(value) => { settleRef.current = value; setSettle(value); }} />
          <NumberField label="Reel (s)" value={reel} onChange={(value) => { reelRef.current = value; setReel(value); }} />
          <NumberField label="Miss (s)" value={miss} onChange={(value) => { missRef.current = value; setMiss(value); }} />
          <NumberField label="Color tolerance" value={tolerance} onChange={(value) => { toleranceRef.current = value; setTolerance(value); }} />
          <p>
            <span className="swatch" style={{ background: `rgb(${color[0]}, ${color[1]}, ${color[2]})` }} />
            Bobber color {color.join(", ")}. Click the preview to sample a new one.
          </p>
        </aside>
      </div>
    </main>
  );
}

function drawCastCorner(context: CanvasRenderingContext2D, width: number, height: number, aim: CastAim) {
  const inset = 6;
  const x = width - inset;
  const y = aim === "right" ? inset : height - inset;
  context.save();
  context.strokeStyle = "#3DDC78";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x - 7, y);
  context.lineTo(x + 7, y);
  context.moveTo(x, y - 7);
  context.lineTo(x, y + 7);
  context.stroke();
  context.restore();
}

function drawBobber(context: CanvasRenderingContext2D, detection: Detection) {
  const { x, y, w, h } = detection;
  const caption = bobberOverlay(detection);
  context.save();
  context.strokeStyle = "#3DDC78";
  context.lineWidth = 2;
  context.strokeRect(x + 0.5, y + 0.5, Math.max(w - 1, 1), Math.max(h - 1, 1));
  context.font = "700 10px Segoe UI, sans-serif";
  context.textBaseline = caption.above ? "bottom" : "top";
  const textY = caption.above ? y - 4 : y + h + 4;
  const paint = (text: string, tx: number, align: CanvasTextAlign) => {
    context.textAlign = align;
    context.lineWidth = 2;
    context.strokeStyle = "#181931";
    context.strokeText(text, tx, textY);
    context.fillStyle = "#F9C6C8";
    context.fillText(text, tx, textY);
  };
  paint(caption.label, x, "left");
  paint(caption.percent, x + w, "right");
  context.restore();
}

function seconds(): number {
  return performance.now() / 1000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Something went wrong";
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="row" style={{ marginBottom: "0.4rem" }}>
      <span style={{ width: "9rem" }}>{label}</span>
      <input type="number" value={value} step="0.05" onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}
