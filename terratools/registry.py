"""Catalog of toolbox apps.

To add a tool later: append a ToolSpec here, then map its id to a view in
terratools.app.ToolboxApp._build_tool.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class ToolSpec:
    id: str
    name: str
    summary: str
    category: str
    badge: str


TOOLS: tuple[ToolSpec, ...] = (
    ToolSpec(
        id="fishing",
        name="Auto Fish",
        summary="Watch a stretch of water, follow the hook, and reel when it dips.",
        category="Automation",
        badge="🎣",
    ),
    ToolSpec(
        id="housing",
        name="NPC Housing",
        summary="Drag town NPCs into biome houses and see who is happy.",
        category="Reference",
        badge="🏠",
    ),
    ToolSpec(
        id="hooks",
        name="Hook Stats",
        summary="Search and sort grappling hooks by reach, speed, rarity, and progression.",
        category="Reference",
        badge="🪝",
    ),
    ToolSpec(
        id="consumables",
        name="Consumables",
        summary="Track Life Crystals, mana, and the other permanent boosts for each character.",
        category="Reference",
        badge="♥",
    ),
)


def categories() -> list[str]:
    seen: list[str] = []
    for tool in TOOLS:
        if tool.category not in seen:
            seen.append(tool.category)
    return seen


def filter_tools(query: str, category: str) -> list[ToolSpec]:
    text = query.strip().casefold()
    picked: list[ToolSpec] = []
    for tool in TOOLS:
        if category != "All" and tool.category != category:
            continue
        if text:
            haystack = f"{tool.name} {tool.summary} {tool.category}".casefold()
            if text not in haystack:
                continue
        picked.append(tool)
    return picked
