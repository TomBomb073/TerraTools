"""Saved interface scale. No window."""

import tempfile
import unittest
from pathlib import Path

from terratools.ui_scale import apply, clamp_percent, read_percent, write_percent


class ScaleTests(unittest.TestCase):
    def test_roundtrip_and_clamp(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "ui-scale.json"
            self.assertEqual(read_percent(path), 100)
            self.assertEqual(write_percent(125, path), 125)
            self.assertEqual(read_percent(path), 125)
            self.assertEqual(write_percent(12, path), 80)
            self.assertEqual(write_percent(190, path), 150)

    def test_steps_land_on_five(self):
        self.assertEqual(clamp_percent(102), 100)
        self.assertEqual(clamp_percent(103), 105)

    def test_apply_notifies_and_scales_widgets(self):
        seen = []
        from terratools import ui_scale

        ui_scale.add_listener(seen.append)
        try:
            apply(120, save=False)
            self.assertEqual(seen, [120])
            self.assertEqual(ui_scale.current_percent(), 120)
            self.assertAlmostEqual(ui_scale.current_factor(), 1.2)
        finally:
            ui_scale.remove_listener(seen.append)
            apply(100, save=False)


if __name__ == "__main__":
    unittest.main()
