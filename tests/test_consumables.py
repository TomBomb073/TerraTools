"""Permanent booster math and saved characters. No window."""

import tempfile
import unittest
from pathlib import Path

from terratools.consumables.data import BOOSTS
from terratools.consumables.icons import load
from terratools.consumables.progress import add_one, can_add, health, is_finished, mana
from terratools.consumables.saves import Character, read_roster, write_roster
from terratools.consumables.data import BOOST_BY_ID


class ProgressTests(unittest.TestCase):
    def test_health_and_mana_climb_to_their_caps(self):
        used: dict = {}
        self.assertEqual(health(used), 100)
        self.assertEqual(mana(used), 20)
        for _ in range(15):
            used = add_one(used, "life_crystal")
        self.assertEqual(health(used), 400)
        self.assertFalse(can_add(BOOST_BY_ID["life_crystal"], used))
        used = add_one(used, "life_fruit")
        self.assertEqual(health(used), 405)
        for _ in range(19):
            used = add_one(used, "life_fruit")
        self.assertEqual(health(used), 500)
        for _ in range(9):
            used = add_one(used, "mana_crystal")
        self.assertEqual(mana(used), 200)

    def test_life_fruit_waits_for_four_hundred_health(self):
        used = {}
        for _ in range(14):
            used = add_one(used, "life_crystal")
        self.assertEqual(health(used), 380)
        self.assertFalse(can_add(BOOST_BY_ID["life_fruit"], used))
        self.assertEqual(add_one(used, "life_fruit"), used)
        used = add_one(used, "life_crystal")
        self.assertTrue(can_add(BOOST_BY_ID["life_fruit"], used))

    def test_one_time_buffs_finish_at_one(self):
        used = add_one({}, "demon_heart")
        self.assertTrue(is_finished(BOOST_BY_ID["demon_heart"], used))
        self.assertFalse(is_finished(BOOST_BY_ID["life_crystal"], {"life_crystal": 14}))
        self.assertTrue(is_finished(BOOST_BY_ID["life_crystal"], {"life_crystal": 15}))
        self.assertTrue(is_finished(BOOST_BY_ID["mana_crystal"], {"mana_crystal": 9}))

    def test_every_boost_has_a_sprite(self):
        self.assertEqual(len(BOOSTS), 16)
        for item in BOOSTS:
            image = load(item.id)
            self.assertGreater(image.width, 0)
            self.assertEqual(image.mode, "RGBA")

    def test_roster_roundtrip(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "consumables.json"
            roster = read_roster(path)
            roster.characters.append(Character("abc", "Red", {"life_crystal": 3, "torch_god": 1}))
            roster.selected = "abc"
            write_roster(roster, path)
            loaded = read_roster(path)
            self.assertEqual(loaded.selected, "abc")
            self.assertEqual(loaded.characters[0].used["life_crystal"], 3)
            self.assertEqual(health(loaded.characters[0].used), 160)


if __name__ == "__main__":
    unittest.main()
