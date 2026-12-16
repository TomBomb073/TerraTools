"""Saved housing layouts, stored beside the user's other app data."""

import json
from pathlib import Path

from terratools.paths import readable_file, stored_file


def presets_path() -> Path:
    return stored_file("housing-presets.json")


def read_presets(path: Path | None = None) -> dict[str, dict[str, str]]:
    path = path or readable_file("housing-presets.json")
    if not path.exists():
        return {}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(raw, dict):
        return {}
    presets: dict[str, dict[str, str]] = {}
    for name, houses in raw.items():
        if not isinstance(name, str) or not isinstance(houses, dict):
            continue
        presets[name] = {
            str(npc_id): str(biome)
            for npc_id, biome in houses.items()
            if biome
        }
    return presets


def write_preset(name: str, housed: dict[str, str | None], path: Path | None = None) -> dict[str, dict[str, str]]:
    path = path or presets_path()
    presets = read_presets(path)
    presets[name] = {npc_id: biome for npc_id, biome in housed.items() if biome}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(presets, indent=2), encoding="utf-8")
    return presets
