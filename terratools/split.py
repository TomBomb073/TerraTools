"""A drag handle between two side-by-side panes."""

import tkinter as tk

from terratools.theme import Theme


class PaneSplit:
    """Left and right panes, plus a sash. The View tab can hide either or both."""

    def __init__(self, parent, left, right, sash, right_width: int) -> None:
        self.parent = parent
        self.left = left
        self.right = right
        self.sash = sash
        self.right_width = right_width
        self.which = "both"

    def show(self, which: str) -> None:
        if self.which == "both":
            self.right_width = int(self.parent.grid_columnconfigure(2)["minsize"])
        self.which = which
        self.left.grid_remove()
        self.sash.grid_remove()
        self.right.grid_remove()
        self.parent.grid_columnconfigure(0, weight=1, minsize=0)
        self.parent.grid_columnconfigure(1, minsize=0)
        self.parent.grid_columnconfigure(2, weight=0, minsize=0)
        if which in ("both", "left"):
            self.left.grid()
        if which == "both":
            self.parent.grid_columnconfigure(1, minsize=14)
            self.sash.grid()
        if which in ("both", "right"):
            self.right.grid()
        if which == "both":
            self.parent.grid_columnconfigure(2, weight=0, minsize=self.right_width)
        elif which == "right":
            self.parent.grid_columnconfigure(0, weight=0)
            self.parent.grid_columnconfigure(2, weight=1, minsize=self.right_width)


def mount_split(parent, left, right, right_width: int, min_left: int = 280, min_right: int = 280) -> PaneSplit:
    parent.grid_columnconfigure(0, weight=1)
    parent.grid_columnconfigure(1, weight=0, minsize=14)
    parent.grid_columnconfigure(2, weight=0, minsize=right_width)
    parent.grid_rowconfigure(0, weight=1)
    left.grid(row=0, column=0, sticky="nsew")
    sash = tk.Frame(parent, bg=Theme.bg, width=14, cursor="sb_h_double_arrow")
    sash.grid(row=0, column=1, sticky="ns")
    grip = tk.Frame(sash, bg=Theme.stroke, width=4, cursor="sb_h_double_arrow")
    grip.place(relx=0.5, rely=0.5, relheight=0.55, anchor="center")
    right.grid(row=0, column=2, sticky="nsew")
    split = PaneSplit(parent, left, right, sash, right_width)
    parent.split_panes = split

    start = {"x": 0, "width": right_width}

    def press(event) -> None:
        start["x"] = event.x_root
        start["width"] = int(parent.grid_columnconfigure(2)["minsize"])

    def drag(event) -> None:
        width = start["width"] + (start["x"] - event.x_root)
        room = parent.winfo_width() - min_left - 14
        if room < min_right:
            room = min_right
        width = min(room, max(min_right, width))
        parent.grid_columnconfigure(2, minsize=width)

    for widget in (sash, grip):
        widget.bind("<ButtonPress-1>", press)
        widget.bind("<B1-Motion>", drag)
    return split
