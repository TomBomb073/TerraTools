"""Health, mana, and completion for one character's permanent boosts."""

from terratools.consumables.data import BOOST_BY_ID, Boost

BASE_HEALTH = 100
BASE_MANA = 20
HEALTH_CAP = 500
MANA_CAP = 200
FRUIT_HEALTH = 400


def used_count(used: dict, item_id: str) -> int:
    try:
        count = int(used.get(item_id, 0))
    except (TypeError, ValueError):
        return 0
    return max(0, count)


def health(used: dict) -> int:
    crystals = min(used_count(used, "life_crystal"), BOOST_BY_ID["life_crystal"].maximum)
    total = BASE_HEALTH + 20 * crystals
    if total >= FRUIT_HEALTH:
        fruit = min(used_count(used, "life_fruit"), BOOST_BY_ID["life_fruit"].maximum)
        total += 5 * fruit
    return min(total, HEALTH_CAP)


def mana(used: dict) -> int:
    crystals = min(used_count(used, "mana_crystal"), BOOST_BY_ID["mana_crystal"].maximum)
    return min(BASE_MANA + 20 * crystals, MANA_CAP)


def is_finished(item: Boost, used: dict) -> bool:
    return used_count(used, item.id) >= item.maximum


def can_add(item: Boost, used: dict) -> bool:
    if is_finished(item, used):
        return False
    if item.id == "life_fruit" and health(used) < FRUIT_HEALTH:
        return False
    return True


def add_one(used: dict, item_id: str) -> dict:
    item = BOOST_BY_ID[item_id]
    if not can_add(item, used):
        return dict(used)
    nxt = dict(used)
    nxt[item_id] = used_count(used, item_id) + 1
    return nxt


def remove_one(used: dict, item_id: str) -> dict:
    nxt = dict(used)
    left = used_count(used, item_id) - 1
    if left <= 0:
        nxt.pop(item_id, None)
    else:
        nxt[item_id] = left
    return nxt
