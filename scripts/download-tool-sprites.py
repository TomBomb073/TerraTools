"""Download vanilla tool inventory sprites from terraria.wiki.gg."""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "assets" / "tools"
API = "https://terraria.wiki.gg/api.php"
UA = "TerraToolsDataBot/1.0 (local tool sprites; public wiki images)"


def image_url(title: str) -> str:
    query = urllib.parse.urlencode({
        "action": "query",
        "titles": f"File:{title}",
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "format": "json",
        "formatversion": "2",
    })
    req = urllib.request.Request(API + "?" + query, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    page = data["query"]["pages"][0]
    if page.get("missing") or "imageinfo" not in page:
        raise SystemExit(f"missing file {title}")
    return page["imageinfo"][0]["url"]


def main() -> None:
    tools = json.loads((ROOT / "src" / "data" / "tools.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    for tool in tools:
        dest = OUT / f"{tool['id']}.png"
        if dest.exists() and dest.stat().st_size > 0:
            continue
        url = image_url(f"{tool['name']}.png")
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=30) as resp:
            blob = resp.read()
        if not blob.startswith(b"\x89PNG"):
            raise SystemExit(f"{tool['name']} was not a PNG ({len(blob)} bytes)")
        dest.write_bytes(blob)
        print(dest.name, len(blob))
    print("ready", len(list(OUT.glob('*.png'))))


if __name__ == "__main__":
    main()
