"""Which hooks the player has marked as collected."""

import json
from pathlib import Path

from terratools.paths import readable_file, stored_file


def collected_path() -> Path:
    return stored_file("hooks-collected.json")


def read_collected(path: Path | None = None) -> set[str]:
    path = path or readable_file("hooks-collected.json")
    if not path.exists():
        return set()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return set()
    if not isinstance(raw, list):
        return set()
    return {str(item) for item in raw}


def write_collected(hook_ids: set[str], path: Path | None = None) -> None:
    path = path or collected_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(sorted(hook_ids), indent=2), encoding="utf-8")
