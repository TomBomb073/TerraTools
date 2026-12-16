"""Capture a screen region, track the hook, and click when it bites.

The worker thread owns capture and the mouse. The UI only reads snapshots and
drops thread-safe requests in.
"""

from __future__ import annotations

import ctypes
import queue
import sys
import threading
import time
from collections import deque
from dataclasses import dataclass

import mss
import numpy as np
from pynput import keyboard

from terratools.fishing.detector import locate_bobber, render_preview
from terratools.fishing.logic import (
    DEFAULT_COLOR_BGR,
    DEFAULT_DIP_PX,
    DEFAULT_MISS_S,
    DEFAULT_REEL_S,
    DEFAULT_SETTLE_S,
    DEFAULT_TOLERANCE,
    Fisher,
    MotionTracker,
)


@dataclass
class Snapshot:
    seq: int
    raw_bgr: np.ndarray | None
    display_rgb: np.ndarray | None
    phase: str
    fishing: bool
    casts: int
    bites: int
    fps: float
    error: str
    color_bgr: tuple[int, int, int]
    region: tuple[int, int, int, int] | None
    bobber_found: bool
    bobber_xy: tuple[float, float] | None
    baseline_y: float | None
    dy: float | None
    stable: bool
    area: float | None
    event: str | None
    event_at: float


@dataclass(frozen=True)
class _Config:
    tolerance: int
    dip_px: float
    settle_s: float
    reel_s: float
    allow_vanish: bool
    beep: bool
    color_bgr: tuple[int, int, int]
    color_gen: int
    region: tuple[int, int, int, int] | None
    region_gen: int


def _empty_snapshot() -> Snapshot:
    return Snapshot(
        seq=0,
        raw_bgr=None,
        display_rgb=None,
        phase="idle",
        fishing=False,
        casts=0,
        bites=0,
        fps=0.0,
        error="",
        color_bgr=DEFAULT_COLOR_BGR,
        region=None,
        bobber_found=False,
        bobber_xy=None,
        baseline_y=None,
        dy=None,
        stable=False,
        area=None,
        event=None,
        event_at=0.0,
    )


class FishingSession:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._cfg_lock = threading.Lock()
        self._life_lock = threading.Lock()
        self._shutdown = threading.Event()
        self._fishing = threading.Event()
        self._start_pending = threading.Event()
        self._shut = False

        self._tolerance = DEFAULT_TOLERANCE
        self._dip_px = DEFAULT_DIP_PX
        self._settle_s = DEFAULT_SETTLE_S
        self._reel_s = DEFAULT_REEL_S
        self._allow_vanish = True
        self._beep = True
        self._color_bgr = DEFAULT_COLOR_BGR
        self._color_gen = 0
        self._region: tuple[int, int, int, int] | None = None
        self._region_gen = 0

        self._snap = _empty_snapshot()
        self.logs: queue.Queue[str] = queue.Queue()
        self._tracker = MotionTracker()
        self._fisher = Fisher()
        self._trail: deque[tuple[int, int]] = deque(maxlen=24)
        self._applied_color_gen = 0
        self._applied_region_gen = 0
        self._previous: tuple[float, float] | None = None
        self._fps = 0.0
        self._last_tick = time.perf_counter()
        self._seq = 0
        self._last_event = ""
        self._last_event_at = 0.0
        self._period = 1 / 60

        self._hotkeys = keyboard.Listener(on_press=self._on_key)
        self._hotkeys.daemon = True
        self._thread = threading.Thread(target=self._loop, name="fishing-capture", daemon=True)
        try:
            self._hotkeys.start()
        except Exception as exc:
            self._log(f"Global stop key unavailable ({exc}). Use the Stop button.")
        self._thread.start()

    def snapshot(self) -> Snapshot:
        with self._lock:
            return self._snap

    def is_fishing(self) -> bool:
        return self._fishing.is_set()

    def set_region(self, region: tuple[int, int, int, int] | None) -> None:
        with self._cfg_lock:
            self._region = region
            self._region_gen += 1

    def set_color(self, bgr: tuple[int, int, int]) -> None:
        with self._cfg_lock:
            self._color_bgr = tuple(int(c) for c in bgr)
            self._color_gen += 1

    def set_tolerance(self, value: int) -> None:
        with self._cfg_lock:
            self._tolerance = int(value)

    def set_dip(self, value: float) -> None:
        with self._cfg_lock:
            self._dip_px = float(value)

    def set_settle(self, value: float) -> None:
        with self._cfg_lock:
            self._settle_s = float(value)

    def set_reel(self, value: float) -> None:
        with self._cfg_lock:
            self._reel_s = float(value)

    def set_allow_vanish(self, value: bool) -> None:
        with self._cfg_lock:
            self._allow_vanish = bool(value)

    def set_beep(self, value: bool) -> None:
        with self._cfg_lock:
            self._beep = bool(value)

    def request_start(self) -> None:
        with self._cfg_lock:
            has_region = self._region is not None
        if not has_region:
            self._log("Select a region first")
            return
        if not self._fishing.is_set():
            self._fishing.set()
            self._start_pending.set()

    def request_stop(self) -> None:
        if self._fishing.is_set():
            self._fishing.clear()
            self._start_pending.clear()
            self._log("Stopped — mouse released")

    def shutdown(self) -> None:
        with self._life_lock:
            if self._shut:
                return
            self._shut = True
        self._fishing.clear()
        self._shutdown.set()
        self._thread.join(timeout=2.0)
        try:
            self._hotkeys.stop()
        except Exception:
            pass

    def _on_key(self, key) -> None:
        if key in (keyboard.Key.f8, keyboard.Key.esc):
            self.request_stop()

    def _log(self, text: str) -> None:
        stamp = time.strftime("%H:%M:%S")
        self.logs.put(f"{stamp}  {text}")

    def _read_config(self) -> _Config:
        with self._cfg_lock:
            return _Config(
                tolerance=self._tolerance,
                dip_px=self._dip_px,
                settle_s=self._settle_s,
                reel_s=self._reel_s,
                allow_vanish=self._allow_vanish,
                beep=self._beep,
                color_bgr=self._color_bgr,
                color_gen=self._color_gen,
                region=self._region,
                region_gen=self._region_gen,
            )

    def _loop(self) -> None:
        try:
            with mss.MSS() as grabber:
                while not self._shutdown.is_set():
                    started = time.perf_counter()
                    try:
                        self._tick(grabber)
                    except Exception as exc:
                        self._publish_error(str(exc))
                    remaining = self._period - (time.perf_counter() - started)
                    if remaining > 0:
                        time.sleep(remaining)
        except Exception as exc:
            self._publish_error(str(exc))

    def _tick(self, grabber: mss.MSS) -> None:
        now = time.monotonic()
        config = self._read_config()
        self._fisher.settle_s = config.settle_s
        self._fisher.reel_s = config.reel_s
        self._fisher.missed_cast_s = DEFAULT_MISS_S

        if config.color_gen != self._applied_color_gen:
            self._applied_color_gen = config.color_gen
            self._tracker.reset()
            self._trail.clear()
            self._previous = None

        if config.region_gen != self._applied_region_gen:
            self._applied_region_gen = config.region_gen
            self._tracker.reset()
            self._trail.clear()
            self._previous = None
            if self._fishing.is_set():
                self.request_stop()

        if self._start_pending.is_set():
            self._start_pending.clear()
            # A hook already on screen means wait for the bite. Clicking now
            # would reel the line in before the fish gets to it.
            ready = self._tracker.last_detection is not None
            message = self._fisher.start(now, ready)
            self._log(message)

        if not self._fishing.is_set() and self._fisher.phase != "idle":
            self._fisher.stop()

        raw = None
        display = None
        error = ""
        reading = None

        if config.region is not None:
            left, top, width, height = config.region
            shot = grabber.grab({"left": left, "top": top, "width": width, "height": height})
            raw = np.array(shot, dtype=np.uint8)[:, :, :3].copy()
            found = locate_bobber(raw, config.color_bgr, config.tolerance, self._previous)
            reading = self._tracker.push(found, now, config.dip_px, config.allow_vanish)
            if reading.detection is not None:
                self._previous = (reading.detection.cx, reading.detection.cy)
                self._trail.append(
                    (int(round(reading.detection.cx)), int(round(reading.detection.cy)))
                )
            elif reading.event == "vanish":
                self._previous = None

            if reading.event:
                self._last_event = reading.event
                self._last_event_at = time.monotonic()

            click_xy = (left + width // 2, top + height // 2)
            if self._fishing.is_set():
                step = self._fisher.update(reading, click_xy, now)
                if step.reset_tracker:
                    self._tracker.reset()
                    self._trail.clear()
                    self._previous = None
                if step.detail and step.kind in ("miss", "reset"):
                    if step.kind == "miss":
                        self._log(step.detail)
                if step.click is not None and step.kind in ("cast", "reel"):
                    if not self._fishing.is_set():
                        self._fisher.stop()
                    else:
                        self._log(step.detail)
                        if step.kind == "reel" and config.beep:
                            self._beep_async()
                        clicked = self._click(step.click[0], step.click[1])
                        if not clicked:
                            self._fisher.stop()
                            self._fishing.clear()
                            self._log("Click cancelled — mouse released")

            bite = self._last_event != "" and (time.monotonic() - self._last_event_at) < 0.45
            annotated = render_preview(
                raw,
                reading.detection,
                list(self._trail),
                reading.baseline_y,
                bite,
            )
            display = annotated[:, :, ::-1].copy()

        tick = time.perf_counter()
        dt = tick - self._last_tick
        self._last_tick = tick
        if dt > 0:
            inst = 1.0 / dt
            self._fps = inst if self._fps == 0 else self._fps * 0.85 + inst * 0.15

        det = reading.detection if reading is not None else None
        snap = Snapshot(
            seq=self._seq + 1,
            raw_bgr=raw,
            display_rgb=display,
            phase=self._fisher.phase,
            fishing=self._fishing.is_set(),
            casts=self._fisher.casts,
            bites=self._fisher.bites,
            fps=self._fps,
            error=error,
            color_bgr=config.color_bgr,
            region=config.region,
            bobber_found=det is not None,
            bobber_xy=None if det is None else (det.cx, det.cy),
            baseline_y=None if reading is None else reading.baseline_y,
            dy=None if reading is None else reading.dy,
            stable=False if reading is None else reading.stable,
            area=None if det is None else det.area,
            event=self._last_event or None,
            event_at=self._last_event_at,
        )
        self._seq = snap.seq
        with self._lock:
            self._snap = snap

    def _click(self, x: int, y: int) -> bool:
        if not self._fishing.is_set():
            return False
        # SetCursorPos + mouse_event reaches Terraria. pynput's click often does not.
        user32 = ctypes.windll.user32
        user32.SetCursorPos(int(x), int(y))
        time.sleep(0.03)
        if not self._fishing.is_set() or self._shutdown.is_set():
            return False
        user32.mouse_event(0x0002, 0, 0, 0, 0)
        time.sleep(0.02)
        user32.mouse_event(0x0004, 0, 0, 0, 0)
        return self._fishing.is_set()

    def _beep_async(self) -> None:
        threading.Thread(target=_beep, name="fishing-beep", daemon=True).start()

    def _publish_error(self, message: str) -> None:
        with self._lock:
            current = self._snap
            self._snap = Snapshot(
                seq=current.seq + 1,
                raw_bgr=current.raw_bgr,
                display_rgb=current.display_rgb,
                phase=current.phase,
                fishing=self._fishing.is_set(),
                casts=current.casts,
                bites=current.bites,
                fps=current.fps,
                error=message,
                color_bgr=current.color_bgr,
                region=current.region,
                bobber_found=current.bobber_found,
                bobber_xy=current.bobber_xy,
                baseline_y=current.baseline_y,
                dy=current.dy,
                stable=current.stable,
                area=current.area,
                event=current.event,
                event_at=current.event_at,
            )


def _beep() -> None:
    if sys.platform != "win32":
        return
    try:
        import winsound

        winsound.Beep(880, 90)
    except Exception:
        return
