"""Build the DPS armour and accessory catalog from the Terraria wiki.

Item names and slots come from Module:Iteminfo/luadata (desktop). Sprites are the
individual inventory images on terraria.wiki.gg (File:<item name>.png). Class
tags are picker labels from Guide:Armor stat table. This script does not write
damage bonuses; loadout.ts only applies effects the calculator already models.

Vanity-flagged items (costumes, music boxes, and similar) are left out.
"""

from __future__ import annotations

import json
import re
import struct
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "tools" / "dps" / "gear.json"
ICON_DIR = ROOT / "public" / "assets" / "dps"
API = "https://terraria.wiki.gg/api.php"
UA = "TerraToolsDataBot/1.0 (local DPS catalog; public wiki item sprites)"
MAX_SPRITE = 128

REQUIRED_IDS = {
    "Shroomite Helmet": "shroomite-helmet",
    "Vortex Helmet": "vortex-helmet",
    "Vortex Breastplate": "vortex-breastplate",
    "Vortex Leggings": "vortex-leggings",
    "Obsidian Outlaw Hat": "obsidian-outlaw-hat",
    "Obsidian Longcoat": "obsidian-longcoat",
    "Obsidian Pants": "obsidian-pants",
    "Magic Quiver": "magic-quiver",
    "Molten Quiver": "molten-quiver",
    "Warrior Emblem": "warrior-emblem",
    "Ranger Emblem": "ranger-emblem",
    "Sorcerer Emblem": "sorcerer-emblem",
    "Summoner Emblem": "summoner-emblem",
    "Avenger Emblem": "avenger-emblem",
    "Destroyer Emblem": "destroyer-emblem",
}

CLASS_COMMENT = {
    "melee dmg": "melee",
    "melee crit": "melee",
    "melee total": "melee",
    "melee speed": "melee",
    "ranged dmg": "ranged",
    "ranged crit": "ranged",
    "ranged total": "ranged",
    "magic dmg": "magic",
    "magic crit": "magic",
    "magic total": "magic",
    "max mana": "magic",
    "mana conservation": "magic",
    "summon dmg": "summon",
    "minion cap": "summon",
}
CLASS_ORDER = ["melee", "ranged", "magic", "summon"]
CELL_VALUE = re.compile(r"([+-]?\d+(?:\.\d+)?)\s*%?\s*<!--\s*([a-z][a-z ]*?)\s*-->", re.I)
ITEM_TEMPLATE = re.compile(r"\{\{item\|mode=text\|wrap=y\|([^|}]+)")


def fetch(url: str, timeout: int = 60, retries: int = 4) -> bytes:
    last: Exception | None = None
    for attempt in range(retries):
        try:
            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": UA,
                    "Accept": "application/json,image/png,image/gif,image/*;q=0.8",
                    "Referer": "https://terraria.wiki.gg/",
                },
            )
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            last = error
            time.sleep(0.5 * (attempt + 1))
    raise RuntimeError(f"failed to fetch {url}: {last}")


def api(params: dict) -> dict:
    url = API + "?" + urllib.parse.urlencode(params)
    return json.loads(fetch(url).decode("utf-8"))


def parse_value(raw: str):
    raw = raw.strip().rstrip(",")
    if raw == "true":
        return True
    if raw == "false":
        return False
    if raw.startswith('"'):
        return json.loads(raw)
    if re.fullmatch(r"-?\d+", raw):
        return int(raw)
    if re.fullmatch(r"-?\d+\.\d+", raw):
        return float(raw)
    return raw


def parse_items(text: str) -> tuple[str, str, list[dict]]:
    version = re.search(r"\['_terrariaversion'\] = '([^']+)'", text)
    generated = re.search(r"\['_generated'\] = '([^']+)'", text)
    items = []
    for match in re.finditer(r'\["(\d+)"\] = \{', text):
        start = match.end()
        end = text.find("\n},", start)
        if end < 0:
            continue
        item = {"itemId": int(match.group(1))}
        for line in text[start:end].splitlines():
            field = re.match(r'\["([^"]+)"\] = (.+)', line.strip())
            if field:
                item[field.group(1)] = parse_value(field.group(2))
        items.append(item)
    return (
        version.group(1) if version else "",
        generated.group(1) if generated else "",
        items,
    )


def slot_of(item: dict) -> str | None:
    if item.get("headSlot", -1) >= 0:
        return "head"
    if item.get("bodySlot", -1) >= 0:
        return "body"
    if item.get("legSlot", -1) >= 0:
        return "legs"
    if item.get("accessory") is True:
        return "accessory"
    return None


def slug(name: str) -> str:
    text = name.lower().replace("'", "").replace("’", "")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "item"


def class_tags(wikitext: str) -> dict[str, list[str]]:
    found: dict[str, set[str]] = {}
    for row in re.split(r"\n\|-", wikitext):
        names = [name.strip() for name in ITEM_TEMPLATE.findall(row)]
        if not names:
            continue
        tags: set[str] = set()
        for number, comment in CELL_VALUE.findall(row):
            kind = CLASS_COMMENT.get(comment.strip().lower())
            if kind and float(number) != 0:
                tags.add(kind)
        if not tags:
            continue
        for name in names:
            found.setdefault(name, set()).update(tags)
    return {name: [kind for kind in CLASS_ORDER if kind in tags] for name, tags in found.items()}


def sprite_dimensions(data: bytes) -> tuple[int, int]:
    if data.startswith(b"\x89PNG") and len(data) >= 24:
        return struct.unpack(">II", data[16:24])
    if data.startswith(b"GIF8") and len(data) >= 10:
        return struct.unpack("<HH", data[6:10])
    return 0, 0


def lookup_files(names: list[str], extension: str) -> dict[str, dict]:
    found: dict[str, dict] = {}
    for offset in range(0, len(names), 40):
        batch = names[offset : offset + 40]
        titles = [f"File:{name}.{extension}" for name in batch]
        payload = api(
            {
                "action": "query",
                "titles": "|".join(titles),
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "format": "json",
            }
        )
        query = payload.get("query", {})
        normalized = {row["from"]: row["to"] for row in query.get("normalized", [])}
        pages = {page.get("title", ""): page for page in query.get("pages", {}).values()}
        for name, title in zip(batch, titles):
            page = pages.get(title) or pages.get(normalized.get(title, ""))
            if not page or "missing" in page:
                continue
            info = (page.get("imageinfo") or [{}])[0]
            url = info.get("url")
            if not url:
                continue
            found[name] = {
                "url": url,
                "mime": info.get("mime") or "",
                "width": int(info.get("width") or 0),
                "height": int(info.get("height") or 0),
            }
        time.sleep(0.15)
    return found


def extension_for(info: dict) -> str:
    mime = info.get("mime") or ""
    url = info.get("url") or ""
    if "gif" in mime or url.lower().split("?", 1)[0].endswith(".gif"):
        return ".gif"
    if "webp" in mime:
        return ".webp"
    return ".png"


def save_sprite(entry: dict) -> None:
    info = entry.get("file")
    if not info:
        entry["icon"] = ""
        entry["iconProblem"] = "no wiki file"
        return
    width = info.get("width") or 0
    height = info.get("height") or 0
    if width > MAX_SPRITE or height > MAX_SPRITE:
        entry["icon"] = ""
        entry["iconProblem"] = f"sprite is {width}x{height}, larger than an inventory icon"
        return
    ext = extension_for(info)
    dest = ICON_DIR / f"{entry['id']}{ext}"
    if dest.exists() and dest.stat().st_size > 32:
        data = dest.read_bytes()
    else:
        data = fetch(info["url"], timeout=40)
    if not (data.startswith(b"\x89PNG") or data.startswith(b"GIF8") or data[:4] == b"RIFF"):
        entry["icon"] = ""
        entry["iconProblem"] = "download was not an image"
        return
    measured_w, measured_h = sprite_dimensions(data)
    if measured_w > MAX_SPRITE or measured_h > MAX_SPRITE:
        entry["icon"] = ""
        entry["iconProblem"] = f"sprite is {measured_w}x{measured_h}, larger than an inventory icon"
        return
    dest.write_bytes(data)
    entry["icon"] = dest.name
    entry.pop("iconProblem", None)


def main() -> None:
    print("Fetching item database...")
    lua_payload = api({"action": "parse", "page": "Module:Iteminfo/luadata", "prop": "wikitext", "format": "json"})
    lua = lua_payload["parse"]["wikitext"]["*"]
    version, generated, items = parse_items(lua)
    if version != "1.4.6.2":
        raise SystemExit(f"Unexpected Terraria version in item data: {version!r}")

    print("Fetching armor class tags...")
    stat_payload = api({"action": "parse", "page": "Guide:Armor stat table", "prop": "wikitext", "format": "json"})
    tags_by_name = class_tags(stat_payload["parse"]["wikitext"]["*"])

    selected = []
    seen: dict[str, str] = {}
    for item in items:
        name = item.get("name") or ""
        if not name or "inactive" in name.lower():
            continue
        if item.get("vanity") is True:
            continue
        slot = slot_of(item)
        if slot is None:
            continue
        item_id = slug(name)
        if item_id in seen:
            item_id = f"{item_id}-{item['itemId']}"
        seen[item_id] = name
        selected.append(
            {
                "id": item_id,
                "name": name,
                "slot": slot,
                "tags": tags_by_name.get(name, []),
                "itemId": item["itemId"],
            }
        )

    by_name = {entry["name"]: entry["id"] for entry in selected}
    missing_required = [name for name, item_id in REQUIRED_IDS.items() if by_name.get(name) != item_id]
    if missing_required:
        raise SystemExit(f"Modeled items missing or renamed: {missing_required}")

    print(f"Resolving {len(selected)} wiki sprites...")
    names = [entry["name"] for entry in selected]
    files = lookup_files(names, "png")
    missing_names = [name for name in names if name not in files]
    if missing_names:
        print(f"PNG miss {len(missing_names)}; trying gif...")
        files.update(lookup_files(missing_names, "gif"))
    for entry in selected:
        entry["file"] = files.get(entry["name"])

    ICON_DIR.mkdir(parents=True, exist_ok=True)
    print("Downloading sprites...")
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = [pool.submit(save_sprite, entry) for entry in selected]
        done = 0
        for future in as_completed(futures):
            future.result()
            done += 1
            if done % 100 == 0:
                print(f"  {done}/{len(selected)}")

    catalog_items = []
    missing_icons = []
    for entry in selected:
        catalog_items.append(
            {
                "id": entry["id"],
                "name": entry["name"],
                "slot": entry["slot"],
                "tags": entry["tags"],
                "icon": entry.get("icon") or "",
            }
        )
        if not entry.get("icon"):
            missing_icons.append({"id": entry["id"], "name": entry["name"], "reason": entry.get("iconProblem", "missing")})

    counts = {slot: sum(1 for entry in catalog_items if entry["slot"] == slot) for slot in ("head", "body", "legs", "accessory")}
    document = {
        "gameVersion": version,
        "itemDataGenerated": generated,
        "itemSource": "https://terraria.wiki.gg/wiki/Module:Iteminfo/luadata",
        "classTagSource": "https://terraria.wiki.gg/wiki/Guide:Armor_stat_table",
        "iconSource": "https://terraria.wiki.gg individual File:<item>.png inventory sprites",
        "note": (
            "Desktop Terraria armour and accessories. Vanity-flagged items are excluded. "
            "Class tags only group the picker; they are not DPS bonuses. "
            "Damage math is applied in loadout.ts and only for effects the calculator models."
        ),
        "counts": counts,
        "missingIcons": missing_icons,
        "items": catalog_items,
    }
    OUT.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tagged = sum(1 for entry in catalog_items if entry["tags"])
    print(f"Wrote {OUT}")
    print(f"version {version} generated {generated}")
    print(f"counts {counts} class-tagged {tagged} missing icons {len(missing_icons)}")
    for row in missing_icons:
        print(f"  missing {row['name']}: {row['reason']}")


if __name__ == "__main__":
    main()
