"""Drag town NPCs into biome houses and read how happy that combo is."""

from __future__ import annotations

import tkinter as tk
import tkinter.font as tkfont
from tkinter import messagebox

import customtkinter as ctk
from PIL import Image, ImageDraw, ImageTk

from terratools import ui_scale
from terratools.housing.data import BIOMES, NPCS, NPC_BY_ID, Biome, Npc
from terratools.housing.portraits import render
from terratools.housing.presets import read_presets, write_preset
from terratools.housing.score import Happiness, pylon_for_sale, score_resident, town_pulse
from terratools.split import mount_split
from terratools.theme import Theme

# Rings mark the shop mood. The price itself stays the normal text color,
# including when it is over 100% (they charge more than the usual price).
def _mood_color(mood: str) -> str:
    return {
        "Joyful": Theme.ok,
        "Happy": Theme.teal,
        "Content": "#b7c0c4",
        "Unhappy": "#d7a89a",
    }[mood]

_PRESET_PLACEHOLDER = "Presets"
_PORTRAIT_BASE = 120


class _PortraitBook:
    def __init__(self) -> None:
        self.masters = {npc.id: render(npc.id) for npc in NPCS}
        self.cache: dict[tuple, ImageTk.PhotoImage] = {}

    def get(self, npc_id: str, size: int, ring: str) -> ImageTk.PhotoImage:
        key = (npc_id, size, ring)
        photo = self.cache.get(key)
        if photo is not None:
            return photo
        sprite = self.masters[npc_id].copy()
        sprite.thumbnail((size, size), Image.Resampling.NEAREST)
        pad = max(4, size // 14)
        canvas = size + pad * 2
        framed = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
        draw = ImageDraw.Draw(framed)
        draw.ellipse((1, 1, canvas - 2, canvas - 2), outline=ring, width=max(3, pad - 1))
        framed.paste(sprite, ((canvas - sprite.width) // 2, (canvas - sprite.height) // 2), sprite)
        photo = ImageTk.PhotoImage(framed)
        self.cache[key] = photo
        return photo


class HousingView(ctk.CTkFrame):
    def __init__(self, master, on_back) -> None:
        super().__init__(master, fg_color=Theme.bg, corner_radius=0)
        self.on_back = on_back
        self.assignments: dict[str, str | None] = {npc.id: None for npc in NPCS}
        self.selected = NPCS[0].id
        self.portraits = _PortraitBook()
        self._houses: dict[str, ctk.CTkFrame] = {}
        self._holders: dict[str, tk.Frame] = {}
        self._house_names: dict[str, ctk.CTkLabel] = {}
        self._pylon_labels: dict[str, ctk.CTkLabel] = {}
        self._rows: dict[str, ctk.CTkFrame] = {}
        self._status: dict[str, ctk.CTkLabel] = {}
        self._blurbs: dict[str, tk.Label] = {}
        self._roster_tokens: dict[str, _Token] = {}
        self._drag_id: str | None = None
        self._drag_x = 0
        self._drag_y = 0
        self._drag_moved = False
        self._ghost: tk.Toplevel | None = None
        self._ghost_token: _Token | None = None
        self._ignore_preset = False
        self._query = ""
        self.font_name = ctk.CTkFont(size=19, weight="bold")
        self.font_body = ctk.CTkFont(size=18)
        self.font_detail = ctk.CTkFont(size=18)
        factor = ui_scale.current_factor()
        self.tk_body = tkfont.Font(family="Segoe UI", size=_scaled(18, factor))
        self.tk_caption = tkfont.Font(family="Segoe UI", size=_scaled(16, factor), weight="bold")
        self._drawn_px = self._portrait_px()
        self._fit_job = None
        self._note_width = 0
        self._build()
        self._paint()
        ui_scale.add_listener(self._on_ui_scale)
        Theme.add_listener(self._on_theme)
        self.after(80, self._fit_blurbs)

    def _on_theme(self, _mode: str) -> None:
        self.portraits.cache.clear()
        self._paint()

    def shutdown(self) -> None:
        ui_scale.remove_listener(self._on_ui_scale)
        Theme.remove_listener(self._on_theme)
        if self._fit_job is not None:
            self.after_cancel(self._fit_job)
            self._fit_job = None
        self._hide_ghost()

    def destroy(self):
        self.shutdown()
        return super().destroy()

    def _portrait_px(self) -> int:
        return max(48, round(_PORTRAIT_BASE * ui_scale.current_factor()))

    def _on_ui_scale(self, _percent: int) -> None:
        factor = ui_scale.current_factor()
        self.tk_body.configure(size=_scaled(18, factor))
        self.tk_caption.configure(size=_scaled(16, factor))
        pixels = self._portrait_px()
        if pixels != self._drawn_px:
            self._drawn_px = pixels
            per_row = 2 if pixels >= 96 else 3
            for token in self._roster_tokens.values():
                token.set_size(pixels)
            if self._ghost_token is not None:
                self._ghost_token.set_size(pixels)
            for holder in self._holders.values():
                tokens = [child for child in holder.winfo_children() if isinstance(child, _Token)]
                for index, token in enumerate(tokens):
                    token.set_size(pixels)
                    token.grid(row=index // per_row, column=index % per_row, padx=6, pady=6, sticky="w")
        self._schedule_fit()

    def _build(self) -> None:
        header = ctk.CTkFrame(self, fg_color=Theme.header, corner_radius=0, height=78)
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
        ).pack(side="left", padx=(14, 8), pady=18)
        titles = ctk.CTkFrame(header, fg_color="transparent")
        titles.pack(side="left", pady=12)
        ctk.CTkLabel(
            titles,
            text="NPC Housing",
            font=ctk.CTkFont(size=22, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w")
        ctk.CTkLabel(
            titles,
            text="Simulated towns",
            font=ctk.CTkFont(size=14),
            text_color=Theme.muted,
        ).pack(anchor="w")

        ctk.CTkButton(
            header,
            text="Reset",
            width=88,
            height=36,
            font=ctk.CTkFont(size=15, weight="bold"),
            fg_color=Theme.card,
            hover_color=Theme.card_hover,
            text_color=Theme.text,
            command=self._reset,
        ).pack(side="right", padx=(8, 16), pady=18)
        ctk.CTkButton(
            header,
            text="Save preset",
            width=120,
            height=36,
            font=ctk.CTkFont(size=15, weight="bold"),
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            text_color=Theme.on_accent,
            command=self._save_preset,
        ).pack(side="right", padx=8, pady=18)
        self.presets = ctk.CTkOptionMenu(
            header,
            width=170,
            height=36,
            font=ctk.CTkFont(size=14),
            fg_color=Theme.card,
            button_color=Theme.stroke,
            button_hover_color=Theme.card_hover,
            dropdown_fg_color=Theme.panel,
            dropdown_hover_color=Theme.card_hover,
            text_color=Theme.text,
            values=[_PRESET_PLACEHOLDER],
            command=self._load_preset,
        )
        self.presets.pack(side="right", padx=8, pady=18)
        self._refresh_presets()

        self.note = ctk.CTkLabel(
            self,
            text=(
                "Drag a portrait into a house. People in the same house live within 25 tiles. "
                "Other biomes are separate towns, so they do not crowd each other. "
                "Drag someone back to the list to move them out."
            ),
            text_color=Theme.muted,
            font=ctk.CTkFont(size=15),
            wraplength=860,
            justify="left",
            anchor="w",
        )
        self.note.pack(anchor="w", padx=18, pady=(12, 0))
        self._build_summary()
        self.bind("<Configure>", self._on_resize)

        body = ctk.CTkFrame(self, fg_color="transparent")
        body.pack(fill="both", expand=True, padx=14, pady=12)

        self.board = ctk.CTkScrollableFrame(body, fg_color="transparent", corner_radius=0)
        for column in range(2):
            self.board.grid_columnconfigure(column, weight=1)

        for index, biome in enumerate(BIOMES):
            house = self._make_house(biome)
            house.grid(row=index // 2, column=index % 2, sticky="nsew", padx=6, pady=6)
            self._houses[biome.id] = house

        self.side = ctk.CTkFrame(body, fg_color=Theme.panel, corner_radius=0)
        self.side.grid_rowconfigure(3, weight=1)
        self.side.grid_columnconfigure(0, weight=1)
        mount_split(body, self.board, self.side, right_width=480, min_left=320, min_right=320)
        self.side.bind("<Configure>", lambda _event: self._schedule_fit())

        ctk.CTkLabel(
            self.side,
            text="TOWN NPCS",
            text_color=Theme.muted,
            font=ctk.CTkFont(size=13, weight="bold"),
        ).grid(row=0, column=0, sticky="w", padx=14, pady=(14, 4))

        self.search = ctk.CTkEntry(
            self.side,
            height=34,
            placeholder_text="Search NPCs",
            font=ctk.CTkFont(size=14),
            fg_color=Theme.bg,
            border_color=Theme.stroke,
            text_color=Theme.text,
        )
        self.search.grid(row=1, column=0, sticky="ew", padx=12, pady=(0, 6))
        self.search.bind("<KeyRelease>", self._on_search)

        self.hide_housed = ctk.CTkCheckBox(
            self.side,
            text="Hide housed",
            font=ctk.CTkFont(size=14),
            text_color=Theme.text,
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            border_color=Theme.stroke,
            command=self._apply_roster_filter,
        )
        self.hide_housed.grid(row=2, column=0, sticky="w", padx=14, pady=(0, 6))
        self.hide_housed.select()

        self.roster = ctk.CTkScrollableFrame(self.side, fg_color="transparent", corner_radius=0)
        self.roster.grid(row=3, column=0, sticky="nsew", padx=8, pady=(0, 6))
        self._mark_roster(self.roster)

        self.detail = ctk.CTkTextbox(
            self.side,
            height=280,
            fg_color=Theme.bg,
            text_color=Theme.text,
            font=self.font_detail,
            wrap="word",
        )
        self.detail.grid(row=4, column=0, sticky="ew", padx=12, pady=(0, 14))
        self.detail.configure(state="disabled")

        for npc in NPCS:
            self._make_row(npc)
        self._apply_roster_filter()

    def _build_summary(self) -> None:
        strip = ctk.CTkFrame(
            self,
            fg_color=Theme.card,
            corner_radius=0,
            border_width=2,
            border_color=Theme.stroke,
        )
        strip.pack(fill="x", padx=14, pady=(8, 0))
        legend = ctk.CTkFrame(strip, fg_color="transparent")
        legend.pack(fill="x", padx=10, pady=(8, 2))
        ctk.CTkLabel(
            legend,
            text="Shop price",
            text_color=Theme.text,
            font=ctk.CTkFont(size=13, weight="bold"),
        ).pack(side="left", padx=(0, 10))
        for mood, meaning in (
            ("Joyful", "≤82%  much less"),
            ("Happy", "≤100%  usual or less"),
            ("Content", "≤110%  a little more"),
            ("Unhappy", ">110%  charges more"),
        ):
            swatch = ctk.CTkFrame(legend, width=12, height=12, corner_radius=0, fg_color=_mood_color(mood))
            swatch.pack(side="left", padx=(8, 4))
            swatch.pack_propagate(False)
            ctk.CTkLabel(
                legend,
                text=f"{mood}  {meaning}",
                text_color=Theme.muted,
                font=ctk.CTkFont(size=12),
            ).pack(side="left", padx=(0, 6))

        stats = ctk.CTkFrame(strip, fg_color="transparent")
        stats.pack(fill="x", padx=10, pady=(0, 8))
        self.stat_happy = self._stat_cell(stats, "Happy")
        self.stat_upset = self._stat_cell(stats, "Upset")
        self.stat_best = self._stat_cell(stats, "Most happy")
        self.stat_worst = self._stat_cell(stats, "Most angry")

    def _stat_cell(self, master, title: str) -> ctk.CTkLabel:
        cell = ctk.CTkFrame(master, fg_color=Theme.bg, corner_radius=0)
        cell.pack(side="left", fill="x", expand=True, padx=4)
        ctk.CTkLabel(
            cell,
            text=title,
            text_color=Theme.muted,
            font=ctk.CTkFont(size=11, weight="bold"),
        ).pack(anchor="w", padx=8, pady=(4, 0))
        value = ctk.CTkLabel(
            cell,
            text="—",
            text_color=Theme.text,
            font=ctk.CTkFont(size=14, weight="bold"),
        )
        value.pack(anchor="w", padx=8, pady=(0, 4))
        return value

    def _paint_summary(self) -> None:
        pulse = town_pulse(self.assignments)
        if pulse is None:
            self.stat_happy.configure(text="—")
            self.stat_upset.configure(text="—")
            self.stat_best.configure(text="—")
            self.stat_worst.configure(text="—")
            return
        self.stat_happy.configure(text=f"{pulse.happy_percent}% of housed")
        self.stat_upset.configure(text=f"{pulse.upset_percent}% of housed")
        self.stat_best.configure(text=f"{pulse.happiest_name}  {pulse.happiest_price}%")
        self.stat_worst.configure(text=f"{pulse.angriest_name}  {pulse.angriest_price}%")

    def _on_resize(self, event) -> None:
        if event.widget is not self:
            return
        self._note_width = event.width
        self._schedule_fit()

    def _schedule_fit(self, _event=None) -> None:
        if self._fit_job is not None:
            self.after_cancel(self._fit_job)
        self._fit_job = self.after(40, self._run_fit)

    def _run_fit(self) -> None:
        self._fit_job = None
        if not self.winfo_exists():
            return
        if self._note_width:
            self.note.configure(wraplength=max(420, self._note_width - 48))
        self._fit_blurbs()

    def _fit_blurbs(self) -> None:
        sample = next(iter(self._blurbs.values()), None)
        if sample is None:
            return
        width = sample.master.winfo_width()
        if width < 80:
            panel = self.side.winfo_width()
            if panel < 80:
                panel = 480
            width = panel - self._portrait_px() - 96
        for blurb in self._blurbs.values():
            blurb.configure(wraplength=max(180, width - 12))

    def _on_search(self, _event=None) -> None:
        self._query = self.search.get()
        self._apply_roster_filter()

    def _apply_roster_filter(self) -> None:
        if not self._rows:
            return
        text = self._query.strip().casefold()
        hide_housed = bool(self.hide_housed.get())
        for npc in NPCS:
            row = self._rows[npc.id]
            housed = self.assignments[npc.id] is not None
            matches = not text or text in npc.name.casefold() or text in npc.spawn.casefold()
            if matches and not (hide_housed and housed):
                row.pack(fill="x", pady=4)
            else:
                row.pack_forget()

    def _reset(self) -> None:
        if not any(self.assignments.values()):
            return
        if not messagebox.askyesno(
            "Reset houses",
            "Move every NPC out of their house?",
            parent=self.winfo_toplevel(),
        ):
            return
        for npc_id in self.assignments:
            self.assignments[npc_id] = None
        self._paint()

    def _save_preset(self) -> None:
        dialog = ctk.CTkInputDialog(
            text="Name this layout. Saving again with the same name replaces it.",
            title="Save preset",
            font=self.font_body,
            button_fg_color=Theme.accent,
            button_hover_color=Theme.accent_hover,
            button_text_color=Theme.on_accent,
        )
        name = dialog.get_input()
        if name is None:
            return
        name = name.strip()
        if not name or name == _PRESET_PLACEHOLDER:
            return
        write_preset(name, self.assignments)
        self._refresh_presets(select=name)

    def _load_preset(self, name: str) -> None:
        if self._ignore_preset or name == _PRESET_PLACEHOLDER:
            return
        stored = read_presets().get(name)
        if stored is None:
            return
        biome_ids = {biome.id for biome in BIOMES}
        for npc in NPCS:
            biome = stored.get(npc.id)
            self.assignments[npc.id] = biome if biome in biome_ids else None
        self._paint()

    def _refresh_presets(self, select: str | None = None) -> None:
        names = list(read_presets())
        values = [_PRESET_PLACEHOLDER, *names] if names else [_PRESET_PLACEHOLDER]
        self._ignore_preset = True
        try:
            self.presets.configure(values=values)
            self.presets.set(select if select in values else _PRESET_PLACEHOLDER)
        finally:
            self._ignore_preset = False

    def _make_house(self, biome: Biome) -> ctk.CTkFrame:
        house = ctk.CTkFrame(
            self.board,
            fg_color=Theme.card,
            corner_radius=0,
            border_width=1,
            border_color=Theme.stroke,
        )
        self._mark_house(house, biome.id)
        top = ctk.CTkFrame(house, fg_color="transparent")
        top.pack(fill="x", padx=12, pady=(12, 6))
        self._mark_house(top, biome.id)
        swatch = ctk.CTkFrame(top, width=16, height=16, corner_radius=4, fg_color=biome.color)
        swatch.pack(side="left", padx=(0, 8))
        swatch.pack_propagate(False)
        self._mark_house(swatch, biome.id)
        name = ctk.CTkLabel(
            top,
            text=biome.name,
            text_color=Theme.text,
            font=self.font_name,
        )
        name.pack(side="left")
        self._house_names[biome.id] = name
        pylon = ctk.CTkLabel(
            top,
            text="",
            text_color=Theme.teal,
            font=self.font_body,
        )
        pylon.pack(side="right")
        self._pylon_labels[biome.id] = pylon
        holder = tk.Frame(house, bg=Theme.card)
        holder.pack(fill="both", expand=True, padx=10, pady=(0, 12))
        self._mark_house(holder, biome.id)
        self._holders[biome.id] = holder
        return house

    def _make_row(self, npc: Npc) -> None:
        row = ctk.CTkFrame(self.roster, fg_color=Theme.card, corner_radius=0, border_width=2, border_color=Theme.stroke)
        row.pack(fill="x", pady=4)
        self._rows[npc.id] = row
        token = _Token(
            row,
            self.portraits,
            npc,
            None,
            self._portrait_px(),
            self.tk_caption,
            show_name=False,
        )
        token.pack(side="left", padx=(8, 10), pady=8)
        self._roster_tokens[npc.id] = token
        words = ctk.CTkFrame(row, fg_color="transparent")
        words.pack(side="left", fill="x", expand=True, pady=8, padx=(0, 10))
        ctk.CTkLabel(
            words,
            text=npc.name,
            text_color=Theme.text,
            font=self.font_name,
            anchor="w",
        ).pack(anchor="w")
        blurb = tk.Label(
            words,
            text=_first_sentence(npc.spawn),
            bg=Theme.card,
            fg=Theme.muted,
            font=self.tk_body,
            anchor="w",
            justify="left",
            wraplength=280,
        )
        blurb.pack(anchor="w", fill="x")
        self._blurbs[npc.id] = blurb
        status = ctk.CTkLabel(
            words,
            text="No house",
            text_color=Theme.muted,
            font=self.font_body,
            anchor="w",
        )
        status.pack(anchor="w", pady=(4, 0))
        self._status[npc.id] = status
        self._bind_drag(row, npc.id)
        self._mark_roster(row)

    def _mark_house(self, widget, biome_id: str) -> None:
        widget.drop_biome = biome_id
        for child in widget.winfo_children():
            if getattr(child, "drop_roster", False):
                continue
            self._mark_house(child, biome_id)

    def _mark_roster(self, widget) -> None:
        widget.drop_roster = True
        for child in widget.winfo_children():
            self._mark_roster(child)

    def _bind_drag(self, widget, npc_id: str) -> None:
        widget.bind("<ButtonPress-1>", lambda event, npc=npc_id: self._arm_drag(npc, event))
        for child in widget.winfo_children():
            self._bind_drag(child, npc_id)

    def _arm_drag(self, npc_id: str, event) -> None:
        self._drag_id = npc_id
        self._drag_x = event.x_root
        self._drag_y = event.y_root
        self._drag_moved = False
        root = self.winfo_toplevel()
        root.bind("<B1-Motion>", self._drag_motion)
        root.bind("<ButtonRelease-1>", self._drag_release)

    def _drag_motion(self, event) -> None:
        if self._drag_id is None:
            return
        if abs(event.x_root - self._drag_x) + abs(event.y_root - self._drag_y) < 8:
            return
        self._drag_moved = True
        self._show_ghost(self._drag_id, event.x_root, event.y_root)

    def _drag_release(self, event) -> None:
        root = self.winfo_toplevel()
        root.unbind("<B1-Motion>")
        root.unbind("<ButtonRelease-1>")
        npc_id = self._drag_id
        moved = self._drag_moved
        self._drag_id = None
        self._hide_ghost()
        if npc_id is None:
            return
        if not moved:
            self.selected = npc_id
            self._paint()
            return
        self.update_idletasks()
        target = self._drop_target(event.x_root, event.y_root)
        if target is None:
            self.selected = npc_id
            self._paint()
            return
        if getattr(target, "drop_biome", None):
            self.assignments[npc_id] = target.drop_biome
        elif getattr(target, "drop_roster", False):
            self.assignments[npc_id] = None
        self.selected = npc_id
        self._paint()

    def _drop_target(self, x: int, y: int):
        widget = self.winfo_containing(x, y)
        while widget is not None:
            if getattr(widget, "drop_biome", None):
                return widget
            if getattr(widget, "drop_roster", False):
                return widget
            widget = getattr(widget, "master", None)
        return None

    def _show_ghost(self, npc_id: str, x: int, y: int) -> None:
        npc = NPC_BY_ID[npc_id]
        if self._ghost is None:
            ghost = tk.Toplevel(self)
            ghost.overrideredirect(True)
            ghost.attributes("-topmost", True)
            ghost.configure(bg=Theme.card)
            self._ghost_token = _Token(
                ghost,
                self.portraits,
                npc,
                None,
                self._portrait_px(),
                self.tk_caption,
                show_name=True,
            )
            self._ghost_token.pack(padx=4, pady=4)
            self._ghost = ghost
        else:
            self._ghost_token.set_npc(npc, None)
        self._ghost.geometry(f"+{x + 12}+{y + 12}")
        self._ghost.deiconify()

    def _hide_ghost(self) -> None:
        if self._ghost is not None:
            self._ghost.withdraw()

    def _paint(self) -> None:
        housed = {npc_id: biome for npc_id, biome in self.assignments.items() if biome}
        pixels = self._portrait_px()
        per_row = 2 if pixels >= 96 else 3
        for biome in BIOMES:
            residents = [npc for npc in NPCS if self.assignments[npc.id] == biome.id]
            holder = self._holders[biome.id]
            for child in list(holder.winfo_children()):
                child.destroy()
            if not residents:
                empty = tk.Label(
                    holder,
                    text="Drop an NPC here",
                    bg=Theme.card,
                    fg=Theme.muted,
                    font=self.tk_body,
                )
                empty.pack(anchor="w", padx=6, pady=10)
                self._mark_house(empty, biome.id)
            else:
                for index, npc in enumerate(residents):
                    others = [item.id for item in residents if item.id != npc.id]
                    happiness = score_resident(npc.id, biome.id, others)
                    token = _Token(
                        holder,
                        self.portraits,
                        npc,
                        happiness,
                        pixels,
                        self.tk_caption,
                        show_name=True,
                    )
                    token.grid(
                        row=index // per_row,
                        column=index % per_row,
                        padx=6,
                        pady=6,
                        sticky="w",
                    )
                    self._mark_house(token, biome.id)
                    self._bind_drag(token, npc.id)
            if pylon_for_sale(biome.id, housed):
                self._pylon_labels[biome.id].configure(text="Pylon for sale")
            else:
                self._pylon_labels[biome.id].configure(text="")
        for npc in NPCS:
            biome_id = self.assignments[npc.id]
            row = self._rows[npc.id]
            selected = npc.id == self.selected
            bg = Theme.card_hover if selected else Theme.card
            if selected:
                row.configure(fg_color=Theme.card_hover, border_width=1, border_color=Theme.accent)
            else:
                row.configure(fg_color=Theme.card, border_width=0)
            self._blurbs[npc.id].configure(bg=bg)
            self._roster_tokens[npc.id].set_bg(bg)
            if biome_id is None:
                self._status[npc.id].configure(text="No house", text_color=Theme.muted)
                continue
            others = [
                item for item, placed in self.assignments.items() if placed == biome_id and item != npc.id
            ]
            happiness = score_resident(npc.id, biome_id, others)
            place = next(biome.name for biome in BIOMES if biome.id == biome_id)
            self._status[npc.id].configure(
                text=f"{place}  ·  {happiness.percent}% price  ·  {happiness.mood}",
                text_color=Theme.text,
            )
        self._apply_roster_filter()
        self._paint_summary()
        self._paint_detail()

    def _paint_detail(self) -> None:
        npc = NPC_BY_ID[self.selected]
        biome_id = self.assignments[npc.id]
        lines = [npc.name, "", npc.spawn, ""]
        lines.append("Biomes")
        lines.extend(_opinion_lines(npc, "biome"))
        lines.append("")
        lines.append("Neighbors")
        lines.extend(_opinion_lines(npc, "npc"))
        lines.append("")
        if biome_id is None:
            lines.append("Not housed. Drag their portrait into a biome.")
        else:
            others = [
                item for item, placed in self.assignments.items() if placed == biome_id and item != npc.id
            ]
            happiness = score_resident(npc.id, biome_id, others)
            place = next(biome.name for biome in BIOMES if biome.id == biome_id)
            lines.append(f"Shop price {happiness.percent}%  ·  {happiness.mood}")
            if happiness.percent > 100:
                lines.append("Over 100% means they charge more than their usual price.")
            elif happiness.percent < 100:
                lines.append("Under 100% means they charge less than their usual price.")
            if not happiness.factors:
                lines.append("No bonuses or penalties.")
            for factor in happiness.factors:
                lines.append(f"×{int(round(factor.multiplier * 100))}%  {factor.label}")
        self.detail.configure(state="normal")
        self.detail.delete("1.0", "end")
        self.detail.insert("end", "\n".join(lines))
        self.detail.configure(state="disabled")


def _scaled(size: int, factor: float) -> int:
    return max(11, round(size * factor))


def _first_sentence(text: str) -> str:
    head = text.split(". ")[0]
    if not head.endswith("."):
        head += "."
    return head


def _opinion_lines(npc: Npc, kind: str) -> list[str]:
    if npc.princess and kind == "biome":
        return ["No biome preference."]
    if npc.princess and kind == "npc":
        return ["Loves up to three neighbors. Unhappy with fewer than two nearby."]
    if kind == "biome":
        groups = (
            ("Loves", npc.loved_biomes),
            ("Likes", npc.liked_biomes),
            ("Dislikes", npc.disliked_biomes),
            ("Hates", npc.hated_biomes),
        )
        names = {biome.id: biome.name for biome in BIOMES}
    else:
        groups = (
            ("Loves", npc.loved_npcs),
            ("Likes", npc.liked_npcs),
            ("Dislikes", npc.disliked_npcs),
            ("Hates", npc.hated_npcs),
        )
        names = {item.id: item.name for item in NPCS}
    lines = []
    for label, ids in groups:
        if not ids:
            continue
        shown = ", ".join(names[item] for item in ids)
        lines.append(f"{label}: {shown}")
    if kind == "npc":
        lines.append("Likes: Princess")
    if not lines:
        return ["No strong opinions."]
    return lines


class _Token(tk.Frame):
    def __init__(
        self,
        master,
        portraits: _PortraitBook,
        npc: Npc,
        happiness: Happiness | None,
        size: int,
        caption_font,
        show_name: bool = True,
    ) -> None:
        super().__init__(master, bg=Theme.card, padx=2, pady=2)
        self.portraits = portraits
        self.npc = npc
        self.happiness = happiness
        self.size = size
        self._show_name = show_name
        self.picture = tk.Label(self, bg=Theme.card, bd=0)
        self.picture.pack()
        self.caption = tk.Label(
            self,
            bg=Theme.card,
            fg=Theme.text,
            font=caption_font,
            justify="center",
        )
        if show_name:
            self.caption.pack()
        self.set_npc(npc, happiness)

    def set_size(self, size: int) -> None:
        self.size = size
        self.set_npc(self.npc, self.happiness)

    def set_bg(self, color: str) -> None:
        self.configure(bg=color)
        self.picture.configure(bg=color)
        self.caption.configure(bg=color)

    def set_npc(self, npc: Npc, happiness: Happiness | None) -> None:
        self.npc = npc
        self.happiness = happiness
        mood = None if happiness is None else happiness.mood
        ring = Theme.stroke if mood is None else _mood_color(mood)
        self.photo = self.portraits.get(npc.id, self.size, ring)
        self.picture.configure(image=self.photo)
        if not self._show_name:
            return
        first = npc.name.split()[0]
        if happiness is None:
            self.caption.configure(text=first)
        else:
            self.caption.configure(text=f"{first}\n{happiness.percent}%")
