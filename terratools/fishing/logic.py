"""Bobber motion and the cast / watch / reel loop.

Pure logic: no screen capture and no mouse. The session feeds it detections.
"""

from collections import deque
from dataclasses import dataclass


DEFAULT_DIP_PX = 6.0
DEFAULT_TOLERANCE = 32
DEFAULT_SETTLE_S = 1.25
DEFAULT_REEL_S = 1.2
DEFAULT_MISS_S = 5.0
# BGR. Close to the red on a wooden fishing bobber; resample by clicking the live view.
DEFAULT_COLOR_BGR = (48, 56, 214)

_CORE = 6
# A bite often hides the sprite for only a few frames as it dunks.
_VANISH_FRAMES = 4
_EVENT_COOLDOWN_S = 0.75


@dataclass(frozen=True)
class Detection:
    cx: float
    cy: float
    x: int
    y: int
    w: int
    h: int
    area: float


@dataclass(frozen=True)
class TrackReading:
    detection: Detection | None
    baseline_y: float | None
    dy: float | None
    stable: bool
    event: str | None


@dataclass(frozen=True)
class FisherStep:
    kind: str = ""
    click: tuple[int, int] | None = None
    detail: str = ""
    reset_tracker: bool = False


def _median(values) -> float:
    ordered = sorted(values)
    count = len(ordered)
    mid = count // 2
    if count % 2:
        return float(ordered[mid])
    return (ordered[mid - 1] + ordered[mid]) / 2.0


class MotionTracker:
    """Watches the hook float and reports the sharp downward bob of a bite.

    The float keeps bobbing gently while it waits. A catch is a fast jerk
    downward (or the sprite vanishing as it dunks), not a period of stillness.
    """

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.ys: deque[float] = deque(maxlen=24)
        self.baseline: float | None = None
        self.stable = False
        self.had_lock = False
        self.missing = 0
        self.cool_until = 0.0
        self.last_detection: Detection | None = None

    def push(
        self,
        detection: Detection | None,
        now: float,
        dip_px: float,
        allow_vanish: bool,
    ) -> TrackReading:
        if detection is None:
            self.missing += 1
            event = None
            if (
                allow_vanish
                and self.had_lock
                and self.missing >= _VANISH_FRAMES
                and now >= self.cool_until
            ):
                event = "vanish"
                self._consume_event(now)
            return TrackReading(None, self.baseline, None, self.stable, event)

        self.missing = 0
        self.last_detection = detection
        # Bottom edge of the sprite. A bite pulls that edge down the screen.
        depth = float(detection.y + detection.h)
        self.ys.append(depth)

        baseline = None
        stable = False
        dy = None
        event = None
        if len(self.ys) >= _CORE + 1:
            core = list(self.ys)[-(_CORE + 1) : -1]
            spread = max(core) - min(core)
            baseline = _median(core)
            # "Steady" is only a status for the panel. Idle ripples must not
            # block a bite, so a catch does not depend on this flag.
            stable = spread <= max(4.0, float(dip_px))
            dy = depth - baseline
            self.had_lock = True
            # How far it dropped over the last few frames. A real bob is abrupt.
            # A slow drift down the water is not.
            jump = depth - self.ys[-4]
            if (
                dy >= float(dip_px)
                and jump >= float(dip_px) * 0.55
                and now >= self.cool_until
            ):
                event = "dip"
                self._consume_event(now)

        self.baseline = None if event else baseline
        self.stable = False if event else stable
        return TrackReading(detection, baseline, dy, stable, event)

    def _consume_event(self, now: float) -> None:
        self.cool_until = now + _EVENT_COOLDOWN_S
        self.ys.clear()
        self.stable = False
        self.baseline = None
        self.missing = 0


class Fisher:
    """Casts, waits for a bite signal, reels, then casts again."""

    def __init__(
        self,
        settle_s: float = DEFAULT_SETTLE_S,
        reel_s: float = DEFAULT_REEL_S,
        missed_cast_s: float = DEFAULT_MISS_S,
    ) -> None:
        self.settle_s = settle_s
        self.reel_s = reel_s
        self.missed_cast_s = missed_cast_s
        self.phase = "idle"
        self.phase_t = 0.0
        self.casts = 0
        self.bites = 0
        self._saw_bobber = False

    def start(self, now: float, bobber_ready: bool) -> str:
        self.phase_t = now
        self._saw_bobber = bobber_ready
        if bobber_ready:
            self.phase = "watching"
            return "Armed on the hook already in view"
        self.phase = "cast"
        return "Casting"

    def stop(self) -> None:
        self.phase = "idle"
        self._saw_bobber = False

    def update(
        self,
        reading: TrackReading,
        click_xy: tuple[int, int],
        now: float,
    ) -> FisherStep:
        if self.phase == "idle":
            return FisherStep()

        if self.phase == "cast":
            self.phase = "settling"
            self.phase_t = now
            self.casts += 1
            self._saw_bobber = False
            return FisherStep(kind="cast", click=click_xy, detail="Cast")

        if self.phase == "settling":
            if now - self.phase_t >= self.settle_s:
                self.phase = "watching"
                self.phase_t = now
                self._saw_bobber = False
                return FisherStep(kind="reset", reset_tracker=True)
            return FisherStep()

        if self.phase == "watching":
            if reading.detection is not None:
                self._saw_bobber = True
            if reading.event in ("dip", "vanish") and self._saw_bobber:
                self.phase = "reeling"
                self.phase_t = now
                self.bites += 1
                if reading.event == "dip" and reading.dy is not None:
                    detail = f"Reel — hook dipped {reading.dy:.0f}px"
                elif reading.event == "dip":
                    detail = "Reel — hook dipped"
                else:
                    detail = "Reel — hook disappeared"
                return FisherStep(kind="reel", click=click_xy, detail=detail)
            if (
                not self._saw_bobber
                and reading.detection is None
                and now - self.phase_t >= self.missed_cast_s
            ):
                self.phase = "cast"
                self.phase_t = now
                return FisherStep(kind="miss", detail="No hook landed, casting again")
            return FisherStep()

        if self.phase == "reeling":
            if now - self.phase_t >= self.reel_s:
                self.phase = "cast"
                self.phase_t = now
            return FisherStep()

        return FisherStep()
