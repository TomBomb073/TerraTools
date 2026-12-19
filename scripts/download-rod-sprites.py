"""Download static fishing rod sprites from terraria.wiki.gg."""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "assets" / "rods"
API = "https://terraria.wiki.gg/api.php"
UA = "TerraToolsDataBot/1.0 (local fishing rod sprites; public wiki images)"

FILES = [
    ("wood-fishing-pole", "Wood Fishing Pole.png"),
    ("reinforced-fishing-pole", "Reinforced Fishing Pole.png"),
    ("fisher-of-souls", "Fisher of Souls.png"),
    ("fleshcatcher", "Fleshcatcher.png"),
    ("chum-caster", "Chum Caster.png"),
    ("scarab-fishing-rod", "Scarab Fishing Rod.png"),
    ("fiberglass-fishing-pole", "Fiberglass Fishing Pole.png"),
    ("mechanics-rod", "Mechanic's Rod.png"),
    ("sitting-ducks-fishing-pole", "Sitting Duck's Fishing Pole.png"),
    ("hotline-fishing-hook", "Hotline Fishing Hook.png"),
    ("golden-fishing-rod", "Golden Fishing Rod.png"),
]


def image_url(title: str) -> str:
    query = urllib.parse.urlencode({
        "action": "query",
        "titles": f"File:{title}",
        "prop": "imageinfo",
        "iiprop": "url",
        "format": "json",
        "formatversion": "2",
    })
    req = urllib.request.Request(API + "?" + query, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    info = data["query"]["pages"][0]["imageinfo"][0]
    return info["url"]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for rod_id, title in FILES:
        url = image_url(title)
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=30) as resp:
            blob = resp.read()
        if not blob.startswith(b"\x89PNG"):
            raise SystemExit(f"{title} was not a PNG")
        dest = OUT / f"{rod_id}.png"
        dest.write_bytes(blob)
        print(dest.name, len(blob))


if __name__ == "__main__":
    main()
