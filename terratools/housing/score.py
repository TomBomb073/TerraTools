"""Desktop 1.4 NPC happiness. Prices only; no screen and no mouse."""

from dataclasses import dataclass

from terratools.housing.data import BIOME_BY_ID, NPC_BY_ID, Npc, biome_opinion, neighbor_opinion


LOVE = 0.88
LIKE = 0.94
DISLIKE = 1.06
HATE = 1.12
SOLITUDE = 0.95
CROWD = 1.05
FLOOR = 0.75
CAP = 1.50

_WEIGHT = {"love": LOVE, "like": LIKE, "dislike": DISLIKE, "hate": HATE}
_WORD = {"love": "Loves", "like": "Likes", "dislike": "Dislikes", "hate": "Hates"}


@dataclass(frozen=True)
class Factor:
    label: str
    multiplier: float


@dataclass(frozen=True)
class Happiness:
    percent: int
    mood: str
    factors: tuple[Factor, ...]


@dataclass(frozen=True)
class TownPulse:
    housed: int
    happy_percent: int
    upset_percent: int
    happiest_name: str
    happiest_price: int
    angriest_name: str
    angriest_price: int


def mood_for(percent: int) -> str:
    if percent <= 82:
        return "Joyful"
    if percent <= 100:
        return "Happy"
    if percent <= 110:
        return "Content"
    return "Unhappy"


def score_resident(
    npc_id: str,
    biome_id: str,
    neighbor_ids: list[str] | tuple[str, ...],
    far_ids: list[str] | tuple[str, ...] = (),
) -> Happiness:
    """Shop price for one housed NPC.

    `neighbor_ids` are other town NPCs within 25 tiles (the same house).
    `far_ids` are town NPCs between 25 and 120 tiles. Other biome houses in
    this simulator are separate towns, so that list is empty unless a caller
    passes one.
    """
    npc = NPC_BY_ID[npc_id]
    neighbors = [NPC_BY_ID[item] for item in neighbor_ids if item != npc_id]
    far = [item for item in far_ids if item != npc_id]
    if npc.princess:
        return _score_princess(neighbors, far)
    return _score_normal(npc, biome_id, neighbors, far)


def town_pulse(assignments: dict[str, str | None]) -> TownPulse | None:
    """Share of housed NPCs who are happy or upset, plus the two extremes.

    Happy is a shop price of 100% or less. Upset is over 110%.
    """
    scored: list[tuple[str, int]] = []
    for npc_id, biome_id in assignments.items():
        if not biome_id:
            continue
        others = [
            other for other, placed in assignments.items() if placed == biome_id and other != npc_id
        ]
        price = score_resident(npc_id, biome_id, others).percent
        scored.append((NPC_BY_ID[npc_id].name, price))
    if not scored:
        return None
    housed = len(scored)
    happy = sum(price <= 100 for _, price in scored)
    upset = sum(price > 110 for _, price in scored)
    happiest = min(scored, key=lambda item: (item[1], item[0]))
    angriest = max(scored, key=lambda item: (item[1], item[0]))
    return TownPulse(
        housed=housed,
        happy_percent=round(100 * happy / housed),
        upset_percent=round(100 * upset / housed),
        happiest_name=happiest[0],
        happiest_price=happiest[1],
        angriest_name=angriest[0],
        angriest_price=angriest[1],
    )


def pylon_for_sale(biome_id: str, housed: dict[str, str]) -> bool:
    """True when two residents share the town and a vendor there is at 90% or lower."""
    residents = [npc_id for npc_id, biome in housed.items() if biome == biome_id]
    if len(residents) < 2:
        return False
    for npc_id in residents:
        npc = NPC_BY_ID[npc_id]
        if not npc.sells_pylon:
            continue
        others = [item for item in residents if item != npc_id]
        if score_resident(npc_id, biome_id, others).percent <= 90:
            return True
    return False


def _score_princess(neighbors: list[Npc], far: list[str]) -> Happiness:
    # She is miserable without company, and she does not get solitude or crowding.
    if len(neighbors) < 2 and len(far) < 2:
        return Happiness(
            150,
            mood_for(150),
            (Factor("Too few people nearby", CAP),),
        )
    loved = sorted(neighbors, key=lambda item: item.name)[:3]
    factors = tuple(
        Factor(f"Loves {item.name}", LOVE) for item in loved
    )
    return _finish(factors)


def _score_normal(npc: Npc, biome_id: str, neighbors: list[Npc], far: list[str]) -> Happiness:
    factors: list[Factor] = []
    extras = max(0, len(neighbors) - 3)
    if len(neighbors) <= 2 and len(far) <= 3:
        factors.append(Factor("Solitude", SOLITUDE))
    for nth in range(extras):
        factors.append(Factor(f"Crowded ({_ordinal(nth + 4)} neighbor)", CROWD))
    biome_feel = biome_opinion(npc, biome_id)
    if biome_feel is not None:
        factors.append(
            Factor(f"{_WORD[biome_feel]} the {BIOME_BY_ID[biome_id].name}", _WEIGHT[biome_feel])
        )
    for other in neighbors:
        feel = neighbor_opinion(npc, other.id)
        if feel is not None:
            factors.append(Factor(f"{_WORD[feel]} {other.name}", _WEIGHT[feel]))
    return _finish(tuple(factors))


def _finish(factors: tuple[Factor, ...]) -> Happiness:
    value = 1.0
    for factor in factors:
        value *= factor.multiplier
    value = min(CAP, max(FLOOR, value))
    percent = int(round(value * 100))
    percent = min(150, max(75, percent))
    return Happiness(percent, mood_for(percent), factors)


def _ordinal(number: int) -> str:
    if 10 <= number % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(number % 10, "th")
    return f"{number}{suffix}"
