"""Toolbox window: a searchable grid of tools, and the screen that opens one."""

from terratools.dpi import enable_dpi

enable_dpi()

import tkinter as tk
import tkinter.font as tkfont

import customtkinter as ctk

from terratools import ui_scale
from terratools.registry import TOOLS, categories, filter_tools
from terratools.scroll import nearest_scroll_canvas, scroll_canvas
from terratools.theme import LABELS, MODES, Theme, appearance, read_mode, write_mode
from terratools.ui_scale import SteadyScale


class ToolboxApp(ctk.CTk):
    def __init__(self) -> None:
        # Process DPI awareness is already on, so capture and clicks share pixels
        # with the game. Don't let customtkinter scale a second time.
        ctk.deactivate_automatic_dpi_awareness()
        ui_scale.load()
        Theme.use(read_mode())
        ctk.set_appearance_mode(appearance(Theme.mode))
        super().__init__()

        self.title("TerraTools")
        self.geometry("1180x760")
        self.minsize(960, 640)
        self.configure(fg_color=Theme.bg)
        self.protocol("WM_DELETE_WINDOW", self._on_close)

        self.tool_view = None
        self._scale_job = None
        self._save_job = None
        self._pending_scale = ui_scale.current_percent()
        self._menu = None
        self._menu_tab = None
        self._menu_rows: list[tk.Label] = []
        self.bind("<Button-1>", self._menu_click, add="+")
        self.bind("<MouseWheel>", self._on_wheel)
        self._build_scale_bar()
        self.home = HomeView(self, self.open_tool)
        self.home.pack(fill="both", expand=True)

    def _build_scale_bar(self) -> None:
        bar = tk.Frame(self, bg=Theme.stone, height=40)
        bar.pack(fill="x")
        bar.pack_propagate(False)
        tabs = tk.Frame(bar, bg=Theme.stone)
        tabs.pack(side="left", padx=(8, 0))
        self.app_tab = self._tab(tabs, "App", self._open_app_menu)
        self.view_tab = self._tab(tabs, "View", self._open_view_menu)
        box = tk.Frame(bar, bg=Theme.stone, width=310, height=40)
        box.pack(side="right")
        box.pack_propagate(False)
        tk.Label(
            box,
            text="Scale",
            bg=Theme.stone,
            fg=Theme.muted,
            font=("Segoe UI", 12),
        ).place(x=0, y=8)
        self.scale_slider = SteadyScale(box, self._on_scale)
        self.scale_slider.place(x=52, y=8)
        self.scale_slider.set(self._pending_scale)
        self.scale_readout = tk.Label(
            box,
            text=f"{self._pending_scale}%",
            width=5,
            anchor="w",
            bg=Theme.stone,
            fg=Theme.text,
            font=("Segoe UI", 12),
        )
        self.scale_readout.place(x=230, y=8)

    def _tab(self, master, text: str, command):
        label = tk.Label(
            master,
            text=text,
            bg=Theme.stone,
            fg=Theme.text,
            font=("Segoe UI", 12, "bold"),
            padx=14,
            pady=6,
            cursor="hand2",
        )
        label.pack(side="left", padx=(0, 2), pady=4)
        label.bind("<Button-1>", command)
        return label

    def _open_app_menu(self, _event=None):
        self._open_menu(self.app_tab, [("Exit app", self._on_close)])
        return "break"

    def _open_view_menu(self, _event=None):
        items: list[tuple[str, object] | None] = [
            ("Show both", lambda: self._set_panes("both")),
            ("Hide left", lambda: self._set_panes("left")),
            ("Hide right", lambda: self._set_panes("right")),
            ("Hide both", lambda: self._set_panes("none")),
            None,
        ]
        for mode in MODES:
            mark = "✓  " if Theme.mode == mode else "     "
            items.append((mark + LABELS[mode], lambda chosen=mode: self._set_theme(chosen)))
        self._open_menu(self.view_tab, items)
        return "break"

    def _open_menu(self, anchor, items) -> None:
        if self._menu is not None and self._menu_tab is anchor:
            self._close_menu()
            return
        self._close_menu()
        # Read the tab's place before building the menu, so a layout pass cannot
        # move it under the pointer.
        x = anchor.winfo_rootx() - self.winfo_rootx()
        y = anchor.winfo_rooty() - self.winfo_rooty()
        tab_w = max(anchor.winfo_width(), 1)
        tab_h = max(anchor.winfo_height(), 1)
        menu = tk.Frame(self, bg=Theme.stone, highlightthickness=0, bd=0)
        # The panel starts on top of the tab, same color as the bar, so the tab
        # and the list read as one piece.
        head = tk.Frame(menu, bg=Theme.stone, height=tab_h)
        head.pack(fill="x")
        head.pack_propagate(False)
        title = tk.Label(
            head,
            text=anchor.cget("text"),
            bg=Theme.stone,
            fg=Theme.text,
            font=("Segoe UI", 12, "bold"),
            anchor="w",
            padx=14,
        )
        title.pack(fill="both", expand=True)
        title.bind("<Button-1>", lambda _event: self._close_menu() or "break")
        head.bind("<Button-1>", lambda _event: self._close_menu() or "break")
        for item in items:
            if item is None:
                tk.Frame(menu, bg=Theme.bg, height=1).pack(fill="x", padx=12, pady=4)
                continue
            label, command = item
            row = tk.Label(
                menu,
                text=label,
                bg=Theme.stone,
                fg=Theme.text,
                font=("Segoe UI", 12),
                anchor="w",
                padx=14,
                pady=7,
                cursor="hand2",
            )
            row.pack(fill="x")
            row.bind("<Enter>", lambda _event, widget=row: self._hover_menu(widget))
            row.bind("<Button-1>", lambda _event, action=command: self._pick_menu(action) or "break")
            self._menu_rows.append(row)
        menu.bind("<Leave>", self._menu_leave)
        measure = tkfont.Font(root=self, family="Segoe UI", size=12)
        width = tab_w
        for item in items:
            if item is not None:
                width = max(width, measure.measure(item[0]) + 36)
        menu.place(x=x, y=y, width=width)
        menu.lift()
        self._menu = menu
        self._menu_tab = anchor

    def _hover_menu(self, row: tk.Label | None) -> None:
        for widget in self._menu_rows:
            widget.configure(bg=Theme.card_hover if widget is row else Theme.stone)

    def _menu_leave(self, event) -> None:
        widget = self.winfo_containing(event.x_root, event.y_root)
        if widget is not None and (widget is self._menu or str(widget).startswith(str(self._menu))):
            return
        self._hover_menu(None)

    def _menu_click(self, event) -> None:
        if self._menu is None:
            return
        widget = event.widget
        while widget is not None:
            if widget is self._menu or widget is self._menu_tab:
                return
            widget = getattr(widget, "master", None)
        self._close_menu()

    def _pick_menu(self, action) -> None:
        self._close_menu()
        action()

    def _close_menu(self) -> None:
        if self._menu is not None:
            self._menu.destroy()
            self._menu = None
            self._menu_tab = None
            self._menu_rows = []

    def _set_panes(self, which: str) -> None:
        split = _find_split(self.tool_view)
        if split is not None:
            split.show(which)

    def _set_theme(self, mode: str) -> None:
        if mode == Theme.mode:
            return
        mapping = Theme.use(mode)
        ctk.set_appearance_mode(appearance(mode))
        write_mode(mode)
        _recolor(self, mapping)
        if self.home.winfo_exists():
            self.home._style_filters()
            self.home.world.redraw()

    def _on_scale(self, percent: int) -> None:
        self._pending_scale = percent
        self.scale_readout.configure(text=f"{percent}%")
        if self._scale_job is not None:
            self.after_cancel(self._scale_job)
        # Wait until the pointer pauses, then resize everything once.
        self._scale_job = self.after(80, self._apply_scale)

    def _apply_scale(self) -> None:
        self._scale_job = None
        if ui_scale.current_percent() == self._pending_scale:
            self._schedule_scale_save()
            return
        world = getattr(getattr(self, "home", None), "world", None)
        if world is not None:
            world.suspend()
        try:
            ui_scale.apply(self._pending_scale, save=False)
        finally:
            if world is not None:
                world.resume()
        self._schedule_scale_save()

    def _schedule_scale_save(self) -> None:
        if self._save_job is not None:
            self.after_cancel(self._save_job)
        self._save_job = self.after(400, self._save_scale)

    def _save_scale(self) -> None:
        self._save_job = None
        ui_scale.write_percent(ui_scale.current_percent())

    def _on_wheel(self, event):
        # Text and the hook table already scroll themselves. Stopping here keeps
        # CustomTkinter from scrolling the same notch again, one pixel at a time.
        if event.widget.winfo_class() in ("Text", "Treeview"):
            return "break"
        canvas = nearest_scroll_canvas(event.widget)
        if canvas is not None:
            scroll_canvas(canvas, event.delta)
            return "break"
        world = _nearest(event.widget, "_is_world_map")
        if world is not None:
            world.nudge_scroll(event.delta)
        return "break"

    def open_tool(self, tool_id: str) -> None:
        self.home.pack_forget()
        self.tool_view = self._build_tool(tool_id)
        self.tool_view.pack(fill="both", expand=True)

    def show_home(self) -> None:
        if self.tool_view is not None:
            self.tool_view.destroy()
            self.tool_view = None
        self.home.pack(fill="both", expand=True)

    def _build_tool(self, tool_id: str):
        if tool_id == "fishing":
            from terratools.fishing.view import FishingView

            return FishingView(self, self.show_home)
        if tool_id == "housing":
            from terratools.housing.view import HousingView

            return HousingView(self, self.show_home)
        if tool_id == "hooks":
            from terratools.hooks.view import HooksView

            return HooksView(self, self.show_home)
        if tool_id == "consumables":
            from terratools.consumables.view import ConsumablesView

            return ConsumablesView(self, self.show_home)
        raise KeyError(tool_id)

    def _on_close(self) -> None:
        if self.tool_view is not None:
            self.tool_view.shutdown()
        self.destroy()


class HomeView(ctk.CTkFrame):
    def __init__(self, master, on_open) -> None:
        super().__init__(master, fg_color=Theme.bg, corner_radius=0)
        self.on_open = on_open
        self.query = ""
        self.category = "All"
        self._cols = 0
        self.cards: list[ToolCard] = []

        toolbar = ctk.CTkFrame(self, fg_color=Theme.header, corner_radius=0, height=84)
        toolbar.pack(fill="x")
        toolbar.pack_propagate(False)

        titles = ctk.CTkFrame(toolbar, fg_color="transparent")
        titles.pack(side="left", padx=20, pady=14)
        ctk.CTkLabel(
            titles,
            text="TerraTools",
            font=ctk.CTkFont(size=20, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w")
        self.count_label = ctk.CTkLabel(
            titles,
            text="",
            font=ctk.CTkFont(size=12),
            text_color=Theme.muted,
        )
        self.count_label.pack(anchor="w")

        # Pack the right-hand side first, rightmost first, so the search can take
        # whatever width is left. A nested frame here collapsed to nothing.
        self._filter_buttons: dict[str, ctk.CTkButton] = {}
        names = ["All", *categories()]
        for name in reversed(names):
            button = ctk.CTkButton(
                toolbar,
                text=name,
                width=max(72, len(name) * 11),
                height=32,
                corner_radius=10,
                border_width=0,
                font=ctk.CTkFont(size=13),
                command=lambda chosen=name: self._on_filter(chosen),
            )
            button.pack(side="right", padx=(4, 4), pady=22)
            self._filter_buttons[name] = button
        self._style_filters()

        self.search = ctk.CTkEntry(
            toolbar,
            placeholder_text="Search tools",
            height=36,
            corner_radius=10,
            border_width=0,
            fg_color=Theme.card,
            border_color=Theme.stroke,
            text_color=Theme.text,
        )
        self.search.pack(side="left", fill="x", expand=True, padx=(8, 12), pady=22)
        self.search.bind("<KeyRelease>", self._on_search)

        self.world = WorldMap(self)
        self.world.pack(fill="both", expand=True)
        self.empty = ctk.CTkLabel(
            self.world,
            text="No tools match that search.",
            text_color=Theme.text,
            font=ctk.CTkFont(size=14),
            fg_color=Theme.card,
        )
        self._empty_id = None
        self._empty_shown = False

        self.bind("<Configure>", self._on_resize)
        self._rebuild()

    def _on_search(self, _event=None) -> None:
        self.query = self.search.get()
        self._rebuild()

    def _on_filter(self, value: str) -> None:
        self.category = value
        self._style_filters()
        self._rebuild()

    def _style_filters(self) -> None:
        for name, button in self._filter_buttons.items():
            if name == self.category:
                button.configure(
                    fg_color=Theme.accent,
                    hover_color=Theme.accent_hover,
                    text_color=Theme.on_accent,
                )
            else:
                button.configure(
                    fg_color=Theme.card,
                    hover_color=Theme.card_hover,
                    text_color=Theme.text,
                )

    def _on_resize(self, event) -> None:
        if event.widget is not self:
            return
        cols = max(1, (event.width - 160) // 260)
        if cols != self._cols:
            self._cols = cols
            self._layout()

    def _rebuild(self) -> None:
        for card in self.cards:
            card.destroy()
        self.cards.clear()
        tools = filter_tools(self.query, self.category)
        for tool in tools:
            card = ToolCard(self.world, tool, lambda tool_id=tool.id: self.on_open(tool_id))
            self.cards.append(card)
        shown = len(tools)
        total = len(TOOLS)
        if self.query.strip() or self.category != "All":
            self.count_label.configure(text=f"{shown} of {total} {'tool' if total == 1 else 'tools'}")
        else:
            self.count_label.configure(text=f"{total} {'tool' if total == 1 else 'tools'}")
        if shown == 0:
            if self._empty_id is None:
                self._empty_id = self.world.create_window(48, 72, window=self.empty, anchor="nw", tags="empty")
            self._empty_shown = True
        elif self._empty_shown and self._empty_id is not None:
            self.world.delete(self._empty_id)
            self._empty_id = None
            self._empty_shown = False
        self.world.set_cards(self.cards)

    def _layout(self) -> None:
        self.world.set_cards(self.cards)


class ToolCard(ctk.CTkFrame):
    def __init__(self, master, tool, command) -> None:
        super().__init__(
            master,
            fg_color=Theme.card,
            width=236,
            height=198,
            border_width=0,
            corner_radius=16,
        )
        self.pack_propagate(False)
        self.command = command

        ctk.CTkLabel(
            self,
            text=tool.badge,
            font=ctk.CTkFont(family="Segoe UI Emoji", size=30),
            text_color=Theme.text,
        ).pack(anchor="w", padx=16, pady=(16, 0))
        ctk.CTkLabel(
            self,
            text=tool.name,
            font=ctk.CTkFont(size=16, weight="bold"),
            text_color=Theme.text,
        ).pack(anchor="w", padx=16, pady=(6, 0))
        ctk.CTkLabel(
            self,
            text=tool.summary,
            font=ctk.CTkFont(size=12),
            text_color=Theme.muted,
            wraplength=200,
            justify="left",
        ).pack(anchor="w", padx=16, pady=(4, 0))
        ctk.CTkLabel(
            self,
            text=tool.category,
            font=ctk.CTkFont(size=11, weight="bold"),
            text_color=Theme.accent,
        ).pack(anchor="w", padx=16, pady=(8, 0))

        self._bind_click(self)
        self.bind("<Enter>", self._enter)
        self.bind("<Leave>", self._leave)

    def _bind_click(self, widget) -> None:
        widget.bind("<Button-1>", self._fire)
        for child in widget.winfo_children():
            self._bind_click(child)

    def _fire(self, _event=None) -> None:
        self.command()

    def _enter(self, _event=None) -> None:
        self.configure(fg_color=Theme.card_hover)

    def _leave(self, _event=None) -> None:
        self.configure(fg_color=Theme.card)


class WorldMap(tk.Canvas):
    """Flat page behind the tool cards."""

    def __init__(self, master) -> None:
        super().__init__(master, bg=Theme.bg, highlightthickness=0, bd=0)
        self._windows: list[int] = []
        self._cards: list[ToolCard] = []
        self._paint_job = None
        self._painting = False
        self._suspended = False
        self._region: tuple | None = None
        self._backdrop: str | None = Theme.bg
        self._is_world_map = True
        self.bind("<Configure>", self._on_configure)
        ui_scale.add_listener(self._schedule)

    def suspend(self) -> None:
        self._suspended = True
        if self._paint_job is not None:
            self.after_cancel(self._paint_job)
            self._paint_job = None

    def resume(self) -> None:
        self._suspended = False
        self._schedule()

    def set_cards(self, cards: list[ToolCard]) -> None:
        for window_id in self._windows:
            self.delete(window_id)
        self._windows = []
        self._cards = cards
        for card in cards:
            self._windows.append(self.create_window(0, 0, window=card, anchor="nw", tags="card"))
        self._paint()

    def _on_configure(self, event) -> None:
        if event.widget is not self:
            return
        self._schedule()

    def _schedule(self, _percent: int | None = None) -> None:
        if self._suspended or self._paint_job is not None:
            return
        self._paint_job = self.after_idle(self._paint)

    def nudge_scroll(self, delta: int) -> None:
        region = self.cget("scrollregion")
        if not region:
            return
        _left, top, _right, bottom = (int(float(value)) for value in region.split())
        from terratools.scroll import scroll_top

        view = scroll_top(self.yview()[0], bottom - top, self.winfo_height(), delta)
        if view is None:
            return
        self.yview_moveto(view)

    def _paint(self) -> None:
        self._paint_job = None
        if self._suspended or self._painting or not self.winfo_exists():
            return
        self._painting = True
        try:
            self._place_cards()
            self._place_ground()
            self.tag_raise("card")
            self.tag_raise("empty")
        finally:
            self._painting = False

    def _place_cards(self) -> None:
        width = max(self.winfo_width(), 2)
        height = max(self.winfo_height(), 2)
        factor = ui_scale.current_factor()
        pitch_x = round(260 * factor)
        pitch_y = round(220 * factor)
        origin_x = round(40 * factor)
        origin_y = round(28 * factor)
        cols = max(1, (width - origin_x * 2) // max(pitch_x, 1))
        card_bottom = origin_y
        for index, window_id in enumerate(self._windows):
            row, column = divmod(index, cols)
            y = origin_y + row * pitch_y
            self.coords(window_id, origin_x + column * pitch_x, y)
            card_bottom = y + pitch_y
        region = (0, 0, width, max(height, card_bottom))
        if region != self._region:
            self.configure(scrollregion=region)
            self._region = region

    def _place_ground(self) -> None:
        if Theme.bg != self._backdrop:
            self.configure(bg=Theme.bg)
            self._backdrop = Theme.bg

    def redraw(self) -> None:
        self._backdrop = None
        self._schedule()


def _nearest(widget, name: str):
    while widget is not None:
        if widget.__dict__.get(name):
            return widget
        widget = getattr(widget, "master", None)
    return None


def _find_split(widget):
    if widget is None:
        return None
    found = getattr(widget, "split_panes", None)
    if found is not None:
        return found
    for child in widget.winfo_children():
        found = _find_split(child)
        if found is not None:
            return found
    return None


def _mapped_color(value, mapping: dict[str, str]):
    if isinstance(value, str):
        return mapping[value] if value in mapping else None
    if isinstance(value, (tuple, list)) and value and all(isinstance(item, str) for item in value):
        changed = tuple(mapping.get(item, item) for item in value)
        if changed != tuple(value):
            return changed
    return None


def _recolor(widget, mapping: dict[str, str]) -> None:
    options = (
        "fg_color",
        "bg",
        "text_color",
        "fg",
        "border_color",
        "button_color",
        "button_hover_color",
        "dropdown_fg_color",
        "dropdown_hover_color",
        "placeholder_text_color",
        "hover_color",
        "highlightbackground",
        "highlightcolor",
    )
    for option in options:
        try:
            value = widget.cget(option)
        except Exception:
            continue
        mapped = _mapped_color(value, mapping)
        if mapped is not None:
            try:
                widget.configure(**{option: mapped})
            except Exception:
                pass
    if isinstance(widget, SteadyScale):
        widget.redraw()
    for child in widget.winfo_children():
        _recolor(child, mapping)


def run() -> None:
    ToolboxApp().mainloop()
