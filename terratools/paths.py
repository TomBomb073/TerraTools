"""Where TerraTools keeps saved settings. Older saves under TerrraToolbox still load."""

import os
from pathlib import Path

_APP = "TerraTools"
_LEGACY = "TerrraToolbox"


def app_dir() -> Path:
    base = Path(os.environ.get("APPDATA") or Path.home())
    folder = base / _APP
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def stored_file(name: str) -> Path:
    return app_dir() / name


def readable_file(name: str) -> Path:
    current = stored_file(name)
    if current.exists():
        return current
    legacy = current.parent.parent / _LEGACY / name
    if legacy.exists():
        return legacy
    return current
