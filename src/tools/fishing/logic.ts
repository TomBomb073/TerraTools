export const DEFAULT_DIP_PX = 6;
export const DEFAULT_TOLERANCE = 32;
export const DEFAULT_SETTLE_S = 1.25;
export const DEFAULT_REEL_S = 1.2;
export const DEFAULT_MISS_S = 5;
export const DEFAULT_COLOR_RGB: [number, number, number] = [214, 56, 48];

export type CastAim = "bottom-right" | "right";

const CAST_INSET = 6;

/** A corner of the view, in screen pixels. Right is the top-right corner. */
export function castPoint(
  region: { x: number; y: number; width: number; height: number },
  aim: CastAim,
): [number, number] {
  const x = region.x + region.width - CAST_INSET;
  const y = aim === "right" ? region.y + CAST_INSET : region.y + region.height - CAST_INSET;
  return [x, y];
}

const CORE = 6;
const VANISH_FRAMES = 4;
const EVENT_COOLDOWN_S = 0.75;

export interface Detection {
  cx: number;
  cy: number;
  x: number;
  y: number;
  w: number;
  h: number;
  area: number;
  /** 0–1. How strongly this blob matches a bobber rather than a color patch. */
  confidence: number;
}

export interface TrackReading {
  detection: Detection | null;
  baselineY: number | null;
  dy: number | null;
  stable: boolean;
  event: "dip" | "vanish" | null;
}

export interface FisherStep {
  kind: string;
  click: [number, number] | null;
  detail: string;
  resetTracker: boolean;
}

function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  if (ordered.length % 2) return ordered[mid];
  return (ordered[mid - 1] + ordered[mid]) / 2;
}

export class MotionTracker {
  private ys: number[] = [];
  private baseline: number | null = null;
  stable = false;
  private hadLock = false;
  private missing = 0;
  private coolUntil = 0;
  lastDetection: Detection | null = null;

  reset(): void {
    this.ys = [];
    this.baseline = null;
    this.stable = false;
    this.hadLock = false;
    this.missing = 0;
    this.coolUntil = 0;
    this.lastDetection = null;
  }

  push(detection: Detection | null, now: number, dipPx: number, allowVanish: boolean): TrackReading {
    if (detection === null) {
      this.missing += 1;
      let event: TrackReading["event"] = null;
      if (allowVanish && this.hadLock && this.missing >= VANISH_FRAMES && now >= this.coolUntil) {
        event = "vanish";
        this.consume(now);
      }
      return { detection: null, baselineY: this.baseline, dy: null, stable: this.stable, event };
    }

    this.missing = 0;
    this.lastDetection = detection;
    const depth = detection.y + detection.h;
    this.ys.push(depth);
    if (this.ys.length > 24) this.ys.shift();

    let baseline: number | null = null;
    let stable = false;
    let dy: number | null = null;
    let event: TrackReading["event"] = null;
    if (this.ys.length >= CORE + 1) {
      const core = this.ys.slice(-(CORE + 1), -1);
      const spread = Math.max(...core) - Math.min(...core);
      baseline = median(core);
      stable = spread <= Math.max(4, dipPx);
      dy = depth - baseline;
      this.hadLock = true;
      const jump = depth - this.ys[this.ys.length - 4];
      if (dy >= dipPx && jump >= dipPx * 0.55 && now >= this.coolUntil) {
        event = "dip";
        this.consume(now);
      }
    }
    this.baseline = event ? null : baseline;
    this.stable = event ? false : stable;
    return { detection, baselineY: baseline, dy, stable, event };
  }

  private consume(now: number): void {
    this.coolUntil = now + EVENT_COOLDOWN_S;
    this.ys = [];
    this.stable = false;
    this.baseline = null;
    this.missing = 0;
  }
}

export class Fisher {
  phase = "idle";
  casts = 0;
  bites = 0;
  private phaseT = 0;
  private sawBobber = false;

  constructor(
    readonly settleS = DEFAULT_SETTLE_S,
    readonly reelS = DEFAULT_REEL_S,
    readonly missedCastS = DEFAULT_MISS_S,
  ) {}

  start(now: number, bobberReady: boolean): string {
    this.phaseT = now;
    this.sawBobber = bobberReady;
    if (bobberReady) {
      this.phase = "watching";
      return "Armed on the hook already in view";
    }
    this.phase = "cast";
    return "Casting";
  }

  stop(): void {
    this.phase = "idle";
    this.sawBobber = false;
  }

  update(reading: TrackReading, clickXy: [number, number], now: number): FisherStep {
    const none = (): FisherStep => ({ kind: "", click: null, detail: "", resetTracker: false });
    if (this.phase === "idle") return none();

    if (this.phase === "cast") {
      this.phase = "settling";
      this.phaseT = now;
      this.casts += 1;
      this.sawBobber = false;
      return {
        kind: "cast",
        click: clickXy,
        detail: this.casts === 1 ? "Clicked to cast" : "Clicked to recast",
        resetTracker: false,
      };
    }

    if (this.phase === "settling") {
      if (now - this.phaseT >= this.settleS) {
        this.phase = "watching";
        this.phaseT = now;
        this.sawBobber = false;
        return { kind: "reset", click: null, detail: "", resetTracker: true };
      }
      return none();
    }

    if (this.phase === "watching") {
      if (reading.detection) this.sawBobber = true;
      if ((reading.event === "dip" || reading.event === "vanish") && this.sawBobber) {
        this.phase = "reeling";
        this.phaseT = now;
        this.bites += 1;
        const detail =
          reading.event === "dip" && reading.dy != null
            ? `Clicked to reel — bobber dipped ${Math.round(reading.dy)}px`
            : reading.event === "dip"
              ? "Clicked to reel — bobber dipped"
              : "Clicked to reel — bobber disappeared";
        return { kind: "reel", click: clickXy, detail, resetTracker: false };
      }
      if (!this.sawBobber && reading.detection === null && now - this.phaseT >= this.missedCastS) {
        this.phase = "cast";
        this.phaseT = now;
        return { kind: "miss", click: null, detail: "No hook landed, casting again", resetTracker: false };
      }
      return none();
    }

    if (this.phase === "reeling" && now - this.phaseT >= this.reelS) {
      this.phase = "cast";
      this.phaseT = now;
    }
    return none();
  }
}
