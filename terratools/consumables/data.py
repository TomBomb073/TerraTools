"""Permanent Terraria boosters, in the order a character usually finds them."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Boost:
    id: str
    name: str
    item_id: int
    kind: str
    maximum: int
    effect: str
    source: str


BOOSTS: tuple[Boost, ...] = (
    Boost(
        "life_crystal",
        "Life Crystal",
        29,
        "health",
        15,
        "Adds 20 max health, up to 400.",
        "Found underground: in chests and cabins, growing in the caverns, and from Life Crystal Boulders. Use 15 to reach 400 health.",
    ),
    Boost(
        "mana_crystal",
        "Mana Crystal",
        109,
        "mana",
        9,
        "Adds 20 max mana, up to 200.",
        "Craft one from 5 Fallen Stars. Fallen Stars drop at night. Use 9 to reach 200 mana.",
    ),
    Boost(
        "torch_god",
        "Torch God's Favor",
        5043,
        "buff",
        1,
        "Torches in hand can swap to the biome you are standing in.",
        "Below the surface, stand where at least 101 torches sit in a small area. Survive The Torch God until at least 95 torches have fired.",
    ),
    Boost(
        "artisan_loaf",
        "Artisan Loaf",
        5326,
        "buff",
        1,
        "Crafting stations reach 4 tiles farther.",
        "Bought from the Skeleton Merchant for 10 gold during a waning crescent, a new moon, or a waxing crescent.",
    ),
    Boost(
        "combat_book",
        "Advanced Combat Techniques",
        4382,
        "buff",
        1,
        "Town NPCs gain 8 defense, 25% damage, 20% attack speed, and 250 health. Once per world.",
        "Fish it up during a Blood Moon. The catch is extremely rare, and a world only yields one until it is used.",
    ),
    Boost(
        "demon_heart",
        "Demon Heart",
        3335,
        "buff",
        1,
        "Adds a sixth accessory slot. The extra slot turns off in a Classic world.",
        "Expert or Master Mode. It drops from the Wall of Flesh treasure bag.",
    ),
    Boost(
        "life_fruit",
        "Life Fruit",
        1291,
        "health",
        20,
        "Adds 5 max health, from 400 up to 500.",
        "Grows on jungle grass in the Underground Jungle after a mechanical boss is defeated. It can only be used at 400 health. Use 20 to reach 500.",
    ),
    Boost(
        "vital_crystal",
        "Vital Crystal",
        5337,
        "buff",
        1,
        "Health regeneration ramps up 20% faster.",
        "Throw a Life Crystal into Shimmer.",
    ),
    Boost(
        "arcane_crystal",
        "Arcane Crystal",
        5339,
        "buff",
        1,
        "Mana starts regenerating a little sooner.",
        "Throw a Mana Crystal into Shimmer.",
    ),
    Boost(
        "aegis_fruit",
        "Aegis Fruit",
        5338,
        "buff",
        1,
        "Adds 4 defense.",
        "Throw a Life Fruit into Shimmer.",
    ),
    Boost(
        "ambrosia",
        "Ambrosia",
        5342,
        "buff",
        1,
        "Mining, and placing tiles and walls, is 5% faster.",
        "Throw any fruit other than a Life Fruit into Shimmer. Apples, peaches, and the other fruit that grow on trees all work.",
    ),
    Boost(
        "galaxy_pearl",
        "Galaxy Pearl",
        5340,
        "buff",
        1,
        "Adds 0.03 luck.",
        "Throw a Pink Pearl into Shimmer. Pink Pearls are a rare fishing catch.",
    ),
    Boost(
        "gummy_worm",
        "Gummy Worm",
        5341,
        "buff",
        1,
        "Adds 3 fishing power.",
        "Throw a Gold Worm into Shimmer.",
    ),
    Boost(
        "minecart_kit",
        "Minecart Upgrade Kit",
        5289,
        "buff",
        1,
        "Minecarts gain a higher top speed and a front laser.",
        "Expert or Master Mode. The three mechanical bosses drop a battery piece, a wagon piece, and a wheel piece. Craft them together at a Mythril or Orichalcum Anvil.",
    ),
    Boost(
        "peddler_satchel",
        "Peddler's Satchel",
        5343,
        "buff",
        1,
        "The Traveling Merchant sells one extra item. Once per world.",
        "Throw a Peddler's Hat into Shimmer. The Traveling Merchant drops the hat rarely if he is killed.",
    ),
    Boost(
        "combat_book_two",
        "Advanced Combat Techniques: Volume Two",
        5336,
        "buff",
        1,
        "Town NPCs gain the same bonus as the first book, and the two stack. Once per world.",
        "Throw a spell tome into Shimmer, such as the Water Bolt or the Demon Scythe.",
    ),
)

BOOST_BY_ID = {item.id: item for item in BOOSTS}
