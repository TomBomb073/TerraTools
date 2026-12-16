"""Wheel scrolling moves once, and stays put at the ends."""

import unittest

from terratools.scroll import scroll_top


class ScrollTests(unittest.TestCase):
    def test_one_notch_moves_a_fixed_distance(self):
        top = scroll_top(0.0, 1000, 400, -120, notch=72)
        self.assertAlmostEqual(top, 72 / 1000)

    def test_nothing_to_scroll(self):
        self.assertIsNone(scroll_top(0.0, 400, 400, -120))
        self.assertIsNone(scroll_top(0.0, 1000, 400, 0))

    def test_stops_at_the_ends(self):
        self.assertEqual(scroll_top(0.0, 1000, 400, 120), 0.0)
        self.assertAlmostEqual(scroll_top(0.9, 1000, 400, -1200), 600 / 1000)


if __name__ == "__main__":
    unittest.main()
