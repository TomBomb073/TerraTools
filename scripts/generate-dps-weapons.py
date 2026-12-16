"""Build the DPS weapon list from the Terraria wiki item database.

The database is Module:Iteminfo/luadata (Desktop source stats). Download it to
the path in SOURCE before running. The private key is not involved; this only
reads public item stats.
"""

import json
import re
from pathlib import Path

SOURCE = Path(r"C:\Users\theth\AppData\Local\Temp\terraria-iteminfo.lua")
OUT = Path(__file__).resolve().parents[1] / "src" / "tools" / "dps" / "weapons.json"

ARROW = 40
BULLET = 97


def parse_value(raw: str):
    raw = raw.strip().rstrip(",")
    if raw == "true":
        return True
    if raw == "false":
        return False
    if raw.startswith('"'):
        return json.loads(raw)
    return float(raw) if "." in raw else int(raw)


def parse_items(text: str):
    items = []
    for match in re.finditer(r'\["(\d+)"\] = \{', text):
        start = match.end()
        end = text.find("\n},", start)
        body = text[start:end]
        item = {"id": int(match.group(1))}
        for line in body.splitlines():
            field = re.match(r'\["([^"]+)"\] = (.+)', line.strip())
            if not field:
                continue
            item[field.group(1)] = parse_value(field.group(2))
        items.append(item)
    return items


def slug(name: str) -> str:
    text = name.lower().replace("'", "").replace("’", "")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "weapon"


def weapon(item: dict) -> dict | None:
    damage = item.get("damage") or 0
    if damage <= 0:
        return None
    if item.get("accessory") or item.get("ammo") or item.get("fishingPole") or item.get("bait"):
        return None
    if item.get("mountType") or "createTile" in item:
        return None
    name = item.get("name") or ""
    if not name or "inactive" in name.lower():
        return None
    summon = bool(item.get("summon"))
    magic = bool(item.get("magic"))
    ranged = bool(item.get("ranged"))
    melee = bool(item.get("melee"))
    if summon:
        damage_class = "summon"
    elif magic:
        damage_class = "magic"
    elif ranged:
        damage_class = "ranged"
    elif melee:
        damage_class = "melee"
    else:
        return None

    internal = str(item.get("internalName") or "")
    sentry = bool(item.get("sentry"))
    whip = summon and internal.endswith("Whip")
    if whip:
        role, timing = "whip", "whip"
    elif sentry:
        role, timing = "sentry", "minion"
    elif summon:
        role, timing = "minion", "minion"
    elif melee:
        role, timing = "weapon", "melee"
    else:
        role, timing = "weapon", "projectile"

    use_ammo = int(item.get("useAmmo") or 0)
    if use_ammo == ARROW:
        ammo = "arrow"
    elif use_ammo == BULLET:
        ammo = "bullet"
    else:
        ammo = "none"

    crit_bonus = int(item.get("crit") or 0)
    crit = 0 if summon else 4 + crit_bonus
    notes = ["Base stats from Terraria 1.4.6.2. Counted as one hit per use."]
    if item.get("channel"):
        notes.append("Holding the button keeps firing. The use time is the gap between those shots.")
    if use_ammo and ammo == "none":
        notes.append("This weapon uses ammunition the calculator does not add yet, so ammo damage is not included.")
    if role in ("minion", "sentry"):
        notes.append("The staff use time is how fast it summons. Hits are estimated at one per second.")
    if whip:
        notes.append("Tag damage for this whip is not filled in yet.")

    return {
        "id": slug(name),
        "name": name,
        "damageClass": damage_class,
        "role": role,
        "damage": damage,
        "useTime": int(item.get("useTime") or item.get("useAnimation") or 1),
        "useAnimation": int(item.get("useAnimation") or item.get("useTime") or 1),
        "knockback": item.get("knockBack") or 0,
        "crit": crit,
        "mana": int(item.get("mana") or 0),
        "autoReuse": bool(item.get("autoReuse")),
        "reuseDelay": int(item.get("reuseDelay") or 0),
        "ammo": ammo,
        "timing": timing,
        "armorPenetration": int(item.get("armorPenetration") or 0),
        "note": " ".join(notes),
    }


def main() -> None:
    items = parse_items(SOURCE.read_text(encoding="utf-8"))
    weapons = []
    seen = {}
    for item in items:
        built = weapon(item)
        if not built:
            continue
        base = built["id"]
        if base in seen:
            built["id"] = f"{base}-{item['id']}"
        seen[built["id"]] = True
        weapons.append(built)
    weapons.sort(key=lambda entry: entry["name"].lower())
    OUT.write_text(json.dumps(weapons, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {len(weapons)} weapons to {OUT}")


if __name__ == "__main__":
    main()
