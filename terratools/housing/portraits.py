"""Town NPC head sprites taken from the installed copy of Terraria."""

from pathlib import Path

from PIL import Image

_HEADS = Path(__file__).with_name("heads")


def render(npc_id: str) -> Image.Image:
    with Image.open(_HEADS / f"{npc_id}.png") as image:
        return image.convert("RGBA")
