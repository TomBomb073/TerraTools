"""One interface scale for every page. It sizes controls and text together."""

from __future__ import annotations

import json
import tkinter as tk
from pathlib import Path

import customtkinter as ctk

from terratools.paths import readable_file, stored_file
from terratools.theme import Theme

MINIMUM = 80
MAXIMUM = 150
STEP = 5
DEFAULT = 100

_percent = DEFAULT
_listeners: list = []


def scale_path() -> Path:
    return stored_file("ui-scale.json")


def clamp_percent(value: int) -> int:
    snapped = int(round((int(value) - MINIMUM) / STEP)) * STEP + MINIMUM
    if snapped < MINIMUM:
        return MINIMUM
    if snapped > MAXIMUM:
        return MAXIMUM
    return snapped


def read_percent(path: Path | None = None) -> int:
    path = path or readable_file("ui-scale.json")
    if not path.exists():
        return DEFAULT
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, TypeError, ValueError):
        return DEFAULT
    if isinstance(raw, dict):
        raw = raw.get("percent", DEFAULT)
    try:
        return clamp_percent(int(raw))
    except (TypeError, ValueError):
        return DEFAULT


def write_percent(percent: int, path: Path | None = None) -> int:
    percent = clamp_percent(percent)
    path = path or scale_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"percent": percent}, indent=2), encoding="utf-8")
    return percent


def current_percent() -> int:
    return _percent


def current_factor() -> float:
    return _percent / 100


def add_listener(callback) -> None:
    if callback not in _listeners:
        _listeners.append(callback)


def remove_listener(callback) -> None:
    try:
        _listeners.remove(callback)
    except ValueError:
        pass


def load(path: Path | None = None) -> int:
    """Read the saved scale and apply it before pages are built."""
    return apply(read_percent(path), save=False)


def apply(percent: int, *, save: bool = True, path: Path | None = None) -> int:
    global _percent
    _percent = clamp_percent(percent)
    ctk.set_widget_scaling(_percent / 100)
    for callback in list(_listeners):
        callback(_percent)
    if save:
        write_percent(_percent, path)
    return _percent


class SteadyScale(tk.Canvas):
    """Click or drag sets the value, and the thumb stays there."""

    def __init__(self, master, command, minimum=MINIMUM, maximum=MAXIMUM, step=STEP) -> None:
        self._width = 168
        super().__init__(
            master,
            width=self._width,
            height=22,
            bg=Theme.stone,
            highlightthickness=0,
            bd=0,
        )
        self._command = command
        self._minimum = minimum
        self._maximum = maximum
        self._step = step
        self.value = minimum
        self.bind("<ButtonPress-1>", self._set_from_event)
        self.bind("<B1-Motion>", self._set_from_event)
        self.bind("<ButtonRelease-1>", self._set_from_event)

    def set(self, value: int) -> None:
        self.value = clamp_percent(value)
        self._draw()

    def _set_from_event(self, event) -> str:
        pad = 9
        span = self._width - pad * 2
        ratio = (event.x - pad) / span
        ratio = 0.0 if ratio < 0 else 1.0 if ratio > 1 else ratio
        raw = self._minimum + ratio * (self._maximum - self._minimum)
        value = clamp_percent(raw)
        if value != self.value:
            self.value = value
            self._draw()
            self._command(value)
        return "break"

    def _draw(self) -> None:
        self.delete("all")
        pad = 9
        cy = 11
        end = self._width - pad
        self.create_line(pad, cy, end, cy, fill=Theme.stroke, width=6, capstyle="round")
        span = end - pad
        ratio = (self.value - self._minimum) / (self._maximum - self._minimum)
        x = pad + span * ratio
        self.create_line(pad, cy, x, cy, fill=Theme.accent, width=6, capstyle="round")
        self.create_oval(x - 7, cy - 7, x + 7, cy + 7, fill=Theme.accent, outline=Theme.accent)

    def redraw(self) -> None:
        self.configure(bg=Theme.stone)
        self._draw()
