"""Saved characters and which permanent boosts each one has used."""

import json
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from terratools.consumables.data import BOOST_BY_ID
from terratools.consumables.progress import used_count
from terratools.paths import readable_file, stored_file


@dataclass
class Character:
    id: str
    name: str
    used: dict[str, int] = field(default_factory=dict)


@dataclass
class Roster:
    characters: list[Character] = field(default_factory=list)
    selected: str | None = None


def roster_path() -> Path:
    return stored_file("consumables.json")


def read_roster(path: Path | None = None) -> Roster:
    path = path or readable_file("consumables.json")
    if not path.exists():
        return Roster()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return Roster()
    if not isinstance(raw, dict):
        return Roster()
    characters = []
    for entry in raw.get("characters") or []:
        character = _character(entry)
        if character is not None:
            characters.append(character)
    selected = raw.get("selected")
    if not any(character.id == selected for character in characters):
        selected = characters[0].id if characters else None
    return Roster(characters, selected)


def write_roster(roster: Roster, path: Path | None = None) -> None:
    path = path or roster_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "selected": roster.selected,
        "characters": [
            {"id": character.id, "name": character.name, "used": character.used}
            for character in roster.characters
        ],
    }
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def new_character(name: str) -> Character:
    return Character(id=uuid.uuid4().hex[:8], name=name.strip(), used={})


def _character(entry) -> Character | None:
    if not isinstance(entry, dict):
        return None
    name = entry.get("name")
    identity = entry.get("id")
    if not isinstance(name, str) or not name.strip() or not isinstance(identity, str) or not identity:
        return None
    used_raw = entry.get("used") if isinstance(entry.get("used"), dict) else {}
    used = {}
    for item_id, count in used_raw.items():
        if item_id not in BOOST_BY_ID:
            continue
        amount = used_count({item_id: count}, item_id)
        maximum = BOOST_BY_ID[item_id].maximum
        if amount > 0:
            used[item_id] = min(amount, maximum)
    return Character(id=identity, name=name.strip(), used=used)
