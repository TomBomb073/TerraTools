"""Flat color themes. Dusk is the default; Light and Dark stay available."""

import json

from terratools.paths import readable_file, stored_file

# The dusk palette, used as the flat surfaces of the app.
NAVY = "#1B1931"
PLUM = "#44174E"
WINE = "#662249"
ROSE = "#A34054"
AMBER = "#ED9E58"
BLUSH = "#E9BCB9"

MODES = ("dusk", "light", "dark")
LABELS = {"dusk": "Dusk", "light": "Light", "dark": "Dark"}

# A few roles share a look (toolbar and side panel are both plum) but each role
# keeps its own hex so a theme switch can tell them apart. The shift is one
# channel, which reads as the same flat color.
_DUSK = {
    "bg": NAVY,
    "video": "#1B1932",
    "water": "#1B1930",
    "water_deep": "#1B1831",
    "on_accent": "#1A1931",
    "stone": "#43174E",
    "panel": "#45174E",
    "header": PLUM,
    "dirt": "#44174D",
    "card": WINE,
    "grass": "#652249",
    "danger_hover": "#672249",
    "card_hover": ROSE,
    "stroke": "#A34055",
    "danger": "#A34154",
    "text": BLUSH,
    "ink": BLUSH,
    "sand": "#E9BCBA",
    "teal": "#E8BCB9",
    "accent": AMBER,
    "muted": "#EC9E58",
    "ok": "#ED9F58",
    "accent_hover": "#E89A54",
}

_LIGHT = {
    "water": "#49a6e0",
    "water_deep": "#2f8cc8",
    "grass": "#6fbf45",
    "dirt": "#c48945",
    "sand": "#f6e7b8",
    "stone": "#d5cfc2",
    "ink": "#2c261c",
    "on_accent": "#1a1408",
    "bg": "#f6f0e4",
    "panel": "#e7f0d4",
    "header": "#6fbf45",
    "card": "#fffaf0",
    "card_hover": "#f4e6c4",
    "stroke": "#8a5a32",
    "text": "#2c261c",
    "muted": "#6e5a42",
    "accent": "#e2a23b",
    "accent_hover": "#c98c2a",
    "teal": "#2f9e8f",
    "danger": "#d15a52",
    "danger_hover": "#b5443d",
    "ok": "#3e9a4a",
    "video": "#16324a",
}

_DARK = {
    "water": "#1a4f78",
    "water_deep": "#123a5c",
    "grass": "#3e7a2c",
    "dirt": "#6a4324",
    "sand": "#8d7044",
    "stone": "#3a3834",
    "ink": "#f3eee4",
    "on_accent": "#1a1408",
    "bg": "#1b1916",
    "panel": "#2a2824",
    "header": "#3e7a2c",
    "card": "#322f2a",
    "card_hover": "#3e3a34",
    "stroke": "#8a6244",
    "text": "#f3eee4",
    "muted": "#b5a48c",
    "accent": "#e2a23b",
    "accent_hover": "#c98c2a",
    "teal": "#3eb8a6",
    "danger": "#e06a62",
    "danger_hover": "#c4544c",
    "ok": "#6fbf78",
    "video": "#0c1824",
}

_PALETTES = {"dusk": _DUSK, "light": _LIGHT, "dark": _DARK}
_listeners: list = []


def normalize(mode: str | None) -> str:
    return mode if mode in MODES else "dusk"


def appearance(mode: str) -> str:
    """CustomTkinter only has light and dark. Dusk uses the dark widget chrome."""
    return "light" if normalize(mode) == "light" else "dark"


class Theme:
    mode = "dusk"
    water = _DUSK["water"]
    water_deep = _DUSK["water_deep"]
    grass = _DUSK["grass"]
    dirt = _DUSK["dirt"]
    sand = _DUSK["sand"]
    stone = _DUSK["stone"]
    ink = _DUSK["ink"]
    on_accent = _DUSK["on_accent"]
    bg = _DUSK["bg"]
    panel = _DUSK["panel"]
    header = _DUSK["header"]
    card = _DUSK["card"]
    card_hover = _DUSK["card_hover"]
    stroke = _DUSK["stroke"]
    text = _DUSK["text"]
    muted = _DUSK["muted"]
    accent = _DUSK["accent"]
    accent_hover = _DUSK["accent_hover"]
    teal = _DUSK["teal"]
    danger = _DUSK["danger"]
    danger_hover = _DUSK["danger_hover"]
    ok = _DUSK["ok"]
    video = _DUSK["video"]

    @classmethod
    def add_listener(cls, callback) -> None:
        if callback not in _listeners:
            _listeners.append(callback)

    @classmethod
    def remove_listener(cls, callback) -> None:
        try:
            _listeners.remove(callback)
        except ValueError:
            pass

    @classmethod
    def use(cls, mode: str) -> dict[str, str]:
        chosen = normalize(mode)
        palette = _PALETTES[chosen]
        mapping = {}
        for name, value in palette.items():
            current = getattr(cls, name)
            if current != value:
                mapping[current] = value
            setattr(cls, name, value)
        cls.mode = chosen
        for callback in list(_listeners):
            callback(cls.mode)
        return mapping


def read_mode() -> str:
    path = readable_file("ui-mode.json")
    if not path.exists():
        return "dusk"
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, TypeError):
        return "dusk"
    mode = raw.get("mode") if isinstance(raw, dict) else raw
    return normalize(mode if isinstance(mode, str) else None)


def write_mode(mode: str) -> None:
    stored_file("ui-mode.json").write_text(
        json.dumps({"mode": normalize(mode)}, indent=2),
        encoding="utf-8",
    )
