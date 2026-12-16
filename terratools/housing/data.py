"""Town NPCs, the biomes they can live in, and how they feel about each."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Biome:
    id: str
    name: str
    color: str


@dataclass(frozen=True)
class Npc:
    id: str
    name: str
    spawn: str
    color: str
    sells_pylon: bool = True
    loved_biomes: tuple[str, ...] = ()
    liked_biomes: tuple[str, ...] = ()
    disliked_biomes: tuple[str, ...] = ()
    hated_biomes: tuple[str, ...] = ()
    loved_npcs: tuple[str, ...] = ()
    liked_npcs: tuple[str, ...] = ()
    disliked_npcs: tuple[str, ...] = ()
    hated_npcs: tuple[str, ...] = ()
    princess: bool = False

    @property
    def initials(self) -> str:
        parts = [piece for piece in self.name.split() if piece]
        if len(parts) >= 2:
            return (parts[0][0] + parts[1][0]).upper()
        return self.name[:2].upper()


BIOMES: tuple[Biome, ...] = (
    Biome("forest", "Forest", "#2f6b3a"),
    Biome("snow", "Snow", "#6f93a8"),
    Biome("desert", "Desert", "#a8843c"),
    Biome("jungle", "Jungle", "#1d6a45"),
    Biome("ocean", "Ocean", "#1f6f8a"),
    Biome("hallow", "Hallow", "#b56a9a"),
    Biome("underground", "Underground", "#6b5346"),
    Biome("mushroom", "Glowing Mushroom", "#3c6b8a"),
)

BIOME_BY_ID: dict[str, Biome] = {biome.id: biome for biome in BIOMES}


def _npc(
    npc_id: str,
    name: str,
    spawn: str,
    color: str,
    *,
    love_b: tuple[str, ...] = (),
    like_b: tuple[str, ...] = (),
    dislike_b: tuple[str, ...] = (),
    hate_b: tuple[str, ...] = (),
    love_n: tuple[str, ...] = (),
    like_n: tuple[str, ...] = (),
    dislike_n: tuple[str, ...] = (),
    hate_n: tuple[str, ...] = (),
    sells_pylon: bool = True,
    princess: bool = False,
) -> Npc:
    return Npc(
        id=npc_id,
        name=name,
        spawn=spawn,
        color=color,
        sells_pylon=sells_pylon,
        loved_biomes=love_b,
        liked_biomes=like_b,
        disliked_biomes=dislike_b,
        hated_biomes=hate_b,
        loved_npcs=love_n,
        liked_npcs=like_n,
        disliked_npcs=dislike_n,
        hated_npcs=hate_n,
        princess=princess,
    )


# Opinions match the desktop 1.4 living-preferences table.
# A signature biome listed as their home is Loved. The Princess is special-cased in the scorer.
NPCS: tuple[Npc, ...] = (
    _npc(
        "guide",
        "Guide",
        "Already in a new world. Moves back in the morning after he is killed, once a house is free.",
        "#d7c4a3",
        love_b=("forest",),
        dislike_b=("ocean",),
        like_n=("zoologist", "clothier"),
        dislike_n=("steampunker",),
        hate_n=("painter",),
        sells_pylon=False,
    ),
    _npc(
        "merchant",
        "Merchant",
        "Moves in once all players together are carrying more than 50 silver.",
        "#c4a46a",
        love_b=("forest",),
        dislike_b=("desert",),
        like_n=("golfer", "nurse"),
        dislike_n=("tax_collector",),
        hate_n=("angler",),
    ),
    _npc(
        "nurse",
        "Nurse",
        "Moves in once the Merchant is housed and someone has more than 100 max life.",
        "#e7e0ea",
        love_b=("hallow",),
        dislike_b=("snow",),
        love_n=("arms_dealer",),
        like_n=("wizard",),
        dislike_n=("dryad", "party_girl"),
        hate_n=("zoologist",),
    ),
    _npc(
        "demolitionist",
        "Demolitionist",
        "Moves in once a player has an explosive in their inventory.",
        "#c47a4a",
        love_b=("underground",),
        dislike_b=("ocean",),
        love_n=("tavernkeep",),
        like_n=("mechanic",),
        dislike_n=("arms_dealer", "goblin_tinkerer"),
    ),
    _npc(
        "dye_trader",
        "Dye Trader",
        "Moves in once a player has a dye, a dye material, or a Strange Plant.",
        "#6a8f5a",
        love_b=("desert",),
        dislike_b=("forest",),
        like_n=("arms_dealer", "painter"),
        dislike_n=("steampunker",),
        hate_n=("pirate",),
    ),
    _npc(
        "angler",
        "Angler",
        "Found sleeping on an Ocean beach. Talk to him and he moves into a free house.",
        "#6ea0c4",
        love_b=("ocean",),
        dislike_b=("desert",),
        like_n=("demolitionist", "party_girl", "tax_collector"),
        hate_n=("tavernkeep",),
        sells_pylon=False,
    ),
    _npc(
        "zoologist",
        "Zoologist",
        "Moves in once the Bestiary is at least 10% complete.",
        "#7d6aa8",
        love_b=("forest",),
        dislike_b=("desert",),
        love_n=("witch_doctor",),
        like_n=("golfer",),
        dislike_n=("angler",),
        hate_n=("arms_dealer",),
    ),
    _npc(
        "golfer",
        "Golfer",
        "Found bound in the Underground Desert. Rescue him and he moves into a free house.",
        "#d2b56a",
        love_b=("forest",),
        dislike_b=("underground",),
        love_n=("angler",),
        like_n=("painter", "zoologist"),
        dislike_n=("pirate",),
        hate_n=("merchant",),
    ),
    _npc(
        "arms_dealer",
        "Arms Dealer",
        "Moves in once a player has bullets, or a gun that fires them.",
        "#8d7348",
        love_b=("desert",),
        dislike_b=("snow",),
        love_n=("nurse",),
        like_n=("steampunker",),
        dislike_n=("golfer",),
        hate_n=("demolitionist",),
    ),
    _npc(
        "tavernkeep",
        "Tavernkeep",
        "Found after the Eater of Worlds or Brain of Cthulhu is defeated. Rescue him.",
        "#a33b32",
        love_b=("hallow",),
        dislike_b=("snow",),
        love_n=("demolitionist",),
        like_n=("goblin_tinkerer",),
        dislike_n=("guide",),
        hate_n=("dye_trader",),
        sells_pylon=False,
    ),
    _npc(
        "stylist",
        "Stylist",
        "Found bound in a Spider Nest. Rescue her and she moves into a free house.",
        "#e0a0b4",
        love_b=("ocean",),
        dislike_b=("snow",),
        love_n=("dye_trader",),
        like_n=("pirate",),
        dislike_n=("tavernkeep",),
        hate_n=("goblin_tinkerer",),
    ),
    _npc(
        "painter",
        "Painter",
        "Moves in once at least 8 other town NPCs are in the world.",
        "#d6d3c4",
        love_b=("jungle",),
        dislike_b=("forest",),
        love_n=("dryad",),
        like_n=("party_girl",),
        dislike_n=("truffle", "cyborg"),
    ),
    _npc(
        "dryad",
        "Dryad",
        "Moves in after a boss other than King Slime is defeated.",
        "#7dba7a",
        love_b=("jungle",),
        dislike_b=("desert",),
        like_n=("witch_doctor", "truffle"),
        dislike_n=("angler", "zoologist"),
        hate_n=("golfer",),
    ),
    _npc(
        "witch_doctor",
        "Witch Doctor",
        "Moves in after the Queen Bee is defeated.",
        "#5c6b48",
        love_b=("jungle",),
        dislike_b=("hallow",),
        like_n=("dryad", "guide"),
        dislike_n=("nurse",),
        hate_n=("truffle",),
    ),
    _npc(
        "party_girl",
        "Party Girl",
        "Can move in each morning, a 1 in 40 chance, once 14 other town NPCs are present.",
        "#e07ab0",
        love_b=("hallow",),
        dislike_b=("ocean",),
        love_n=("wizard",),
        like_n=("stylist",),
        dislike_n=("merchant",),
        hate_n=("tax_collector",),
    ),
    _npc(
        "goblin_tinkerer",
        "Goblin Tinkerer",
        "Found bound underground after a Goblin Army is defeated. Rescue him.",
        "#6aa06a",
        love_b=("underground",),
        dislike_b=("jungle",),
        love_n=("mechanic",),
        like_n=("dye_trader",),
        dislike_n=("clothier",),
        hate_n=("stylist",),
    ),
    _npc(
        "clothier",
        "Clothier",
        "Moves in after Skeletron is defeated.",
        "#c8b8a0",
        love_b=("underground",),
        dislike_b=("hallow",),
        love_n=("truffle",),
        like_n=("tax_collector",),
        dislike_n=("nurse",),
        hate_n=("mechanic",),
    ),
    _npc(
        "mechanic",
        "Mechanic",
        "Found bound in the Dungeon. Rescue her. Skeletron must be defeated to reach her.",
        "#c46a4a",
        love_b=("snow",),
        dislike_b=("underground",),
        love_n=("goblin_tinkerer",),
        like_n=("cyborg",),
        dislike_n=("arms_dealer",),
        hate_n=("clothier",),
    ),
    _npc(
        "wizard",
        "Wizard",
        "Hardmode. Found bound in the Caverns. Rescue him.",
        "#6a5a9a",
        love_b=("hallow",),
        dislike_b=("ocean",),
        love_n=("golfer",),
        like_n=("merchant",),
        dislike_n=("witch_doctor",),
        hate_n=("cyborg",),
    ),
    _npc(
        "tax_collector",
        "Tax Collector",
        "Hardmode. Throw Purification Powder on a Tortured Soul in the Underworld.",
        "#8a7048",
        love_b=("snow",),
        dislike_b=("hallow",),
        love_n=("merchant",),
        like_n=("party_girl",),
        dislike_n=("demolitionist", "mechanic"),
        hate_n=("santa",),
        sells_pylon=False,
    ),
    _npc(
        "truffle",
        "Truffle",
        "Hardmode. Moves into an available house in a surface Glowing Mushroom biome.",
        "#d6c6ea",
        love_b=("mushroom",),
        love_n=("guide",),
        like_n=("dryad",),
        dislike_n=("clothier",),
        hate_n=("witch_doctor",),
    ),
    _npc(
        "pirate",
        "Pirate",
        "Moves in after a Pirate Invasion is defeated.",
        "#8a5a3c",
        love_b=("ocean",),
        dislike_b=("underground",),
        love_n=("angler",),
        like_n=("tavernkeep",),
        dislike_n=("stylist",),
        hate_n=("guide",),
    ),
    _npc(
        "steampunker",
        "Steampunker",
        "Moves in after one Mechanical Boss is defeated.",
        "#c45a3a",
        love_b=("desert",),
        dislike_b=("jungle",),
        love_n=("cyborg",),
        like_n=("painter",),
        dislike_n=("dryad", "wizard", "party_girl"),
    ),
    _npc(
        "cyborg",
        "Cyborg",
        "Moves in after Plantera is defeated.",
        "#8aa0a8",
        love_b=("snow",),
        dislike_b=("jungle",),
        like_n=("steampunker", "pirate", "stylist"),
        dislike_n=("zoologist",),
        hate_n=("wizard",),
    ),
    _npc(
        "santa",
        "Santa Claus",
        "Moves in after the Frost Legion is defeated, and only from December 15 through 31.",
        "#c43838",
        love_b=("snow",),
        hate_b=("desert",),
        hate_n=("tax_collector",),
    ),
    _npc(
        "princess",
        "Princess",
        "Moves in once every other town NPC has a house. Santa and town pets are not required.",
        "#e7b4c8",
        princess=True,
    ),
)

NPC_BY_ID: dict[str, Npc] = {npc.id: npc for npc in NPCS}


def biome_opinion(npc: Npc, biome_id: str) -> str | None:
    if biome_id in npc.loved_biomes:
        return "love"
    if biome_id in npc.liked_biomes:
        return "like"
    if biome_id in npc.disliked_biomes:
        return "dislike"
    if biome_id in npc.hated_biomes:
        return "hate"
    return None


def neighbor_opinion(npc: Npc, other_id: str) -> str | None:
    if other_id in npc.loved_npcs:
        return "love"
    if other_id in npc.liked_npcs:
        return "like"
    if other_id in npc.disliked_npcs:
        return "dislike"
    if other_id in npc.hated_npcs:
        return "hate"
    if other_id == "princess":
        return "like"
    return None
