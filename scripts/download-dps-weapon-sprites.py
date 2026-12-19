"""Download static inventory sprites for DPS calculator weapons.

Sprites come from terraria.wiki.gg File:<item>.png. Animated GIFs are saved as
the first frame in a PNG. Nothing here changes weapon stats.
"""

from __future__ import annotations

import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WEAPONS = ROOT / "src" / "tools" / "dps" / "weapons.json"
OUT_DIR = ROOT / "public" / "assets" / "dps" / "weapons"
API = "https://terraria.wiki.gg/api.php"
UA = "TerraToolsDataBot/1.0 (local DPS weapon sprites; public wiki inventory images)"
MAX_SPRITE = 96


def fetch(url: str, timeout: int = 40, retries: int = 4) -> bytes:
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
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"failed to fetch {url}: {last}")


def api(params: dict) -> dict:
    url = API + "?" + urllib.parse.urlencode(params)
    return json.loads(fetch(url, timeout=60).decode("utf-8"))


def lookup(names: list[str], extension: str) -> dict[str, dict]:
    found: dict[str, dict] = {}
    for offset in range(0, len(names), 40):
        batch = names[offset : offset + 40]
        titles = [f"File:{'Format C' if name == 'Format:C' else name}.{extension}" for name in batch]
        payload = api(
            {
                "action": "query",
                "titles": "|".join(titles),
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": "48",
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
            if info.get("url"):
                found[name] = info
        time.sleep(0.12)
    return found


def to_png(data: bytes) -> bytes:
    with Image.open(io.BytesIO(data)) as image:
        image.seek(0)
        frame = image.convert("RGBA")
        if frame.width > MAX_SPRITE or frame.height > MAX_SPRITE:
            frame.thumbnail((MAX_SPRITE, MAX_SPRITE), Image.Resampling.NEAREST)
        buffer = io.BytesIO()
        frame.save(buffer, format="PNG")
        return buffer.getvalue()


def save_one(weapon: dict, info: dict | None) -> str:
    dest = OUT_DIR / f"{weapon['id']}.png"
    if dest.exists() and dest.stat().st_size > 32 and dest.read_bytes().startswith(b"\x89PNG"):
        return "kept"
    if not info:
        return "missing"
    url = info.get("url") or ""
    mime = (info.get("mime") or "").lower()
    width = int(info.get("width") or 0)
    height = int(info.get("height") or 0)
    thumb = info.get("thumburl") or ""
    if "gif" in mime or url.lower().split("?", 1)[0].endswith(".gif") or width > MAX_SPRITE or height > MAX_SPRITE:
        url = thumb or url
    try:
        data = fetch(url)
    except RuntimeError:
        return "download failed"
    if data.startswith(b"GIF8") or not data.startswith(b"\x89PNG"):
        try:
            data = to_png(data)
        except Exception:
            return "not an image"
    elif width > MAX_SPRITE or height > MAX_SPRITE:
        data = to_png(data)
    if not data.startswith(b"\x89PNG"):
        return "not a png"
    dest.write_bytes(data)
    return "saved"


def main() -> None:
    weapons = json.loads(WEAPONS.read_text(encoding="utf-8"))
    by_name: dict[str, dict] = {}
    for weapon in weapons:
        by_name.setdefault(weapon["name"], weapon)
    names = list(by_name)
    print(f"Resolving {len(names)} weapon sprites...")
    files = lookup(names, "png")
    missing = [name for name in names if name not in files]
    if missing:
        print(f"PNG miss {len(missing)}; trying gif...")
        files.update(lookup(missing, "gif"))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    counts: dict[str, int] = {}
    problems: list[str] = []
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = {pool.submit(save_one, by_name[name], files.get(name)): name for name in names}
        for future in as_completed(futures):
            name = futures[future]
            status = future.result()
            counts[status] = counts.get(status, 0) + 1
            if status not in ("saved", "kept"):
                problems.append(f"{name}: {status}")
    print(counts)
    for line in problems:
        print(" ", line)


if __name__ == "__main__":
    main()
