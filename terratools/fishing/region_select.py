"""Freeze a monitor and let the user drag the capture box."""

from __future__ import annotations

import time
import tkinter as tk
from tkinter import messagebox

import mss
import numpy as np
from PIL import Image, ImageTk

from terratools.theme import Theme


def choose_region(parent: tk.Misc) -> tuple[int, int, int, int] | None:
    parent.update_idletasks()
    monitors = _monitors()
    if not monitors:
        messagebox.showerror("Select region", "Couldn't find a monitor to capture.", parent=parent)
        return None
    if len(monitors) == 1:
        monitor = monitors[0]
    else:
        monitor = _pick_monitor(parent, monitors)
        if monitor is None:
            return None

    # Park the toolbox off the virtual screen so the frozen shot is the game,
    # not this window. Alpha hiding would also hide the selector on Windows.
    previous = parent.geometry()
    width = max(parent.winfo_width(), 200)
    height = max(parent.winfo_height(), 200)
    parent.geometry(f"{width}x{height}+{-30000}+{-30000}")
    parent.update()

    error = None
    result = None
    try:
        time.sleep(0.35)
        frame = _grab(monitor)
        dialog = RegionSelector(parent, monitor, frame)
        parent.wait_window(dialog)
        result = dialog.result
    except Exception as exc:
        error = str(exc)
    finally:
        parent.geometry(previous)
        parent.lift()
        parent.focus_force()

    if error:
        messagebox.showerror("Select region", error, parent=parent)
    return result


def _screen_name(monitor: dict) -> str:
    if monitor.get("is_primary"):
        where = "Primary screen"
    elif monitor["left"] < 0:
        where = "Left screen"
    elif monitor["left"] > 0:
        where = "Right screen"
    elif monitor["top"] < 0:
        where = "Upper screen"
    else:
        where = "Other screen"
    return f"{where}   {monitor['width']} × {monitor['height']}"


def _monitors() -> list[dict]:
    with mss.MSS() as grabber:
        return [dict(monitor) for monitor in (grabber.monitors[1:] or grabber.monitors)]


def _pick_monitor(parent: tk.Misc, monitors: list[dict]) -> dict | None:
    """One button on each screen. The game may not be on the toolbox's monitor."""
    picker = _MonitorPicker(parent, monitors)
    parent.wait_window(picker.anchor)
    return picker.result


class _MonitorPicker:
    def __init__(self, parent: tk.Misc, monitors: list[dict]) -> None:
        self.result: dict | None = None
        self.windows: list[tk.Toplevel] = []
        for monitor in monitors:
            self.windows.append(self._window(parent, monitor))
        self.anchor = self.windows[0]
        self.anchor.after(50, self._focus)

    def _window(self, parent: tk.Misc, monitor: dict) -> tk.Toplevel:
        win = tk.Toplevel(parent)
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.configure(bg=Theme.bg)
        box_w, box_h = 320, 132
        x = monitor["left"] + max(0, (monitor["width"] - box_w) // 2)
        y = monitor["top"] + max(0, (monitor["height"] - box_h) // 2)
        win.geometry(f"{box_w}x{box_h}+{x}+{y}")

        tk.Label(
            win,
            text="Which screen is Terraria on?",
            fg=Theme.text,
            bg=Theme.bg,
            font=("Segoe UI", 13, "bold"),
        ).pack(anchor="w", padx=16, pady=(14, 0))
        tk.Label(
            win,
            text=_screen_name(monitor),
            fg=Theme.muted,
            bg=Theme.bg,
            font=("Segoe UI", 11),
        ).pack(anchor="w", padx=16)
        actions = tk.Frame(win, bg=Theme.bg)
        actions.pack(fill="x", padx=16, pady=(12, 0))
        tk.Button(
            actions,
            text="Use this screen",
            command=lambda chosen=monitor: self._choose(chosen),
            bg=Theme.accent,
            fg=Theme.on_accent,
            activebackground=Theme.accent_hover,
            relief="flat",
            font=("Segoe UI", 11, "bold"),
            padx=10,
            pady=4,
        ).pack(side="left")
        tk.Button(
            actions,
            text="Cancel",
            command=self._cancel,
            bg=Theme.card,
            fg=Theme.text,
            activebackground=Theme.card_hover,
            relief="flat",
            font=("Segoe UI", 11),
            padx=10,
            pady=4,
        ).pack(side="left", padx=(8, 0))
        win.bind("<Escape>", lambda _event: self._cancel())
        return win

    def _focus(self) -> None:
        try:
            self.anchor.lift()
            self.anchor.focus_force()
        except tk.TclError:
            return

    def _choose(self, monitor: dict) -> None:
        self.result = monitor
        self._close()

    def _cancel(self) -> None:
        self.result = None
        self._close()

    def _close(self) -> None:
        for win in self.windows:
            try:
                win.destroy()
            except tk.TclError:
                pass


def _grab(monitor: dict) -> np.ndarray:
    with mss.MSS() as grabber:
        shot = grabber.grab(monitor)
        return np.array(shot, dtype=np.uint8)[:, :, :3].copy()


class RegionSelector(tk.Toplevel):
    def __init__(self, master: tk.Misc, monitor: dict, frame_bgr: np.ndarray) -> None:
        super().__init__(master)
        self.monitor = monitor
        self.result: tuple[int, int, int, int] | None = None
        self._start: tuple[int, int] | None = None
        self._rect = None
        self._size_text = None
        self.scale_x = 1.0
        self.scale_y = 1.0

        rgb = frame_bgr[:, :, ::-1]
        self._image = Image.fromarray(rgb)

        self.overrideredirect(True)
        self.attributes("-topmost", True)
        self.configure(bg="black")
        self.geometry(
            f"{monitor['width']}x{monitor['height']}+{monitor['left']}+{monitor['top']}"
        )

        self.canvas = tk.Canvas(self, highlightthickness=0, bg="black", cursor="crosshair")
        self.canvas.pack(fill="both", expand=True)
        self.canvas.bind("<ButtonPress-1>", self._press)
        self.canvas.bind("<B1-Motion>", self._drag)
        self.canvas.bind("<ButtonRelease-1>", self._release)
        self.canvas.bind("<Button-3>", lambda _event: self._cancel())
        self.bind("<Escape>", lambda _event: self._cancel())

        self._photo: ImageTk.PhotoImage | None = None
        self.after(30, self._paint)
        self.after(50, self._focus)

    def _focus(self) -> None:
        try:
            self.lift()
            self.focus_force()
            self.grab_set()
        except tk.TclError:
            return

    def _paint(self) -> None:
        width = max(self.winfo_width(), 1)
        height = max(self.winfo_height(), 1)
        if width < 50 or height < 50:
            self.after(30, self._paint)
            return
        fitted = self._image.resize((width, height), Image.BILINEAR)
        self._photo = ImageTk.PhotoImage(fitted)
        self.scale_x = self._image.width / width
        self.scale_y = self._image.height / height
        self.canvas.delete("all")
        self.canvas.create_image(0, 0, anchor="nw", image=self._photo)
        self.canvas.create_rectangle(16, 16, 640, 78, fill="#16171b", outline="#e2a23b", width=1)
        self.canvas.create_text(
            28,
            32,
            anchor="nw",
            fill="#f4f1ea",
            font=("Segoe UI", 14),
            text="Drag a box around the water where the bobber lands.",
        )
        self.canvas.create_text(
            28,
            54,
            anchor="nw",
            fill="#d9d3c5",
            font=("Segoe UI", 11),
            text="Include space below the hook. Esc or right-click cancels.",
        )

    def _press(self, event) -> None:
        self._start = (event.x, event.y)
        if self._rect is not None:
            self.canvas.delete(self._rect)
            self._rect = None
        if self._size_text is not None:
            self.canvas.delete(self._size_text)
            self._size_text = None

    def _drag(self, event) -> None:
        if self._start is None:
            return
        x1, y1 = self._start
        if self._rect is not None:
            self.canvas.delete(self._rect)
        if self._size_text is not None:
            self.canvas.delete(self._size_text)
        self._rect = self.canvas.create_rectangle(
            x1,
            y1,
            event.x,
            event.y,
            outline="#e2a23b",
            width=3,
        )
        width = abs(int((event.x - x1) * self.scale_x))
        height = abs(int((event.y - y1) * self.scale_y))
        self._size_text = self.canvas.create_text(
            event.x + 8,
            event.y + 8,
            anchor="nw",
            fill="#ffe3a3",
            font=("Segoe UI", 12),
            text=f"{width} × {height}",
        )

    def _release(self, event) -> None:
        if self._start is None:
            return
        x1, y1 = self._start
        x2, y2 = event.x, event.y
        self._start = None
        left_c, right_c = sorted((x1, x2))
        top_c, bottom_c = sorted((y1, y2))
        left = self.monitor["left"] + int(round(left_c * self.scale_x))
        top = self.monitor["top"] + int(round(top_c * self.scale_y))
        width = int(round((right_c - left_c) * self.scale_x))
        height = int(round((bottom_c - top_c) * self.scale_y))
        if width < 20 or height < 20:
            return
        self.result = (left, top, width, height)
        self._close()

    def _cancel(self) -> None:
        self.result = None
        self._close()

    def _close(self) -> None:
        try:
            self.grab_release()
        except tk.TclError:
            pass
        self.destroy()
