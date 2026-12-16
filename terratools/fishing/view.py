"""Auto Fish screen: live capture, hook tracking, and the start/stop controls."""

from __future__ import annotations

import time
import tkinter as tk

import customtkinter as ctk
from PIL import Image, ImageTk

from terratools import ui_scale
from terratools.fishing.detector import sample_color
from terratools.fishing.logic import (
    DEFAULT_DIP_PX,
    DEFAULT_REEL_S,
    DEFAULT_SETTLE_S,
    DEFAULT_TOLERANCE,
)
from terratools.fishing.region_select import choose_region
from terratools.fishing.session import FishingSession, Snapshot
from terratools.split import mount_split
from terratools.theme import Theme

_PHASE_TEXT = {
    "idle": "Idle",
    "cast": "Casting",
    "settling": "Line settling",
    "watching": "Watching the hook",
    "reeling": "Reeling in",
}


class FishingView(ctk.CTkFrame):
    def __init__(self, master, on_back) -> None:
        super().__init__(master, fg_color=Theme.bg, corner_radius=0)
        self.on_back = on_back
        self._closed = False
        self._chip: StopChip | None = None
        self._seen_seq = -1
        self._scale = 1.0
        self._photo: ImageTk.PhotoImage | None = None
        self.session = FishingSession()
        self._build()
        self._on_ui_scale(ui_scale.current_percent())
        ui_scale.add_listener(self._on_ui_scale)
        self.after(33, self._poll)

    def _build(self) -> None:
        header = ctk.CTkFrame(self, fg_color=Theme.header, corner_radius=0, height=64)
        header.pack(fill="x")
        header.pack_propagate(False)

        ctk.CTkButton(
            header,
            text="Back",
            width=72,
            height=32,
            fg_color="transparent",
            hover_color=Theme.card,
            text_color=Theme.text,
            command=self.on_back,
        ).pack(side="left", padx=(14, 8), pady=16)

        titles = ctk.CTkFrame(header, fg_color="transparent")
        titles.pack(side="left", pady=10)
        ctk.CTkLabel(
            titles,
            text="Auto Fish",
            font=ctk.CTkFont(size=18, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w")
        ctk.CTkLabel(
            titles,
            text="Live screen sensor",
            font=ctk.CTkFont(size=12),
            text_color=Theme.muted,
        ).pack(anchor="w")

        self.status = ctk.CTkLabel(
            header,
            text="Idle",
            fg_color=Theme.stroke,
            text_color=Theme.text,
            corner_radius=0,
            padx=12,
            pady=4,
        )
        self.status.pack(side="right", padx=18)

        self.note = ctk.CTkLabel(
            self,
            text=(
                "Use Terraria windowed or borderless, with a pole out. "
                "Select the water (include space below the bobber). If the game is on another monitor, pick that screen. "
                "Click the bobber in the video to sample it, then Start. F8 or Esc gives the mouse back."
            ),
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
            wraplength=860,
            justify="left",
            anchor="w",
        )
        self.note.pack(anchor="w", padx=18, pady=(10, 0))
        self.bind("<Configure>", self._fit_note)

        body = ctk.CTkFrame(self, fg_color="transparent")
        body.pack(fill="both", expand=True, padx=14, pady=12)

        preview_col = ctk.CTkFrame(body, fg_color="transparent")

        self.preview_frame = ctk.CTkFrame(
            preview_col,
            fg_color=Theme.video,
            corner_radius=0,
            border_width=2,
            border_color=Theme.stroke,
        )
        self.preview_frame.pack(fill="both", expand=True)
        self.video = tk.Label(
            self.preview_frame,
            bg=Theme.video,
            fg=Theme.text,
            text="Select a region to see the live capture.",
            font=("Segoe UI", 14),
            cursor="crosshair",
        )
        self.video.pack(expand=True)
        self.video.bind("<Button-1>", self._on_video_click)

        self.caption = ctk.CTkLabel(
            preview_col,
            text="The gold cross is where the mouse will click. A box means the hook was found.",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
        )
        self.caption.pack(anchor="w", pady=(8, 0))

        side = ctk.CTkScrollableFrame(body, fg_color=Theme.panel, corner_radius=0)
        mount_split(body, preview_col, side, right_width=320, min_left=280, min_right=260)
        panel = getattr(side, "_scrollable_frame", side)
        self._panel = panel

        self._section(panel, "Capture")
        ctk.CTkButton(
            panel,
            text="Select region",
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            text_color=Theme.on_accent,
            command=self._select_region,
        ).pack(fill="x", padx=8, pady=(0, 6))
        self.region_label = ctk.CTkLabel(
            panel,
            text="No region selected",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
            anchor="w",
            justify="left",
        )
        self.region_label.pack(fill="x", padx=8)

        self._section(panel, "Hook color")
        color_row = ctk.CTkFrame(panel, fg_color="transparent")
        color_row.pack(fill="x", padx=8)
        self.swatch = ctk.CTkFrame(
            color_row,
            width=28,
            height=28,
            corner_radius=6,
            fg_color="#d63830",
            border_width=1,
            border_color="#ffffff",
        )
        self.swatch.pack(side="left")
        self.swatch.pack_propagate(False)
        self.color_hint = ctk.CTkLabel(
            color_row,
            text="Click the bobber in the video.",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
            wraplength=230,
            justify="left",
        )
        self.color_hint.pack(side="left", padx=(8, 0))

        self.tol_value = self._slider(
            panel,
            "Color looseness",
            8,
            90,
            DEFAULT_TOLERANCE,
            self._on_tolerance,
            lambda value: f"{int(value)}",
        )
        self.dip_value = self._slider(
            panel,
            "Bite dip",
            3,
            40,
            DEFAULT_DIP_PX,
            self._on_dip,
            lambda value: f"{int(value)}px",
        )

        self.vanish = ctk.CTkCheckBox(
            panel,
            text="Reel if the hook vanishes",
            fg_color=Theme.teal,
            hover_color=Theme.teal,
            command=self._on_vanish,
        )
        self.vanish.pack(anchor="w", padx=8, pady=(8, 0))
        self.vanish.select()

        self.hook_label = ctk.CTkLabel(
            panel,
            text="Hook not in view",
            text_color=Theme.text,
            font=ctk.CTkFont(size=13, weight="bold"),
            anchor="w",
        )
        self.hook_label.pack(fill="x", padx=8, pady=(12, 0))
        self.motion_label = ctk.CTkLabel(
            panel,
            text="Down from rest  —",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
            anchor="w",
        )
        self.motion_label.pack(fill="x", padx=8)
        self.stats_label = ctk.CTkLabel(
            panel,
            text="Casts 0    Bites 0",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=12),
            anchor="w",
        )
        self.stats_label.pack(fill="x", padx=8, pady=(0, 4))

        self._section(panel, "Run")
        self.start_btn = ctk.CTkButton(
            panel,
            text="Start fishing",
            height=40,
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            text_color=Theme.on_accent,
            command=self._start,
        )
        self.start_btn.pack(fill="x", padx=8, pady=(0, 6))
        self.stop_btn = ctk.CTkButton(
            panel,
            text="Stop",
            height=36,
            fg_color=Theme.danger,
            hover_color=Theme.danger_hover,
            text_color=Theme.on_accent,
            command=self._stop,
            state="disabled",
        )
        self.stop_btn.pack(fill="x", padx=8)

        self._section(panel, "Timing")
        self.settle_value = self._slider(
            panel,
            "Settle after cast",
            0.4,
            3.0,
            DEFAULT_SETTLE_S,
            self._on_settle,
            lambda value: f"{value:.2f}s",
        )
        self.reel_value = self._slider(
            panel,
            "Pause before recast",
            0.4,
            3.0,
            DEFAULT_REEL_S,
            self._on_reel,
            lambda value: f"{value:.2f}s",
        )
        self.beep = ctk.CTkCheckBox(
            panel,
            text="Beep when a fish bites",
            fg_color=Theme.teal,
            hover_color=Theme.teal,
            command=self._on_beep,
        )
        self.beep.pack(anchor="w", padx=8, pady=(8, 0))
        self.beep.select()

        self._section(panel, "Log")
        self.logbox = ctk.CTkTextbox(
            panel,
            height=150,
            fg_color=Theme.bg,
            text_color=Theme.text,
            font=ctk.CTkFont(family="Consolas", size=12),
        )
        self.logbox.pack(fill="x", padx=8, pady=(0, 12))
        self.logbox.insert("end", "Waiting for a region.\n")
        self.logbox.configure(state="disabled")

    def _fit_note(self, event) -> None:
        if event.widget is not self:
            return
        self.note.configure(wraplength=max(360, event.width - 48))

    def _section(self, parent, title: str) -> None:
        ctk.CTkLabel(
            parent,
            text=title.upper(),
            text_color=Theme.muted,
            font=ctk.CTkFont(size=11, weight="bold"),
        ).pack(anchor="w", padx=8, pady=(14, 4))

    def _slider(self, parent, title, low, high, initial, command, fmt):
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=8, pady=(8, 0))
        ctk.CTkLabel(row, text=title, text_color=Theme.text, font=ctk.CTkFont(size=12)).pack(side="left")
        value = ctk.CTkLabel(
            row,
            text=fmt(initial),
            text_color=Theme.accent,
            font=ctk.CTkFont(size=12),
        )
        value.pack(side="right")
        slider = ctk.CTkSlider(
            parent,
            from_=low,
            to=high,
            number_of_steps=max(1, int(round((high - low) * (10 if isinstance(initial, float) and high <= 5 else 1)))),
            command=lambda raw, label=value, cb=command, render=fmt: self._on_slider(raw, label, cb, render),
        )
        slider.set(initial)
        slider.pack(fill="x", padx=8)
        return value

    def _on_slider(self, raw, label, callback, fmt) -> None:
        label.configure(text=fmt(float(raw)))
        callback(float(raw))

    def _on_tolerance(self, value: float) -> None:
        self.session.set_tolerance(int(round(value)))

    def _on_dip(self, value: float) -> None:
        self.session.set_dip(value)

    def _on_settle(self, value: float) -> None:
        self.session.set_settle(value)

    def _on_reel(self, value: float) -> None:
        self.session.set_reel(value)

    def _on_vanish(self) -> None:
        self.session.set_allow_vanish(bool(self.vanish.get()))

    def _on_beep(self) -> None:
        self.session.set_beep(bool(self.beep.get()))

    def _select_region(self) -> None:
        self._stop()
        region = choose_region(self.winfo_toplevel())
        if region is None:
            self._append_log("Region selection cancelled.")
            return
        self.session.set_region(region)
        left, top, width, height = region
        self._append_log(f"Region set to {width}×{height} at ({left}, {top}).")

    def _start(self) -> None:
        self.session.request_start()
        if self.session.is_fishing():
            self._show_chip()

    def _stop(self) -> None:
        self.session.request_stop()
        self._hide_chip()

    def _show_chip(self) -> None:
        if self._chip is not None:
            return
        self._chip = StopChip(self.winfo_toplevel(), self._stop)
        self._place_chip()

    def _place_chip(self) -> None:
        if self._chip is None:
            return
        root = self.winfo_toplevel()
        root.update_idletasks()
        x = root.winfo_rootx() + root.winfo_width() - 188
        y = root.winfo_rooty() + 16
        self._chip.geometry(f"168x48+{x}+{y}")

    def _hide_chip(self) -> None:
        if self._chip is None:
            return
        self._chip.destroy()
        self._chip = None

    def _on_video_click(self, event) -> None:
        snap = self.session.snapshot()
        if snap.raw_bgr is None or self._scale <= 0:
            return
        x = int(event.x / self._scale)
        y = int(event.y / self._scale)
        color = sample_color(snap.raw_bgr, x, y)
        if color is None:
            return
        self.session.set_color(color)
        self._append_log(f"Sampled hook color #{color[2]:02x}{color[1]:02x}{color[0]:02x}.")

    def _poll(self) -> None:
        if self._closed:
            return
        try:
            self._drain_logs()
            self._apply(self.session.snapshot())
        except tk.TclError:
            return
        if not self._closed:
            self.after(33, self._poll)

    def _drain_logs(self) -> None:
        while True:
            try:
                line = self.session.logs.get_nowait()
            except Exception:
                break
            self._append_log(line)

    def _append_log(self, line: str) -> None:
        self.logbox.configure(state="normal")
        self.logbox.insert("end", line + "\n")
        rows = int(float(self.logbox.index("end-1c")))
        if rows > 200:
            self.logbox.delete("1.0", f"{rows - 200}.0")
        self.logbox.see("end")
        self.logbox.configure(state="disabled")

    def _apply(self, snap: Snapshot) -> None:
        self._apply_status(snap)
        self._apply_stats(snap)
        self._apply_swatch(snap.color_bgr)
        if snap.region is None:
            self.region_label.configure(text="No region selected")
        else:
            left, top, width, height = snap.region
            rate = f"{snap.fps:.0f} fps" if snap.seq > 5 else "starting"
            self.region_label.configure(text=f"{width}×{height} at ({left}, {top})   {rate}")
        if snap.error:
            self.caption.configure(text=snap.error)
        if snap.seq != self._seen_seq and snap.display_rgb is not None:
            self._seen_seq = snap.seq
            self._show_frame(snap.display_rgb)
        fishing = snap.fishing
        self.start_btn.configure(state="disabled" if fishing else "normal")
        self.stop_btn.configure(state="normal" if fishing else "disabled")
        if fishing and self._chip is None:
            self._show_chip()
        elif not fishing and self._chip is not None:
            self._hide_chip()

    def _apply_status(self, snap: Snapshot) -> None:
        fresh_bite = snap.event is not None and (time.monotonic() - snap.event_at) < 0.45
        if fresh_bite and not snap.fishing:
            text, color, border = "Bite seen", Theme.on_accent, Theme.danger
        elif snap.phase == "watching":
            text, color, border = _PHASE_TEXT["watching"], Theme.on_accent, Theme.teal
        elif snap.phase in ("cast", "settling"):
            text, color, border = _PHASE_TEXT[snap.phase], Theme.on_accent, Theme.accent
        elif snap.phase == "reeling":
            text, color, border = _PHASE_TEXT["reeling"], Theme.on_accent, Theme.danger
        elif snap.fishing:
            text, color, border = "Fishing", Theme.on_accent, Theme.teal
        else:
            text, color, border = "Preview" if snap.region else "Idle", Theme.text, Theme.stroke
        self.status.configure(text=text, text_color=color, fg_color=border)
        self.preview_frame.configure(border_color=border if snap.region else Theme.stroke)

    def _apply_stats(self, snap: Snapshot) -> None:
        if snap.region is None:
            hook = "Select a region to begin"
        elif snap.area is not None and snap.area > 1800:
            hook = "Match is huge — click the bobber again"
        elif not snap.bobber_found:
            hook = "Hook not in view"
        elif snap.stable:
            hook = "Hook steady"
        else:
            hook = "Hook moving"
        self.hook_label.configure(text=hook)

        if snap.dy is None:
            motion = "Down from rest  —"
        elif snap.dy >= 0.5:
            motion = f"Down from rest  {snap.dy:.0f}px"
        elif snap.dy <= -0.5:
            motion = f"Up from rest  {-snap.dy:.0f}px"
        else:
            motion = "Level with rest"
        self.motion_label.configure(text=motion)
        self.stats_label.configure(text=f"Casts {snap.casts}    Bites {snap.bites}")

        spread = max(snap.color_bgr) - min(snap.color_bgr)
        if spread < 25:
            self.color_hint.configure(text="Very pale. Click a more saturated part of the bobber.")
        else:
            self.color_hint.configure(text="Click the bobber in the video to resample.")

    def _apply_swatch(self, bgr: tuple[int, int, int]) -> None:
        hex_color = f"#{bgr[2]:02x}{bgr[1]:02x}{bgr[0]:02x}"
        self.swatch.configure(fg_color=hex_color)

    def _show_frame(self, rgb) -> None:
        self.preview_frame.update_idletasks()
        max_w = max(220, self.preview_frame.winfo_width() - 24)
        max_h = max(160, self.preview_frame.winfo_height() - 24)
        frame_h, frame_w = rgb.shape[:2]
        scale = min(max_w / frame_w, max_h / frame_h)
        scale = min(max(scale, 0.15), 4.0)
        width = max(1, int(frame_w * scale))
        height = max(1, int(frame_h * scale))
        resample = Image.NEAREST if scale >= 1 else Image.BILINEAR
        image = Image.fromarray(rgb).resize((width, height), resample)
        self._photo = ImageTk.PhotoImage(image)
        self._scale = scale
        self.video.configure(image=self._photo, text="")
        self.video.image = self._photo

    def _on_ui_scale(self, percent: int) -> None:
        size = max(11, round(14 * percent / 100))
        self.video.configure(font=("Segoe UI", size))

    def shutdown(self) -> None:
        ui_scale.remove_listener(self._on_ui_scale)
        if self._closed:
            return
        self._closed = True
        self._hide_chip()
        self.session.shutdown()

    def destroy(self):
        self.shutdown()
        return super().destroy()


class StopChip(ctk.CTkToplevel):
    """Always-on-top stop control, placed over the toolbox rather than the game."""

    def __init__(self, master, on_stop) -> None:
        super().__init__(master)
        self.title("Stop fishing")
        self.resizable(False, False)
        self.attributes("-topmost", True)
        self.configure(fg_color=Theme.danger)
        self.overrideredirect(True)
        ctk.CTkButton(
            self,
            text="Stop    F8",
            width=168,
            height=48,
            fg_color=Theme.danger,
            hover_color=Theme.danger_hover,
            text_color=Theme.on_accent,
            font=ctk.CTkFont(size=16, weight="bold"),
            command=on_stop,
        ).pack()
        self.after(20, self._stay_on_top)

    def _stay_on_top(self) -> None:
        if not self.winfo_exists():
            return
        try:
            self.attributes("-topmost", True)
        except tk.TclError:
            return
        self.after(800, self._stay_on_top)
