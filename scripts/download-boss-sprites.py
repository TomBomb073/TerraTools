"""Download static boss, summon, and drop sprites for the boss guide.

Images come from terraria.wiki.gg. Animated files are saved as one PNG frame.
Nothing here is hotlinked at runtime.
"""

from __future__ import annotations

import io
import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "assets" / "bosses"
API = "https://terraria.wiki.gg/api.php"
UA = "TerraToolsDataBot/1.0 (local boss guide sprites; public wiki images)"

# dest id, wiki file title, folder, thumb width when the source is large or animated
FILES: list[tuple[str, str, str, int]] = [
    ("king-slime", "King Slime.gif", "bosses", 160),
    ("eye-of-cthulhu", "Eye of Cthulhu (Phase 1).gif", "bosses", 160),
    ("eater-of-worlds", "Eater of Worlds.png", "bosses", 220),
    ("brain-of-cthulhu", "Brain of Cthulhu (First Phase).gif", "bosses", 160),
    ("queen-bee", "Queen Bee.gif", "bosses", 160),
    ("deerclops", "Deerclops.gif", "bosses", 160),
    ("skeletron", "Skeletron.png", "bosses", 160),
    ("wall-of-flesh", "Wall of Flesh.gif", "bosses", 140),
    ("queen-slime", "Queen Slime.png", "bosses", 160),
    ("the-twins", "The Twins.png", "bosses", 180),
    ("the-destroyer", "The Destroyer.png", "bosses", 220),
    ("skeletron-prime", "Skeletron Prime.png", "bosses", 160),
    ("plantera", "Plantera (First form).gif", "bosses", 160),
    ("golem", "Golem.png", "bosses", 160),
    ("duke-fishron", "Duke Fishron (First Form).gif", "bosses", 180),
    ("empress-of-light", "Empress of Light.gif", "bosses", 180),
    ("lunatic-cultist", "Lunatic Cultist.png", "bosses", 120),
    ("moon-lord", "Moon Lord.gif", "bosses", 180),
    ("dark-mage", "Dark Mage.gif", "bosses", 140),
    ("ogre", "Ogre.gif", "bosses", 160),
    ("betsy", "Betsy.gif", "bosses", 180),
    ("flying-dutchman", "Flying Dutchman.gif", "bosses", 180),
    ("mourning-wood", "Mourning Wood.gif", "bosses", 160),
    ("pumpking", "Pumpking.gif", "bosses", 160),
    ("everscream", "Everscream.gif", "bosses", 160),
    ("santa-nk1", "Santa-NK1.gif", "bosses", 150),
    ("ice-queen", "Ice Queen.gif", "bosses", 160),
    ("martian-saucer", "Martian Saucer.gif", "bosses", 180),
    ("solar-pillar", "Solar Pillar.png", "bosses", 120),
    ("vortex-pillar", "Vortex Pillar.png", "bosses", 120),
    ("nebula-pillar", "Nebula Pillar.png", "bosses", 120),
    ("stardust-pillar", "Stardust Pillar.png", "bosses", 120),
    ("mechdusa", "Mechdusa.png", "bosses", 180),
    ("slime-crown", "Slime Crown.png", "summons", 96),
    ("suspicious-looking-eye", "Suspicious Looking Eye.png", "summons", 96),
    ("worm-food", "Worm Food.png", "summons", 96),
    ("shadow-orb", "Shadow Orb.png", "summons", 96),
    ("bloody-spine", "Bloody Spine.png", "summons", 96),
    ("crimson-heart", "Crimson Heart.png", "summons", 96),
    ("abeemination", "Abeemination.png", "summons", 96),
    ("larva", "Larva.png", "summons", 96),
    ("deer-thing", "Deer Thing.png", "summons", 96),
    ("old-man", "Old Man.png", "summons", 96),
    ("clothier-voodoo-doll", "Clothier Voodoo Doll.png", "summons", 96),
    ("guide-voodoo-doll", "Guide Voodoo Doll.png", "summons", 96),
    ("gelatin-crystal", "Gelatin Crystal.png", "summons", 96),
    ("mechanical-eye", "Mechanical Eye.png", "summons", 96),
    ("mechanical-worm", "Mechanical Worm.png", "summons", 96),
    ("mechanical-skull", "Mechanical Skull.png", "summons", 96),
    ("planteras-bulb", "Plantera's Bulb.png", "summons", 96),
    ("lihzahrd-power-cell", "Lihzahrd Power Cell.png", "summons", 96),
    ("truffle-worm", "Truffle Worm.png", "summons", 96),
    ("prismatic-lacewing", "Prismatic Lacewing.png", "summons", 96),
    ("mysterious-tablet", "Mysterious Tablet.png", "summons", 96),
    ("celestial-sigil", "Celestial Sigil.png", "summons", 96),
    ("eternia-crystal", "Eternia Crystal.png", "summons", 96),
    ("pirate-map", "Pirate Map.png", "summons", 96),
    ("pumpkin-moon-medallion", "Pumpkin Moon Medallion.png", "summons", 96),
    ("naughty-present", "Naughty Present.png", "summons", 96),
    ("martian-probe", "Martian Probe.png", "summons", 96),
    ("ocrams-razor", "Ocram's Razor.png", "summons", 96),
    ("solidifier", "Solidifier.png", "drops", 96),
    ("slimy-saddle", "Slimy Saddle.png", "drops", 96),
    ("slime-staff", "Slime Staff.png", "drops", 96),
    ("royal-gel", "Royal Gel.png", "drops", 96),
    ("demonite-ore", "Demonite Ore.png", "drops", 96),
    ("crimtane-ore", "Crimtane Ore.png", "drops", 96),
    ("binoculars", "Binoculars.png", "drops", 96),
    ("shield-of-cthulhu", "Shield of Cthulhu.png", "drops", 96),
    ("shadow-scale", "Shadow Scale.png", "drops", 96),
    ("tissue-sample", "Tissue Sample.png", "drops", 96),
    ("worm-scarf", "Worm Scarf.png", "drops", 96),
    ("brain-of-confusion", "Brain of Confusion.png", "drops", 96),
    ("bee-wax", "Bee Wax.png", "drops", 96),
    ("beenade", "Beenade.png", "drops", 96),
    ("hive-pack", "Hive Pack.png", "drops", 96),
    ("eye-bone", "Eye Bone.png", "drops", 96),
    ("lucy-the-axe", "Lucy the Axe.png", "drops", 96),
    ("bone-helm", "Bone Helm.png", "drops", 96),
    ("book-of-skulls", "Book of Skulls.png", "drops", 96),
    ("bone-glove", "Bone Glove.png", "drops", 96),
    ("pwnhammer", "Pwnhammer.png", "drops", 96),
    ("demon-heart", "Demon Heart.png", "drops", 96),
    ("warrior-emblem", "Warrior Emblem.png", "drops", 96),
    ("firecracker", "Firecracker.png", "drops", 96),
    ("breaker-blade", "Breaker Blade.png", "drops", 96),
    ("clockwork-assault-rifle", "Clockwork Assault Rifle.png", "drops", 96),
    ("laser-rifle", "Laser Rifle.png", "drops", 96),
    ("gelatinous-pillion", "Gelatinous Pillion.png", "drops", 96),
    ("blade-staff", "Blade Staff.png", "drops", 96),
    ("volatile-gelatin", "Volatile Gelatin.png", "drops", 96),
    ("soul-of-sight", "Soul of Sight.gif", "drops", 96),
    ("soul-of-might", "Soul of Might.gif", "drops", 96),
    ("soul-of-fright", "Soul of Fright.gif", "drops", 96),
    ("hallowed-bar", "Hallowed Bar.png", "drops", 96),
    ("mechanical-wheel-piece", "Mechanical Wheel Piece.png", "drops", 96),
    ("mechanical-wagon-piece", "Mechanical Wagon Piece.png", "drops", 96),
    ("mechanical-battery-piece", "Mechanical Battery Piece.png", "drops", 96),
    ("temple-key", "Temple Key.png", "drops", 96),
    ("pygmy-staff", "Pygmy Staff.png", "drops", 96),
    ("the-axe", "The Axe.png", "drops", 96),
    ("beetle-husk", "Beetle Husk.png", "drops", 96),
    ("picksaw", "Picksaw.png", "drops", 96),
    ("shiny-stone", "Shiny Stone.png", "drops", 96),
    ("flairon", "Flairon.png", "drops", 96),
    ("tsunami", "Tsunami.png", "drops", 96),
    ("fishron-wings", "Fishron Wings.png", "drops", 96),
    ("shrimpy-truffle", "Shrimpy Truffle.png", "drops", 96),
    ("terraprisma", "Terraprisma.png", "drops", 96),
    ("kaleidoscope", "Kaleidoscope.png", "drops", 96),
    ("empress-wings", "Empress Wings.png", "drops", 96),
    ("soaring-insignia", "Soaring Insignia.png", "drops", 96),
    ("ancient-manipulator", "Ancient Manipulator.png", "drops", 96),
    ("luminite", "Luminite.png", "drops", 96),
    ("portal-gun", "Portal Gun.png", "drops", 96),
    ("meowmere", "Meowmere.png", "drops", 96),
    ("last-prism", "Last Prism.png", "drops", 96),
    ("sdmg", "S.D.M.G..png", "drops", 96),
    ("celestial-starboard", "Celestial Starboard.png", "drops", 96),
    ("gravity-globe", "Gravity Globe.png", "drops", 96),
    ("suspicious-looking-tentacle", "Suspicious Looking Tentacle.png", "drops", 96),
    ("solar-fragment", "Solar Fragment.png", "drops", 96),
    ("vortex-fragment", "Vortex Fragment.png", "drops", 96),
    ("nebula-fragment", "Nebula Fragment.png", "drops", 96),
    ("stardust-fragment", "Stardust Fragment.png", "drops", 96),
    ("war-table", "War Table.png", "drops", 96),
    ("squires-shield", "Squire's Shield.png", "drops", 96),
    ("apprentices-scarf", "Apprentice's Scarf.png", "drops", 96),
    ("tome-of-infinite-wisdom", "Tome of Infinite Wisdom.png", "drops", 96),
    ("phantom-phoenix", "Phantom Phoenix.png", "drops", 96),
    ("brand-of-the-inferno", "Brand of the Inferno.png", "drops", 96),
    ("aerial-bane", "Aerial Bane.png", "drops", 96),
    ("betsys-wings", "Betsy's Wings.png", "drops", 96),
    ("flying-dragon", "Flying Dragon.png", "drops", 96),
    ("cutlass", "Cutlass.png", "drops", 96),
    ("pirate-staff", "Pirate Staff.png", "drops", 96),
    ("discount-card", "Discount Card.png", "drops", 96),
    ("lucky-coin", "Lucky Coin.png", "drops", 96),
    ("spooky-twig", "Spooky Twig.png", "drops", 96),
    ("necromantic-scroll", "Necromantic Scroll.png", "drops", 96),
    ("witchs-broom", "Witch's Broom.png", "drops", 96),
    ("horsemans-blade", "The Horseman's Blade.png", "drops", 96),
    ("bat-scepter", "Bat Scepter.png", "drops", 96),
    ("razorpine", "Razorpine.png", "drops", 96),
    ("chain-gun", "Chain Gun.png", "drops", 96),
    ("blizzard-staff", "Blizzard Staff.png", "drops", 96),
    ("north-pole", "North Pole.png", "drops", 96),
    ("cosmic-car-key", "Cosmic Car Key.png", "drops", 96),
    ("influx-waver", "Influx Waver.png", "drops", 96),
    ("xeno-staff", "Xeno Staff.png", "drops", 96),
]


def fetch(url: str) -> bytes:
    last: Exception | None = None
    for attempt in range(4):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": UA, "Referer": "https://terraria.wiki.gg/"})
            with urllib.request.urlopen(request, timeout=40) as response:
                return response.read()
        except Exception as error:  # noqa: BLE001 - retry transient wiki errors
            last = error
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(last)


def lookup(titles: list[str], width: int) -> dict[str, dict]:
    payload = json.loads(
        fetch(
            API
            + "?"
            + urllib.parse.urlencode(
                {
                    "action": "query",
                    "titles": "|".join(titles),
                    "prop": "imageinfo",
                    "iiprop": "url|mime|size",
                    "iiurlwidth": str(width),
                    "format": "json",
                }
            )
        ).decode()
    )
    found: dict[str, dict] = {}
    for page in payload.get("query", {}).get("pages", {}).values():
        title = page.get("title", "")
        if "missing" in page or not title.startswith("File:"):
            continue
        info = (page.get("imageinfo") or [{}])[0]
        found[title.removeprefix("File:")] = info
    return found


def to_png(data: bytes, limit: int) -> bytes:
    with Image.open(io.BytesIO(data)) as image:
        image.seek(0)
        frame = image.convert("RGBA")
        if frame.width > limit or frame.height > limit:
            frame.thumbnail((limit, limit), Image.Resampling.NEAREST)
        buffer = io.BytesIO()
        frame.save(buffer, format="PNG")
        return buffer.getvalue()


def save_one(item: tuple[str, str, str, int], info: dict | None) -> str:
    dest_id, _title, folder, limit = item
    folder_path = OUT if folder == "bosses" else OUT / folder
    dest = folder_path / f"{dest_id}.png"
    if dest.exists() and dest.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n":
        return "kept"
    if not info or not info.get("url"):
        return "missing"
    width = int(info.get("width") or 0)
    height = int(info.get("height") or 0)
    mime = (info.get("mime") or "").lower()
    url = info["url"]
    if "gif" in mime or width > limit or height > limit:
        url = info.get("thumburl") or url
    try:
        data = fetch(url)
    except RuntimeError:
        return "download failed"
    if not data.startswith(b"\x89PNG"):
        try:
            data = to_png(data, limit)
        except Exception:
            return "not an image"
    elif width > limit or height > limit:
        data = to_png(data, limit)
    if not data.startswith(b"\x89PNG"):
        return "not a png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return "saved"


def main() -> None:
    infos: dict[str, dict] = {}
    groups: dict[int, list[str]] = {}
    for _dest, title, _folder, width in FILES:
        groups.setdefault(width, []).append(title)
    for width, titles in groups.items():
        unique = list(dict.fromkeys(titles))
        for offset in range(0, len(unique), 40):
            infos.update(lookup([f"File:{title}" for title in unique[offset : offset + 40]], width))
            time.sleep(0.1)
    counts: dict[str, int] = {}
    problems: list[str] = []
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = {pool.submit(save_one, item, infos.get(item[1])): item for item in FILES}
        for future in as_completed(futures):
            item = futures[future]
            status = future.result()
            counts[status] = counts.get(status, 0) + 1
            if status not in ("saved", "kept"):
                problems.append(f"{item[2]}/{item[0]}: {status} ({item[1]})")
    print(counts)
    for line in problems:
        print(" ", line)


if __name__ == "__main__":
    main()
