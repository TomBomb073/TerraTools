"""Searchable, sortable table of grappling hook stats."""

from __future__ import annotations

import tkinter as tk

import customtkinter as ctk

from terratools import ui_scale
from terratools.hooks.collected import read_collected, write_collected
from terratools.hooks.data import HOOKS, Hook
from terratools.hooks.icons import sprite
from terratools.theme import Theme

_COLUMNS = (
    ("bar", "", 8, "w"),
    ("collected", "Have", 52, "center"),
    ("icon", "", 68, "center"),
    ("item", "Item", 168, "w"),
    ("source", "Source", 240, "w"),
    ("reach", "Reach", 76, "center"),
    ("velocity", "Velocity", 88, "center"),
    ("hooks", "Hooks", 70, "center"),
    ("latching", "Latching", 190, "w"),
    ("sell", "Sell", 64, "center"),
    ("rarity", "Rarity", 80, "center"),
    ("notes", "Notes", 300, "w"),
)

_HIGH_FIRST = {"reach", "velocity", "hooks", "sell", "rarity"}

# Terraria rarity colors, used as a small pip so the row text stays readable.
_RARITY = {
    0: "#d0d0d0",
    1: "#8282ff",
    2: "#82ff82",
    3: "#ffc882",
    4: "#ff8282",
    5: "#ff82ff",
    6: "#d2a0ff",
    7: "#c8ff5a",
    8: "#ffff5a",
    9: "#5affff",
    10: "#ff5a5a",
    11: "#b45aff",
}


class HooksView(ctk.CTkFrame):
    def __init__(self, master, on_back) -> None:
        super().__init__(master, fg_color=Theme.bg, corner_radius=0)
        self.on_back = on_back
        self.query = ""
        self.phase = "All"
        self.sort_key = "progression"
        self.sort_desc = False
        self.collected = read_collected()
        self._build()
        self._refill()
        self._apply_scale(ui_scale.current_percent())
        ui_scale.add_listener(self._apply_scale)
        Theme.add_listener(self._on_theme)

    def _on_theme(self, _mode: str) -> None:
        self._paint_phases()
        self._refill()

    def shutdown(self) -> None:
        ui_scale.remove_listener(self._apply_scale)
        Theme.remove_listener(self._on_theme)

    def destroy(self):
        self.shutdown()
        return super().destroy()

    def _build(self) -> None:
        header = ctk.CTkFrame(self, fg_color=Theme.header, corner_radius=0, height=72)
        header.pack(fill="x")
        header.pack_propagate(False)
        ctk.CTkButton(
            header,
            text="Back",
            width=80,
            height=36,
            font=ctk.CTkFont(size=15),
            fg_color="transparent",
            hover_color=Theme.card,
            text_color=Theme.text,
            command=self.on_back,
        ).pack(side="left", padx=(14, 8), pady=16)
        titles = ctk.CTkFrame(header, fg_color="transparent")
        titles.pack(side="left", pady=10)
        ctk.CTkLabel(
            titles,
            text="Hook Stats",
            font=ctk.CTkFont(size=22, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w")
        self.count_label = ctk.CTkLabel(
            titles,
            text="",
            font=ctk.CTkFont(size=14),
            text_color=Theme.muted,
        )
        self.count_label.pack(anchor="w")

        bar = ctk.CTkFrame(self, fg_color="transparent")
        bar.pack(fill="x", padx=16, pady=(12, 8))
        self.search = ctk.CTkEntry(
            bar,
            height=36,
            placeholder_text="Search name, source, or notes",
            font=ctk.CTkFont(size=15),
            fg_color=Theme.card,
            border_color=Theme.stroke,
            text_color=Theme.text,
        )
        self.search.pack(side="left", fill="x", expand=True, padx=(0, 12))
        self.search.bind("<KeyRelease>", lambda _event: self._on_search())
        self.phase_buttons: dict[str, ctk.CTkButton] = {}
        for name in ("All", "Pre-Hardmode", "Hardmode"):
            button = ctk.CTkButton(
                bar,
                text=name,
                width=130,
                height=36,
                font=ctk.CTkFont(size=14, weight="bold"),
                fg_color=Theme.card,
                hover_color=Theme.card_hover,
                text_color=Theme.text,
                command=lambda phase=name: self._set_phase(phase),
            )
            button.pack(side="left", padx=4)
            self.phase_buttons[name] = button
        self._paint_phases()

        self.board = _HookBoard(self, self._sort, self._toggle)
        self.board.pack(fill="both", expand=True, padx=16, pady=(0, 16))

    def _apply_scale(self, _percent: int) -> None:
        self._refill()

    def _paint_phases(self) -> None:
        for name, button in self.phase_buttons.items():
            if name == self.phase:
                button.configure(fg_color=Theme.accent, text_color=Theme.on_accent)
            else:
                button.configure(fg_color=Theme.card, text_color=Theme.text)

    def _on_search(self) -> None:
        self.query = self.search.get()
        self._refill()

    def _set_phase(self, phase: str) -> None:
        self.phase = phase
        self._paint_phases()
        self._refill()

    def _sort(self, column: str) -> None:
        if column in ("bar", "icon"):
            return
        if column == self.sort_key:
            self.sort_desc = not self.sort_desc
        else:
            self.sort_key = column
            self.sort_desc = column in _HIGH_FIRST
        self._refill()

    def _toggle(self, hook_id: str) -> None:
        if hook_id in self.collected:
            self.collected.remove(hook_id)
        else:
            self.collected.add(hook_id)
        write_collected(self.collected)
        self._paint_count()
        if self.sort_key == "collected":
            self._refill()

    def _visible(self) -> list[Hook]:
        text = self.query.strip().casefold()
        rows = []
        for hook in HOOKS:
            if self.phase != "All" and hook.phase != self.phase:
                continue
            if text:
                haystack = " ".join(
                    (hook.name, str(hook.item_id), hook.source, hook.latching, hook.notes, hook.phase)
                ).casefold()
                if text not in haystack:
                    continue
            rows.append(hook)
        rows.sort(key=lambda hook: _sort_value(hook, self.sort_key, hook.id in self.collected))
        if self.sort_desc:
            rows.reverse()
        return rows

    def _refill(self) -> None:
        self.board.show(self._visible(), self.collected, ui_scale.current_factor(), self.sort_key, self.sort_desc)
        self._paint_count()

    def _paint_count(self) -> None:
        owned = len(self.collected)
        self.count_label.configure(text=f"{owned} of {len(HOOKS)} collected")


class _HookBoard(tk.Frame):
    """Pinned column titles, with the rows scrolling underneath."""

    def __init__(self, master, on_sort, on_toggle) -> None:
        super().__init__(master, bg=Theme.stroke, highlightthickness=0, bd=0)
        self.on_sort = on_sort
        self.on_toggle = on_toggle
        self.header = tk.Canvas(self, height=36, bg=Theme.panel, highlightthickness=0, bd=0)
        self.body = tk.Canvas(self, bg=Theme.card, highlightthickness=0, bd=0)
        self.head = tk.Frame(self.header, bg=Theme.panel)
        self.rows = tk.Frame(self.body, bg=Theme.card)
        self.rows._parent_canvas = self.body
        self.body._parent_canvas = self.body
        self.header.create_window((0, 0), window=self.head, anchor="nw", tags="head")
        self.body.create_window((0, 0), window=self.rows, anchor="nw", tags="rows")
        self.xbar = tk.Scrollbar(self, orient="horizontal", command=self._xview, bg=Theme.stroke, troughcolor=Theme.panel, width=12)
        self.ybar = tk.Scrollbar(self, orient="vertical", command=self.body.yview, bg=Theme.stroke, troughcolor=Theme.panel, width=12)
        self.body.configure(xscrollcommand=self._on_xscroll, yscrollcommand=self.ybar.set)
        self.header.grid(row=0, column=0, sticky="ew")
        self.body.grid(row=1, column=0, sticky="nsew")
        self.ybar.grid(row=1, column=1, sticky="ns")
        self.xbar.grid(row=2, column=0, sticky="ew")
        self.grid_rowconfigure(1, weight=1)
        self.grid_columnconfigure(0, weight=1)
        self.head.bind("<Configure>", self._sync_header)
        self.rows.bind("<Configure>", self._sync_rows)
        self.body.bind("<Configure>", lambda event: self.header.configure(width=event.width))

    def _xview(self, *args) -> None:
        self.body.xview(*args)
        self.header.xview(*args)

    def _on_xscroll(self, first, last) -> None:
        self.xbar.set(first, last)
        self.header.xview_moveto(first)

    def _sync_header(self, event) -> None:
        self.header.configure(scrollregion=(0, 0, event.width, event.height))
        self.header.itemconfigure("head", height=event.height)

    def _sync_rows(self, event) -> None:
        width = max(event.width, getattr(self, "_content_width", 0))
        self.body.configure(scrollregion=(0, 0, width, event.height))
        self.header.configure(scrollregion=(0, 0, width, self.header.winfo_height()))

    def show(self, hooks: list[Hook], collected: set[str], factor: float, sort_key: str, sort_desc: bool) -> None:
        for child in self.head.winfo_children():
            child.destroy()
        for child in self.rows.winfo_children():
            child.destroy()
        widths = [max(8, round(width * factor)) for _key, _title, width, _anchor in _COLUMNS]
        total = sum(widths)
        self._content_width = total
        font = ("Segoe UI", max(11, round(12 * factor)), "bold")
        header_h = max(34, round(38 * factor))
        self.header.configure(height=header_h, bg=Theme.panel)
        self.head.configure(bg=Theme.panel)
        self.body.configure(bg=Theme.card)
        self.rows.configure(bg=Theme.card)
        self.configure(bg=Theme.stroke)
        for index, (key, title, _width, anchor) in enumerate(_COLUMNS):
            self.head.grid_columnconfigure(index, minsize=widths[index], weight=0)
            mark = ""
            if key == sort_key:
                mark = "  v" if sort_desc else "  ^"
            label = tk.Label(
                self.head,
                text=(title + mark) if title else "",
                bg=Theme.panel,
                fg=Theme.text,
                font=font,
                anchor=anchor,
                padx=8,
                cursor="hand2" if key not in ("bar", "icon") else "",
            )
            label.grid(row=0, column=index, sticky="nsew")
            if key not in ("bar", "icon"):
                label.bind("<Button-1>", lambda _event, column=key: self.on_sort(column))
        _lock_width(self.head, total, header_h)
        icon_px = max(32, round(44 * factor))
        for index, hook in enumerate(hooks):
            _HookRow(
                self.rows,
                hook,
                hook.id in collected,
                index,
                factor,
                icon_px,
                widths,
                total,
                self.on_toggle,
            ).grid(row=index, column=0, sticky="w")
        self.header.itemconfigure("head", width=total, height=header_h)
        self.body.itemconfigure("rows", width=total)
        self.rows.update_idletasks()
        self.body.configure(scrollregion=(0, 0, total, max(1, self.rows.winfo_reqheight())))
        self.header.configure(scrollregion=(0, 0, total, header_h))


def _lock_width(frame: tk.Frame, total: int, height: int) -> None:
    frame.configure(width=total, height=height)
    frame.grid_propagate(False)


class _HookRow(tk.Frame):
    def __init__(
        self,
        master,
        hook: Hook,
        checked: bool,
        index: int,
        factor: float,
        icon_px: int,
        widths: list[int],
        total: int,
        on_toggle,
    ) -> None:
        self.base = Theme.card if index % 2 == 0 else Theme.bg
        super().__init__(master, bg=self.base, highlightthickness=0, bd=0)
        self.hook_id = hook.id
        self.on_toggle = on_toggle
        self.parts: list[tk.Widget] = [self]
        font = ("Segoe UI", max(11, round(13 * factor)))
        bold = ("Segoe UI", max(11, round(13 * factor)), "bold")
        for column, width in enumerate(widths):
            self.grid_columnconfigure(column, minsize=width, weight=0)
        pip = tk.Frame(self, bg=_RARITY.get(hook.rarity, Theme.muted), width=widths[0])
        pip.grid(row=0, column=0, sticky="nsew")
        self.parts.append(pip)
        self.check = _CheckToggle(self, checked, self.base, factor, self._toggle)
        self.check.grid(row=0, column=1, padx=8, pady=8)
        self.parts.append(self.check)
        icon = tk.Label(self, image=sprite(hook.id, icon_px), bg=self.base, bd=0)
        icon.grid(row=0, column=2, padx=6, pady=6)
        self.parts.append(icon)
        values = {
            "item": hook.name,
            "source": hook.source,
            "reach": _number(hook.reach),
            "velocity": "—" if hook.velocity is None else _number(hook.velocity),
            "hooks": str(hook.hooks),
            "latching": hook.latching,
            "sell": str(hook.sell),
            "rarity": str(hook.rarity),
            "notes": hook.notes,
        }
        for column, (key, _title, _width, anchor) in enumerate(_COLUMNS):
            if key in ("bar", "collected", "icon"):
                continue
            label = tk.Label(
                self,
                text=values[key],
                bg=self.base,
                fg=Theme.text,
                font=bold if key == "item" else font,
                anchor=anchor,
                padx=6,
                justify="left",
                wraplength=max(80, widths[column] - 16) if key in ("source", "notes") else 0,
            )
            label.grid(row=0, column=column, sticky="nsew")
            self.parts.append(label)
        self.update_idletasks()
        _lock_width(self, total, max(icon_px + 16, self.winfo_reqheight()))
        for widget in self.parts:
            widget.bind("<Enter>", self._enter)
            widget.bind("<Leave>", self._leave)

    def _toggle(self) -> None:
        self.on_toggle(self.hook_id)

    def _enter(self, _event=None) -> None:
        self._paint(Theme.card_hover)

    def _leave(self, event) -> None:
        widget = self.winfo_containing(event.x_root, event.y_root)
        if widget is not None and (widget is self or str(widget).startswith(str(self))):
            return
        self._paint(self.base)

    def _paint(self, color: str) -> None:
        self.configure(bg=color)
        for widget in self.parts:
            if widget is self.check or isinstance(widget, tk.Frame) and widget is not self:
                continue
            try:
                widget.configure(bg=color)
            except tk.TclError:
                pass
        self.check.set_ground(color)


class _CheckToggle(tk.Canvas):
    """A square box. Checked rows draw a checkmark inside it."""

    def __init__(self, master, checked: bool, ground: str, factor: float, command) -> None:
        self.size = max(20, round(24 * factor))
        super().__init__(
            master,
            width=self.size,
            height=self.size,
            bg=ground,
            highlightthickness=0,
            bd=0,
            cursor="hand2",
        )
        self.checked = checked
        self.command = command
        self.bind("<Button-1>", self._press)
        self._draw()

    def set_ground(self, color: str) -> None:
        self.configure(bg=color)
        self._draw()

    def _press(self, _event=None) -> None:
        self.checked = not self.checked
        self._draw()
        self.command()

    def _draw(self) -> None:
        self.delete("all")
        pad = 2
        end = self.size - pad
        if self.checked:
            self.create_rectangle(pad, pad, end, end, fill=Theme.ok, outline=Theme.stroke, width=2)
            self.create_line(
                self.size * 0.22,
                self.size * 0.52,
                self.size * 0.42,
                self.size * 0.74,
                self.size * 0.78,
                self.size * 0.28,
                fill=Theme.on_accent,
                width=max(2, self.size // 10),
                capstyle="round",
                joinstyle="round",
            )
        else:
            self.create_rectangle(pad, pad, end, end, fill=Theme.bg, outline=Theme.stroke, width=2)


def _number(value: float) -> str:
    return f"{value:.3f}".rstrip("0").rstrip(".")


def _sort_value(hook: Hook, key: str, collected: bool):
    if key == "collected":
        return 0 if collected else 1
    if key == "item":
        return hook.name.casefold()
    if key == "source":
        return hook.source.casefold()
    if key == "reach":
        return hook.reach
    if key == "velocity":
        return -1 if hook.velocity is None else hook.velocity
    if key == "hooks":
        return hook.hooks
    if key == "latching":
        return hook.latching.casefold()
    if key == "sell":
        return hook.sell
    if key == "rarity":
        return hook.rarity
    if key == "notes":
        return hook.notes.casefold()
    return (0 if hook.phase == "Pre-Hardmode" else 1, hook.order)
