"""Per-character checklist of Terraria's permanent consumables."""

from __future__ import annotations

import tkinter as tk

import customtkinter as ctk

from terratools import ui_scale
from terratools.consumables.data import BOOSTS, Boost
from terratools.consumables.icons import sprite
from terratools.consumables.progress import add_one, can_add, health, is_finished, mana, remove_one, used_count
from terratools.consumables.saves import Character, new_character, read_roster, write_roster
from terratools.split import mount_split
from terratools.theme import Theme

_TIP_DELAY = 1000


class ConsumablesView(ctk.CTkFrame):
    def __init__(self, master, on_back) -> None:
        super().__init__(master, fg_color=Theme.bg, corner_radius=0)
        self.on_back = on_back
        self.roster = read_roster()
        self._ignore_pick = False
        self._tip_job = None
        self._tip: tk.Toplevel | None = None
        self._tip_item: str | None = None
        self._tip_at = (0, 0)
        self._icon_px = max(28, round(36 * ui_scale.current_factor()))
        self._build()
        self._sync_picker()
        self._paint()
        ui_scale.add_listener(self._on_scale)
        Theme.add_listener(self._on_theme)

    def shutdown(self) -> None:
        self._clear_tip()
        ui_scale.remove_listener(self._on_scale)
        Theme.remove_listener(self._on_theme)

    def destroy(self):
        self.shutdown()
        return super().destroy()

    def _on_theme(self, _mode: str) -> None:
        self._paint()

    def _on_scale(self, _percent: int) -> None:
        self._paint()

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
            text="Consumables",
            font=ctk.CTkFont(size=22, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w")
        ctk.CTkLabel(
            titles,
            text="Permanent boosts for one character",
            font=ctk.CTkFont(size=14),
            text_color=Theme.muted,
        ).pack(anchor="w")

        ctk.CTkButton(
            header,
            text="New",
            width=72,
            height=36,
            font=ctk.CTkFont(size=15, weight="bold"),
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            text_color=Theme.on_accent,
            command=self._new_character,
        ).pack(side="right", padx=(8, 16), pady=18)
        self.picker = ctk.CTkOptionMenu(
            header,
            width=220,
            height=36,
            values=["—"],
            font=ctk.CTkFont(size=14),
            fg_color=Theme.card,
            button_color=Theme.stroke,
            button_hover_color=Theme.card_hover,
            dropdown_fg_color=Theme.panel,
            dropdown_hover_color=Theme.card_hover,
            text_color=Theme.text,
            command=self._on_pick,
        )
        self.picker.pack(side="right", pady=18)

        body = ctk.CTkFrame(self, fg_color="transparent")
        body.pack(fill="both", expand=True, padx=14, pady=12)
        self.stats = ctk.CTkFrame(body, fg_color=Theme.panel, corner_radius=0)
        self.list_side = ctk.CTkFrame(body, fg_color=Theme.panel, corner_radius=0)
        mount_split(body, self.stats, self.list_side, right_width=560, min_left=280, min_right=360)

        self.name_label = ctk.CTkLabel(
            self.stats,
            text="No character",
            font=ctk.CTkFont(size=22, weight="bold"),
            text_color=Theme.text,
            anchor="w",
        )
        self.name_label.pack(fill="x", padx=18, pady=(18, 8))
        self.hp_label = ctk.CTkLabel(
            self.stats,
            text="HP: —",
            font=ctk.CTkFont(size=18, weight="bold"),
            text_color=Theme.text,
            anchor="w",
        )
        self.hp_label.pack(fill="x", padx=18, pady=2)
        self.mana_label = ctk.CTkLabel(
            self.stats,
            text="Mana: —",
            font=ctk.CTkFont(size=18, weight="bold"),
            text_color=Theme.text,
            anchor="w",
        )
        self.mana_label.pack(fill="x", padx=18, pady=(2, 14))
        ctk.CTkLabel(
            self.stats,
            text="Buffs",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color=Theme.muted,
            anchor="w",
        ).pack(fill="x", padx=18)
        self.buffs = tk.Frame(self.stats, bg=Theme.panel)
        self.buffs.pack(fill="both", expand=True, padx=14, pady=(8, 14))

        top = ctk.CTkFrame(self.list_side, fg_color="transparent")
        top.pack(fill="x", padx=12, pady=(12, 6))
        ctk.CTkLabel(
            top,
            text="Consumables",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color=Theme.text,
        ).pack(side="left")
        self.hide_used = ctk.CTkCheckBox(
            top,
            text="Hide used",
            font=ctk.CTkFont(size=14),
            text_color=Theme.text,
            fg_color=Theme.accent,
            hover_color=Theme.accent_hover,
            border_color=Theme.stroke,
            command=self._paint_list,
        )
        self.hide_used.pack(side="right")
        self.hide_used.select()
        self.rows = ctk.CTkScrollableFrame(self.list_side, fg_color="transparent", corner_radius=0)
        self.rows.pack(fill="both", expand=True, padx=8, pady=(0, 8))

    def _selected(self) -> Character | None:
        for character in self.roster.characters:
            if character.id == self.roster.selected:
                return character
        return None

    def _menu_label(self, character: Character) -> str:
        shared = sum(1 for other in self.roster.characters if other.name == character.name)
        if shared > 1:
            return f"{character.name} ({character.id[:4]})"
        return character.name

    def _sync_picker(self) -> None:
        labels = [self._menu_label(character) for character in self.roster.characters] or ["—"]
        self._ignore_pick = True
        self.picker.configure(values=labels)
        current = self._selected()
        self.picker.set(self._menu_label(current) if current is not None else "—")
        self._ignore_pick = False

    def _on_pick(self, label: str) -> None:
        if self._ignore_pick:
            return
        for character in self.roster.characters:
            if self._menu_label(character) == label:
                self.roster.selected = character.id
                write_roster(self.roster)
                self._paint()
                return

    def _new_character(self) -> None:
        dialog = ctk.CTkInputDialog(text="Character name", title="New character")
        name = dialog.get_input()
        if name is None or not name.strip():
            return
        character = new_character(name)
        self.roster.characters.append(character)
        self.roster.selected = character.id
        write_roster(self.roster)
        self._sync_picker()
        self._paint()

    def _save_used(self, used: dict) -> None:
        character = self._selected()
        if character is None:
            return
        character.used = used
        write_roster(self.roster)
        self._paint()

    def _paint(self) -> None:
        self._clear_tip()
        character = self._selected()
        pixels = max(28, round(36 * ui_scale.current_factor()))
        self._icon_px = pixels
        if character is None:
            self.name_label.configure(text="Add a character")
            self.hp_label.configure(text="HP: —")
            self.mana_label.configure(text="Mana: —")
        else:
            self.name_label.configure(text=character.name)
            self.hp_label.configure(text=f"HP: {health(character.used)} / 500")
            self.mana_label.configure(text=f"Mana: {mana(character.used)} / 200")
        self._paint_buffs(character, pixels)
        self._paint_list()

    def _paint_buffs(self, character: Character | None, pixels: int) -> None:
        for child in self.buffs.winfo_children():
            child.destroy()
        self.buffs.configure(bg=Theme.panel)
        owned = []
        if character is not None:
            owned = [item for item in BOOSTS if item.kind == "buff" and is_finished(item, character.used)]
        if not owned:
            tk.Label(
                self.buffs,
                text="None yet",
                bg=Theme.panel,
                fg=Theme.muted,
                font=("Segoe UI", 13),
                anchor="w",
            ).pack(anchor="w", padx=4, pady=4)
            return
        wrap = tk.Frame(self.buffs, bg=Theme.panel)
        wrap.pack(fill="x")
        for index, item in enumerate(owned):
            box = tk.Label(wrap, image=sprite(item.id, pixels), bg=Theme.panel, bd=0, cursor="hand2")
            box.grid(row=index // 6, column=index % 6, padx=4, pady=4)
            box.bind("<Enter>", lambda event, widget=box, boost=item: self._arm_tip(widget, boost, event))
            box.bind("<Leave>", lambda event, widget=box: self._leave_tip(event, widget))

    def _paint_list(self) -> None:
        self._clear_tip()
        for child in self.rows.winfo_children():
            child.destroy()
        character = self._selected()
        used = character.used if character is not None else {}
        hide = self.hide_used.get() == 1
        shown = [item for item in BOOSTS if not (hide and is_finished(item, used))]
        if not shown:
            ctk.CTkLabel(
                self.rows,
                text="Everything on this list is used.",
                font=ctk.CTkFont(size=14),
                text_color=Theme.muted,
            ).pack(anchor="w", padx=8, pady=12)
            return
        for item in shown:
            _BoostRow(
                self.rows,
                item,
                used,
                character is not None,
                self._icon_px,
                self._save_used,
                self._arm_tip,
                self._leave_tip,
            ).pack(fill="x", pady=4)

    def _arm_tip(self, widget, item: Boost, event=None) -> None:
        if event is not None:
            self._tip_at = (event.x_root, event.y_root)
        if self._tip_item == item.id and (self._tip_job is not None or self._tip is not None):
            return
        self._clear_tip()
        self._tip_item = item.id
        self._tip_job = self.after(_TIP_DELAY, lambda: self._show_tip(widget, item))

    def _leave_tip(self, event, widget) -> None:
        landed = widget.winfo_containing(event.x_root, event.y_root)
        if landed is not None and (landed is widget or str(landed).startswith(str(widget))):
            return
        self._clear_tip()

    def _show_tip(self, widget, item: Boost) -> None:
        self._tip_job = None
        if not widget.winfo_exists():
            return
        tip = tk.Toplevel(self)
        tip.overrideredirect(True)
        tip.attributes("-topmost", True)
        tip.configure(bg=Theme.stroke)
        body = tk.Frame(tip, bg=Theme.card, padx=12, pady=10)
        body.pack(padx=1, pady=1)
        tk.Label(
            body,
            text=item.name,
            bg=Theme.card,
            fg=Theme.text,
            font=("Segoe UI", 13, "bold"),
            anchor="w",
        ).pack(anchor="w")
        tk.Label(
            body,
            text=item.effect,
            bg=Theme.card,
            fg=Theme.text,
            font=("Segoe UI", 12),
            anchor="w",
            justify="left",
            wraplength=320,
        ).pack(anchor="w", pady=(4, 0))
        tk.Label(
            body,
            text=item.source,
            bg=Theme.card,
            fg=Theme.muted,
            font=("Segoe UI", 12),
            anchor="w",
            justify="left",
            wraplength=320,
        ).pack(anchor="w", pady=(6, 0))
        tip.update_idletasks()
        width = tip.winfo_reqwidth()
        height = tip.winfo_reqheight()
        pointer_x, pointer_y = self._tip_at
        x = pointer_x + 16
        y = pointer_y + 22
        screen_w = tip.winfo_screenwidth()
        screen_h = tip.winfo_screenheight()
        if x + width > screen_w - 8:
            x = pointer_x - width - 12
        if y + height > screen_h - 8:
            y = pointer_y - height - 12
        x = max(8, min(x, screen_w - width - 8))
        y = max(8, min(y, screen_h - height - 8))
        tip.geometry(f"+{x}+{y}")
        self._tip = tip

    def _clear_tip(self) -> None:
        if self._tip_job is not None:
            self.after_cancel(self._tip_job)
            self._tip_job = None
        if self._tip is not None:
            self._tip.destroy()
            self._tip = None
        self._tip_item = None


class _BoostRow(tk.Frame):
    def __init__(self, master, item: Boost, used: dict, enabled: bool, pixels: int, on_change, arm_tip, leave_tip) -> None:
        super().__init__(master, bg=Theme.card)
        self.item = item
        self._parts = [self]
        count = used_count(used, item.id)
        icon = tk.Label(self, image=sprite(item.id, pixels), bg=Theme.card, bd=0)
        icon.grid(row=0, column=0, rowspan=2, padx=(10, 8), pady=8)
        self._parts.append(icon)
        title = f"{item.name}    {count} / {item.maximum}" if item.maximum > 1 else item.name
        name = tk.Label(
            self,
            text=title,
            bg=Theme.card,
            fg=Theme.text,
            font=("Segoe UI", 13, "bold"),
            anchor="w",
        )
        name.grid(row=0, column=1, sticky="ew", pady=(8, 0))
        self._parts.append(name)
        detail = tk.Label(
            self,
            text=item.effect,
            bg=Theme.card,
            fg=Theme.muted,
            font=("Segoe UI", 11),
            anchor="w",
            justify="left",
            wraplength=280,
        )
        detail.grid(row=1, column=1, sticky="ew", pady=(0, 8))
        self._parts.append(detail)
        actions = tk.Frame(self, bg=Theme.card)
        actions.grid(row=0, column=2, rowspan=2, padx=8)
        self._parts.append(actions)
        self.grid_columnconfigure(1, weight=1)
        finished = is_finished(item, used)
        if count > 0 and enabled and not finished:
            minus = ctk.CTkButton(
                actions,
                text="−",
                width=36,
                height=32,
                font=ctk.CTkFont(size=16, weight="bold"),
                fg_color=Theme.panel,
                hover_color=Theme.card_hover,
                text_color=Theme.text,
                command=lambda: on_change(remove_one(used, item.id)),
            )
            minus.pack(side="left", padx=(0, 6))
            self._parts.append(minus)
        if finished:
            label, state, command = "Undo", "normal", lambda: on_change(remove_one(used, item.id))
        elif item.id == "life_fruit" and health(used) < 400:
            label, state, command = "400 HP", "disabled", lambda: None
        else:
            label = "Add"
            state = "normal" if enabled else "disabled"
            command = lambda: on_change(add_one(used, item.id))
        locked = state == "disabled"
        add = ctk.CTkButton(
            actions,
            text=label,
            width=88,
            height=32,
            font=ctk.CTkFont(size=14, weight="bold"),
            fg_color=Theme.panel if locked else Theme.accent,
            hover_color=Theme.panel if locked else Theme.accent_hover,
            text_color=Theme.muted if locked else Theme.on_accent,
            state=state,
            command=command,
        )
        add.pack(side="left")
        self._parts.append(add)
        for widget in self._parts:
            widget.bind("<Enter>", lambda event, boost=item: arm_tip(self, boost, event))
            widget.bind("<Leave>", lambda event: leave_tip(event, self))
