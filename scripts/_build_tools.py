"""Build src/data/tools.json from the cached wiki cargo dumps."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
cargo = json.loads((ROOT / "scripts" / "_tool_cargo.json").read_text(encoding="utf-8"))
bonus_rows = json.loads((ROOT / "scripts" / "_tool_bonus.json").read_text(encoding="utf-8"))
recipes = json.loads((ROOT / "scripts" / "_tool_recipes2.json").read_text(encoding="utf-8"))
bonus = {row["name"]: row.get("bonus") or "0" for row in bonus_rows}

DROPS = {
    "Bone Pickaxe": ("Dropped", "Dropped by Undead Miners (1/20)."),
    "Butcher's Chainsaw": ("Dropped", "Dropped by Butchers during a Solar Eclipse (1/40)."),
    "Candy Cane Pickaxe": ("Found", "Found in Christmas Presents (0.634% before Hardmode, 0.592% in Hardmode)."),
    "Haemorrhaxe": ("Dropped", "Dropped by Hemogoblin Sharks and Blood Eels (1/8)."),
    "Hammush": ("Bought", "Bought from the Truffle for 40 gold."),
    "Laser Drill": ("Dropped", "Dropped by Martian Madness enemies (1/800)."),
    "Lucy the Axe": ("Dropped", "Dropped by Deerclops (1/4)."),
    "Picksaw": ("Dropped", "Dropped by Golem (1/4, or 1/3 in Expert Mode)."),
    "Pwnhammer": ("Dropped", "Always dropped by the Wall of Flesh."),
    "Reaver Shark": ("Fished", "Fished in the Ocean."),
    "Rockfish": ("Fished", "Fished in the Underground."),
    "Sawtooth Shark": ("Fished", "Fished in the Ocean (1/100 at 50% fishing power, 1/50 at 100%)."),
    "The Axe": ("Dropped", "Dropped by Plantera (1/50, or 1/20 in Expert Mode)."),
    "Axearang": ("Found", "Shimmer an Axe of Regrowth."),
}

EXTRA = {
    "Bone Pickaxe": "Hitting an enemy throws a bone for 75% of its damage.",
    "Butcher's Chainsaw": "Hitting an enemy fires 2–5 sparks that can inflict Hellfire.",
    "Laser Drill": "Range bonus +11. The beam reaches 16 tiles and mines every block.",
    "Lucy the Axe": "She talks, and her critical strike chance is 14%.",
    "The Axe": "Swinging it plays an electric guitar sound.",
    "Hammush": "Releases mushroom projectiles while swinging.",
    "Chlorophyte Jackhammer": "Its wall-breaking speed is not halved, unlike other hammers.",
    "Axe of Regrowth": "Shimmering it creates an Axearang.",
    "Pwnhammer": "Breaking an altar starts Hardmode ore generation.",
    "Candy Cane Pickaxe": "Best used with a speed modifier; several of them round to the same mining speed.",
}


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def percent(value: str) -> int:
    if not value:
        return 0
    return int(float(value.replace("%", "").strip()))


def integer(value: str) -> int:
    match = re.search(r"-?\d+", value or "")
    return int(match.group(0)) if match else 0


def sell_value(html: str) -> int:
    match = re.search(r'data-sort-value="(\d+)"', html or "")
    return int(match.group(1)) if match else 0


def milestone(pick: int) -> str:
    if pick >= 210:
        return "Mines Lihzahrd Brick and every earlier ore."
    if pick >= 200:
        return "Mines Chlorophyte Ore. Cannot mine Lihzahrd Brick."
    if pick >= 150:
        return "Mines Adamantite and Titanium. Cannot mine Chlorophyte Ore."
    if pick >= 110:
        return "Mines Mythril and Orichalcum. Cannot mine Adamantite or Titanium."
    if pick >= 100:
        return "Mines Cobalt and Palladium. Cannot mine Mythril or Orichalcum."
    if pick >= 65:
        return "Mines Hellstone. Cannot mine Cobalt or Palladium Ore."
    if pick >= 55:
        return "Mines Obsidian and underground Demonite or Crimtane. Cannot mine Hellstone."
    if pick >= 50:
        return "Mines Meteorite. Cannot mine Obsidian or underground Demonite and Crimtane."
    return "Mines stone and other common blocks. Cannot mine Meteorite."


def plural(name: str) -> str:
    lower = name.lower()
    if lower.endswith(("wood", "mahogany", "s")):
        return name
    return name + "s"


def ingredient(name: str, amount: int) -> str:
    if name == "Any Wood":
        return f"{amount} of any wood"
    if name == "Any Iron Bar":
        return f"{amount} Iron or Lead Bars"
    if amount == 1:
        return f"1 {name}"
    return f"{amount} {plural(name)}"


def parse_ings(raw: str) -> list[tuple[str, int]]:
    parts = []
    for piece in raw.split("^"):
        bits = [bit for bit in piece.split("¦") if bit]
        if len(bits) == 2:
            parts.append((bits[0], int(bits[1])))
    return parts


STATIONS = {
    "Iron Anvil": "an Iron or Lead Anvil",
    "Mythril Anvil": "a Mythril or Orichalcum Anvil",
    "Work Bench": "a Work Bench",
    "Ancient Manipulator": "an Ancient Manipulator",
}


def recipe_text(rows: list[dict]) -> str:
    texts = []
    ordered = sorted(rows, key=lambda row: row["station"] == "Shimmer")
    for row in ordered:
        ings = " and ".join(ingredient(name, amount) for name, amount in parse_ings(row["ings"]))
        if row["station"] == "Shimmer":
            texts.append(f"Throw {ings} into Shimmer.")
        else:
            station = STATIONS.get(row["station"], row["station"])
            texts.append(f"{ings} at {station}.")
    unique = list(dict.fromkeys(texts))
    if len(unique) == 1:
        return unique[0]
    return " Or ".join(unique)


by_result: dict[str, list[dict]] = {}
for row in recipes:
    if row.get("legacy") == "1":
        continue
    by_result.setdefault(row["result"], []).append(row)

tools = []
for row in cargo:
    if row.get("unobtainable") == "1":
        continue
    name = row["name"]
    pick = percent(row.get("pick", ""))
    axe = percent(row.get("axe", ""))
    hammer = percent(row.get("hammer", ""))
    kinds = []
    if "Drill" in name or name == "Drax":
        kinds.append("drill")
    elif pick:
        kinds.append("pickaxe")
    if "Chainsaw" in name or name == "Sawtooth Shark":
        kinds.append("chainsaw")
    elif pick and axe and hammer == 0:
        kinds.append("axe")
    elif axe and hammer:
        kinds.append("hamaxe")
    elif axe:
        kinds.append("axe")
    elif hammer:
        kinds.append("hammer")
    multi = sum(1 for value in (pick, axe, hammer) if value) > 1
    if name in DROPS:
        acquire, source = DROPS[name]
    else:
        acquire = "Crafted"
        source = recipe_text(by_result.get(name, []))
    notes = []
    if pick:
        notes.append(milestone(pick))
    extra = EXTRA.get(name)
    if extra:
        notes.append(extra)
    if "drill" in kinds and name != "Laser Drill":
        notes.append("Faster than the pickaxe of its tier, with shorter range. Mining speed bonuses do not apply.")
    elif "chainsaw" in kinds and name != "Butcher's Chainsaw":
        notes.append("Cuts faster than the axe of its tier and has shorter range.")
    if hammer:
        if hammer >= 80:
            notes.append("Breaks Demon and Crimson Altars in Hardmode, and also Shadow Orbs and Crimson Hearts.")
        else:
            notes.append("Breaks Shadow Orbs and Crimson Hearts. Altars need 80% hammer power and Hardmode.")
    tools.append({
        "id": slug(name),
        "name": name,
        "itemId": int(row["itemid"]),
        "pick": pick,
        "axe": axe,
        "hammer": hammer,
        "damage": integer(row.get("damage", "")),
        "speed": integer(row.get("toolspeed", "")),
        "range": integer(bonus.get(name, "0")),
        "rarity": integer(row.get("rare", "")),
        "sell": sell_value(row.get("sell", "")),
        "hardmode": row.get("hardmode") == "1",
        "kinds": kinds,
        "multi": multi,
        "acquire": acquire,
        "source": source,
        "notes": " ".join(notes),
    })

tools.sort(key=lambda item: (item["hardmode"], max(item["pick"], item["axe"], item["hammer"]), -item["speed"], item["name"]))
(ROOT / "src" / "data" / "tools.json").write_text(json.dumps(tools, indent=2) + "\n", encoding="utf-8")
print("tools", len(tools))
print("picks", sum(1 for item in tools if item["pick"]))
print("axes", sum(1 for item in tools if item["axe"]))
print("hammers", sum(1 for item in tools if item["hammer"]))
print("multi", sum(1 for item in tools if item["multi"]))
missing = [item["name"] for item in tools if not item["source"]]
print("missing source", missing)
print("copper pick", next(item for item in tools if item["name"] == "Copper Pickaxe"))
print("drax", next(item for item in tools if item["name"] == "Drax")["kinds"], next(item for item in tools if item["name"] == "Drax")["speed"])
