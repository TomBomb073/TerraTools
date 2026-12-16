"""Dusk is the default flat palette. Light and dark still swap in place."""

import unittest

from terratools.theme import AMBER, BLUSH, NAVY, PLUM, ROSE, WINE, Theme


class ThemeTests(unittest.TestCase):
    def setUp(self) -> None:
        self._mode = Theme.mode

    def tearDown(self) -> None:
        Theme.use(self._mode)

    def test_dusk_is_the_flat_palette(self):
        Theme.use("dusk")
        self.assertEqual(Theme.mode, "dusk")
        self.assertEqual(Theme.bg, NAVY)
        self.assertEqual(Theme.header, PLUM)
        self.assertEqual(Theme.card, WINE)
        self.assertEqual(Theme.card_hover, ROSE)
        self.assertEqual(Theme.accent, AMBER)
        self.assertEqual(Theme.text, BLUSH)

    def test_switch_roundtrip_restores_each_surface(self):
        Theme.use("dusk")
        dusk_bg = Theme.bg
        dusk_accent = Theme.accent
        mapping = Theme.use("light")
        self.assertEqual(Theme.mode, "light")
        self.assertEqual(mapping[dusk_bg], Theme.bg)
        self.assertNotEqual(Theme.bg, dusk_bg)
        back = Theme.use("dusk")
        self.assertEqual(Theme.bg, dusk_bg)
        self.assertEqual(Theme.accent, dusk_accent)
        self.assertEqual(back[mapping[dusk_bg]], dusk_bg)

    def test_dark_still_changes_the_page(self):
        Theme.use("dusk")
        dusk = Theme.bg
        Theme.use("dark")
        self.assertEqual(Theme.mode, "dark")
        self.assertNotEqual(Theme.bg, dusk)
        Theme.use("light")
        self.assertNotEqual(Theme.bg, dusk)

    def test_dusk_roles_stay_unique_except_shared_text(self):
        Theme.use("dusk")
        seen: dict[str, str] = {}
        for name in (
            "bg", "video", "water", "water_deep", "on_accent", "stone", "panel",
            "header", "dirt", "card", "grass", "danger_hover", "card_hover",
            "stroke", "danger", "sand", "teal", "accent", "muted", "ok", "accent_hover",
        ):
            color = getattr(Theme, name)
            self.assertNotIn(color, seen, f"{name} collides with {seen.get(color)}")
            seen[color] = name
        self.assertEqual(Theme.text, Theme.ink)


if __name__ == "__main__":
    unittest.main()
