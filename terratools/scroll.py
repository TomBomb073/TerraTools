"""One wheel step, one canvas move. CustomTkinter otherwise scrolls a pixel at a time."""


def scroll_top(first: float, content: int, visible: int, delta: int, notch: int = 72) -> float | None:
    """Next yview fraction for one wheel event. None when there is nothing to move."""
    if content <= visible or delta == 0:
        return None
    pixels = (delta / 120) * notch
    top = first * content - pixels
    limit = content - visible
    if top < 0:
        top = 0
    elif top > limit:
        top = limit
    return top / content


def scroll_canvas(canvas, delta: int) -> None:
    visible = canvas.winfo_height()
    if visible <= 1:
        return
    region = canvas.cget("scrollregion")
    if region:
        _left, top, _right, bottom = (float(value) for value in region.split())
        content = int(bottom - top)
    else:
        bbox = canvas.bbox("all")
        if not bbox:
            return
        content = bbox[3] - bbox[1]
    view = scroll_top(canvas.yview()[0], content, visible, delta)
    if view is not None:
        canvas.yview_moveto(view)


def nearest_scroll_canvas(widget):
    while widget is not None:
        canvas = getattr(widget, "_parent_canvas", None)
        if canvas is not None and canvas.winfo_exists():
            return canvas
        widget = getattr(widget, "master", None)
    return None
