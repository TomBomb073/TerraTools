"""Happiness math for the housing board. No window."""

import tempfile
import unittest
from pathlib import Path

from terratools.housing.data import NPC_BY_ID, NPCS
from terratools.housing.portraits import render
from terratools.housing.presets import read_presets, write_preset
from terratools.housing.score import mood_for, pylon_for_sale, score_resident, town_pulse


class HappinessTests(unittest.TestCase):
    def test_sheet_preferences(self):
        guide = NPC_BY_ID["guide"]
        self.assertEqual(guide.loved_npcs, ())
        self.assertEqual(guide.liked_npcs, ("zoologist", "clothier"))
        self.assertEqual(NPC_BY_ID["angler"].disliked_biomes, ("desert",))
        self.assertEqual(NPC_BY_ID["party_girl"].disliked_biomes, ("ocean",))
        self.assertEqual(NPC_BY_ID["party_girl"].loved_npcs, ("wizard",))
        self.assertEqual(NPC_BY_ID["dryad"].disliked_npcs, ("angler", "zoologist"))
        merchant = NPC_BY_ID["merchant"]
        self.assertEqual(merchant.loved_npcs, ())
        self.assertEqual(merchant.liked_npcs, ("golfer", "nurse"))

    def test_town_pulse_uses_housed_prices(self):
        alone = {"guide": "forest"}
        pulse = town_pulse(alone)
        self.assertEqual(pulse.happy_percent, 100)
        self.assertEqual(pulse.upset_percent, 0)
        self.assertEqual(pulse.happiest_name, "Guide")
        self.assertEqual(pulse.happiest_price, 84)
        self.assertEqual(pulse.angriest_name, "Guide")
        crowded = {"guide": "forest", "painter": "forest"}
        both = town_pulse(crowded)
        self.assertEqual(both.housed, 2)
        self.assertGreaterEqual(both.angriest_price, both.happiest_price)
        self.assertIsNone(town_pulse({"guide": None}))

    def test_guide_alone_in_the_forest(self):
        result = score_resident("guide", "forest", [])
        self.assertEqual(result.percent, 84)
        self.assertEqual(result.mood, "Happy")
        labels = [factor.label for factor in result.factors]
        self.assertIn("Solitude", labels)
        self.assertIn("Loves the Forest", labels)

    def test_hated_neighbor_costs_more_than_living_alone(self):
        alone = score_resident("guide", "forest", [])
        with_painter = score_resident("guide", "forest", ["painter"])
        self.assertGreater(with_painter.percent, alone.percent)
        self.assertTrue(any(factor.label == "Hates Painter" for factor in with_painter.factors))

    def test_loved_pair_in_their_biome_hits_the_floor(self):
        result = score_resident("steampunker", "desert", ["cyborg"])
        self.assertEqual(result.percent, 75)
        self.assertEqual(result.mood, "Joyful")

    def test_five_people_are_crowded(self):
        others = ["merchant", "nurse", "dye_trader", "wizard"]
        result = score_resident("guide", "forest", others)
        self.assertEqual(result.percent, 92)
        self.assertTrue(any(factor.label.startswith("Crowded") for factor in result.factors))
        self.assertFalse(any(factor.label == "Solitude" for factor in result.factors))

    def test_far_neighbors_remove_solitude(self):
        quiet = score_resident("guide", "forest", [])
        town = score_resident("guide", "forest", [], far_ids=["a", "b", "c", "d"])
        self.assertEqual(quiet.percent, 84)
        self.assertEqual(town.percent, 88)
        self.assertFalse(any(factor.label == "Solitude" for factor in town.factors))

    def test_princess_with_two_neighbors(self):
        result = score_resident("princess", "hallow", ["guide", "nurse"])
        self.assertEqual(result.percent, 77)
        self.assertEqual(result.mood, "Joyful")
        self.assertFalse(any(factor.label == "Solitude" for factor in result.factors))

    def test_princess_alone_is_miserable(self):
        result = score_resident("princess", "forest", [])
        self.assertEqual(result.percent, 150)
        self.assertEqual(result.mood, "Unhappy")

    def test_pylon_needs_two_happy_vendors(self):
        self.assertFalse(pylon_for_sale("forest", {"guide": "forest"}))
        housed = {"steampunker": "desert", "cyborg": "desert"}
        self.assertTrue(pylon_for_sale("desert", housed))
        self.assertFalse(pylon_for_sale("forest", housed))

    def test_mood_bands(self):
        self.assertEqual(mood_for(75), "Joyful")
        self.assertEqual(mood_for(82), "Joyful")
        self.assertEqual(mood_for(83), "Happy")
        self.assertEqual(mood_for(100), "Happy")
        self.assertEqual(mood_for(110), "Content")
        self.assertEqual(mood_for(111), "Unhappy")

    def test_everyone_likes_the_princess(self):
        result = score_resident("guide", "forest", ["princess"])
        self.assertTrue(any(factor.label == "Likes Princess" for factor in result.factors))


class PortraitTests(unittest.TestCase):
    def test_every_npc_has_a_portrait(self):
        for npc in NPCS:
            image = render(npc.id)
            self.assertEqual(image.mode, "RGBA")
            self.assertGreater(min(image.size), 8)


class PresetTests(unittest.TestCase):
    def test_save_and_load_roundtrip(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "housing-presets.json"
            write_preset("Forest pair", {"guide": "forest", "merchant": None, "nurse": "hallow"}, path)
            loaded = read_presets(path)
            self.assertEqual(loaded["Forest pair"], {"guide": "forest", "nurse": "hallow"})


if __name__ == "__main__":
    unittest.main()
