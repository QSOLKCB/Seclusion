"""Regression for Hostile City's fixed-tick browser aiming controller."""
import math
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from hostile_browser import aim_stick_fraction, observed_aim_pulse


class HostileBrowserAimTests(unittest.TestCase):
    def test_input_stays_held_until_authoritative_angle_changes(self):
        page = Mock()
        page.locator.return_value.get_attribute.return_value = "706"
        events = []
        held = False

        def begin():
            nonlocal held
            held = True
            events.append("down")

        def end():
            nonlocal held
            held = False
            events.append("up")

        def wait(predicate, *, arg, timeout):
            self.assertEqual(timeout, 10000)
            if isinstance(arg, list):
                self.assertTrue(held)
                self.assertEqual(arg, ["yaw", .96])
                self.assertIn("dataset[axis]", predicate)
                # Model delayed/batched frames: no angle change at first.
                events.extend(["idle-frame", "idle-frame", "changed-frame"])
            else:
                self.assertFalse(held)
                self.assertEqual(arg, 706)
                events.append("post-release-tick")

        page.wait_for_function.side_effect = wait
        observed_aim_pulse(page, "yaw", .96, begin, end)
        self.assertEqual(events, ["down", "idle-frame", "idle-frame",
                                  "changed-frame", "up", "post-release-tick"])

    def test_timeout_releases_native_input_and_does_not_continue(self):
        page = Mock()
        page.wait_for_function.side_effect = TimeoutError("no admitted movement")
        begin, end = Mock(), Mock()
        with self.assertRaises(TimeoutError):
            observed_aim_pulse(page, "pitch", 0, begin, end)
        begin.assert_called_once_with()
        end.assert_called_once_with()
        page.wait_for_function.assert_called_once()
        page.locator.assert_not_called()

    def test_fine_look_uses_real_deadzone_and_bounded_command_units(self):
        for scale in (32, 24):
            for error in (-.24, -.12, -.03, -.001, .001, .03, .12, .24):
                with self.subTest(scale=scale, error=error):
                    fraction = aim_stick_fraction(error, scale)
                    self.assertGreater(abs(fraction), .2)
                    self.assertLess(abs(fraction), 1)
                    self.assertLess(fraction * error, 0)
                    # Mirror the existing Input analog mapping and command
                    # rounding, not an artificial enlarged target or hit box.
                    units = round(-scale * math.copysign(
                        (abs(fraction) - .2) / .8, fraction))
                    self.assertEqual(math.copysign(1, units), math.copysign(1, error))
                    self.assertGreaterEqual(abs(units), 1)
                    self.assertLessEqual(abs(units), 4)
                    self.assertLessEqual(abs(units * .004 * 6), .096)
