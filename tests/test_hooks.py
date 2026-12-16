"""Hook table data. No window."""

import tempfile
import unittest
from pathlib import Path

from terratools.hooks.collected import read_collected, write_collected
from terratools.hooks.data import HOOKS
from terratools.hooks.icons import load


class HookDataTests(unittest.TestCase):
    def test_both_phases_are_present(self):
        phases = {hook.phase for hook in HOOKS}
        self.assertEqual(phases, {"Pre-Hardmode", "Hardmode"})
        self.assertEqual(len([hook for hook in HOOKS if hook.phase == "Pre-Hardmode"]), 16)
        self.assertEqual(len([hook for hook in HOOKS if hook.phase == "Hardmode"]), 11)

    def test_reach_and_speed_can_be_sorted(self):
        by_reach = sorted(HOOKS, key=lambda hook: hook.reach)
        self.assertEqual(by_reach[0].name, "Web Slinger")
        self.assertEqual(by_reach[-1].name, "Static Hook")
        speeds = [hook.velocity for hook in HOOKS if hook.velocity is not None]
        self.assertEqual(max(speeds), 18)
        self.assertEqual(min(speeds), 8)

    def test_every_hook_has_a_sprite(self):
        for hook in HOOKS:
            image = load(hook.id)
            self.assertGreater(image.width, 0)
            self.assertGreater(image.height, 0)
            self.assertEqual(image.mode, "RGBA")

    def test_collected_roundtrip(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "hooks-collected.json"
            write_collected({"ivy", "lunar"}, path)
            self.assertEqual(read_collected(path), {"ivy", "lunar"})


if __name__ == "__main__":
    unittest.main()
