"""Detector and fishing-loop tests. No screen capture and no mouse."""

import unittest

import numpy as np

from terratools.fishing.detector import locate_bobber, render_preview, sample_color
from terratools.fishing.logic import Detection, Fisher, MotionTracker, TrackReading
from terratools.registry import filter_tools


def _feed(tracker, samples, dip=8.0, vanish=True, step=0.03):
    readings = []
    now = 0.0
    for sample in samples:
        detection = None
        if sample is not None:
            detection = Detection(10, float(sample), 5, int(sample), 8, 8, 64)
        readings.append(tracker.push(detection, now, dip, vanish))
        now += step
    return readings


def _none_reading():
    return TrackReading(None, None, None, False, None)


class MotionTests(unittest.TestCase):
    def test_dip_after_a_steady_rest(self):
        readings = _feed(MotionTracker(), [100] * 8 + [114])
        self.assertIsNone(readings[6].event)
        self.assertTrue(readings[6].stable)
        self.assertEqual(readings[-1].event, "dip")
        self.assertGreater(readings[-1].dy, 8)

    def test_small_jitter_is_not_a_bite(self):
        readings = _feed(MotionTracker(), [100, 102, 99, 101, 100, 103, 99, 101, 104])
        self.assertTrue(all(item.event is None for item in readings))

    def test_slow_drift_is_not_a_bite(self):
        readings = _feed(MotionTracker(), list(range(100, 130)))
        self.assertTrue(all(item.event is None for item in readings))

    def test_vanish_after_a_steady_lock(self):
        readings = _feed(MotionTracker(), [80] * 30 + [None] * 4)
        self.assertEqual(readings[-1].event, "vanish")

    def test_idle_bob_is_not_a_bite_but_a_dunk_is(self):
        wave = [100 + (4 if (i // 2) % 2 == 0 else -4) for i in range(20)]
        self.assertTrue(all(item.event is None for item in _feed(MotionTracker(), wave)))
        dunked = _feed(MotionTracker(), wave + [118])
        self.assertEqual(dunked[-1].event, "dip")

    def test_vanish_can_be_disabled(self):
        readings = _feed(MotionTracker(), [80] * 30 + [None] * 4, vanish=False)
        self.assertTrue(all(item.event is None for item in readings))

    def test_no_vanish_before_the_hook_is_steady(self):
        readings = _feed(MotionTracker(), [None] * 12)
        self.assertTrue(all(item.event is None for item in readings))


class FisherTests(unittest.TestCase):
    def test_start_without_a_hook_casts_once(self):
        fisher = Fisher(settle_s=1.0, reel_s=1.0, missed_cast_s=5.0)
        self.assertIn("Cast", fisher.start(0.0, bobber_ready=False))
        step = fisher.update(_none_reading(), (40, 50), 0.1)
        self.assertEqual(step.kind, "cast")
        self.assertEqual(step.click, (40, 50))
        self.assertEqual(fisher.casts, 1)
        again = fisher.update(_none_reading(), (40, 50), 0.2)
        self.assertIsNone(again.click)
        self.assertEqual(fisher.phase, "settling")

    def test_start_on_a_steady_hook_does_not_click_until_a_dip(self):
        fisher = Fisher()
        fisher.start(0.0, bobber_ready=True)
        waiting = fisher.update(_none_reading(), (3, 4), 0.2)
        self.assertIsNone(waiting.click)
        self.assertEqual(fisher.phase, "watching")
        bite = TrackReading(
            Detection(3, 20, 0, 16, 6, 8, 40),
            baseline_y=8,
            dy=12,
            stable=True,
            event="dip",
        )
        step = fisher.update(bite, (3, 4), 0.4)
        self.assertEqual(step.kind, "reel")
        self.assertEqual(fisher.bites, 1)
        self.assertEqual(fisher.phase, "reeling")
        held = fisher.update(bite, (3, 4), 0.6)
        self.assertIsNone(held.click)

    def test_missed_cast_tries_again(self):
        fisher = Fisher(settle_s=1.0, reel_s=1.0, missed_cast_s=5.0)
        fisher.start(0.0, bobber_ready=False)
        fisher.update(_none_reading(), (9, 9), 0.0)
        reset = fisher.update(_none_reading(), (9, 9), 1.1)
        self.assertTrue(reset.reset_tracker)
        missed = fisher.update(_none_reading(), (9, 9), 6.2)
        self.assertEqual(missed.kind, "miss")
        self.assertEqual(fisher.phase, "cast")
        recast = fisher.update(_none_reading(), (9, 9), 6.3)
        self.assertEqual(recast.kind, "cast")
        self.assertEqual(fisher.casts, 2)

    def test_a_seen_hook_is_not_recast_on_a_timer(self):
        fisher = Fisher(settle_s=0.5, reel_s=1.0, missed_cast_s=2.0)
        fisher.start(0.0, bobber_ready=False)
        fisher.update(_none_reading(), (1, 1), 0.0)
        fisher.update(_none_reading(), (1, 1), 0.6)
        seen = TrackReading(Detection(4, 10, 0, 8, 6, 6, 30), 10, 0, False, None)
        fisher.update(seen, (1, 1), 0.8)
        later = fisher.update(_none_reading(), (1, 1), 6.0)
        self.assertNotEqual(later.kind, "miss")
        self.assertEqual(fisher.phase, "watching")


class DetectorTests(unittest.TestCase):
    def test_finds_the_red_blob(self):
        frame = np.zeros((80, 100, 3), dtype=np.uint8)
        frame[30:42, 40:52] = (40, 40, 220)
        found = locate_bobber(frame, (40, 40, 220), 20)
        self.assertIsNotNone(found)
        self.assertAlmostEqual(found.cx, 45.5, delta=2)
        self.assertAlmostEqual(found.cy, 35.5, delta=2)

    def test_ignores_a_far_blob_while_tracking(self):
        frame = np.zeros((200, 220, 3), dtype=np.uint8)
        frame[20:32, 20:32] = (30, 30, 210)
        frame[160:172, 170:182] = (30, 30, 210)
        found = locate_bobber(frame, (30, 30, 210), 24, previous=(26, 26))
        self.assertIsNotNone(found)
        self.assertLess(found.cx, 50)
        self.assertLess(found.cy, 50)

    def test_empty_frame_when_nothing_matches(self):
        frame = np.zeros((40, 40, 3), dtype=np.uint8)
        self.assertIsNone(locate_bobber(frame, (0, 0, 200), 10))

    def test_preview_keeps_the_frame_size(self):
        frame = np.zeros((50, 60, 3), dtype=np.uint8)
        image = render_preview(frame, None, [], None, False)
        self.assertEqual(image.shape, frame.shape)

    def test_sample_averages_a_patch(self):
        frame = np.zeros((20, 20, 3), dtype=np.uint8)
        frame[8:13, 8:13] = (10, 20, 200)
        color = sample_color(frame, 10, 10, radius=1)
        self.assertEqual(color, (10, 20, 200))


class CatalogTests(unittest.TestCase):
    def test_search_and_filter(self):
        self.assertEqual(
            [tool.id for tool in filter_tools("", "All")],
            ["fishing", "housing", "hooks", "consumables"],
        )
        self.assertEqual(filter_tools("zzz", "All"), [])
        self.assertEqual(filter_tools("hook", "Automation")[0].id, "fishing")
        self.assertEqual(filter_tools("", "Building"), [])


if __name__ == "__main__":
    unittest.main()
