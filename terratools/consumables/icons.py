"""Permanent booster sprites taken from the installed copy of Terraria."""

from pathlib import Path

from PIL import Image, ImageTk

_ICONS = Path(__file__).with_name("icons")
_cache: dict[tuple[str, int], ImageTk.PhotoImage] = {}


def load(item_id: str) -> Image.Image:
    with Image.open(_ICONS / f"{item_id}.png") as image:
        return image.convert("RGBA")


def sprite(item_id: str, size: int) -> ImageTk.PhotoImage:
    key = (item_id, size)
    photo = _cache.get(key)
    if photo is not None:
        return photo
    image = load(item_id)
    image.thumbnail((size, size), Image.Resampling.NEAREST)
    photo = ImageTk.PhotoImage(image)
    _cache[key] = photo
    return photo
