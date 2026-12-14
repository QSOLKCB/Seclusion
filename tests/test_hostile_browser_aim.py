"""Regression for Hostile City's fixed-tick browser aiming controller."""
import math
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, call

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from hostile_browser import aim_stick_fraction, observed_aim_pulse, dispatch_combat, walk_route, fly_horizontal, WalkProgress, clear_target_ray, direction_for, next_shot_ray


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


class HostileBrowserMovementTests(unittest.TestCase):
    def test_flight_reacquires_pad_after_braking_overshoot(self):
        pad = [5, -23.4]
        driver = Mock()
        fly_horizontal(pad, until=driver.until)
        arrived, pilot, timeout, _ = driver.until.call_args.args
        self.assertEqual(timeout, 180)
        moving = dict(x='4.9', z='-23.4', airYaw='-1.57', speed='12')
        self.assertFalse(arrived(moving))
        self.assertEqual(pilot(moving), ['Space'])

        # Pages job 151278752529 descended here and hit the roof.
        drift = dict(x='6.123232', z='-22.948214', airYaw='-2.205', speed='0')
        self.assertFalse(arrived(drift))
        self.assertIn('d', pilot(drift))
        aligned = dict(drift, airYaw=str(math.atan2(1.123232, .451786)))
        self.assertEqual(pilot(aligned), ['w'])
        self.assertTrue(arrived(dict(moving, speed='0')))

    def test_stopped_shuttle_must_clear_the_garage_wall(self):
        driver = Mock()
        fly_horizontal([5, -23.4], until=driver.until)
        arrived = driver.until.call_args.args[0]
        # The wall starts at x=7 and contact with the 1.45 m hull is inclusive.
        self.assertFalse(arrived(dict(x='5.55', z='-23.4', speed='0')))
        self.assertTrue(arrived(dict(x='5.4', z='-23.4', speed='0')))

    def test_intermediate_turns_are_reached_more_precisely_than_destination(self):
        target = [3.2, 24]
        for path in ([target], [[2.6, 21.7], [3.2, 22], target]):
            with self.subTest(path=path):
                driver = Mock()
                driver.foot_path.return_value = path
                driver.walk_direct.return_value = True
                walk_route(target, fight=driver.fight, foot_path=driver.foot_path,
                           walk_direct=driver.walk_direct, mark=driver.mark,
                           controller_failure=driver.controller_failure)
                expected = ([call.walk_direct(target, .55)] if len(path) == 1 else
                            [call.walk_direct(path[0], .2), call.walk_direct(path[1], .2),
                             call.walk_direct(target, .55)])
                self.assertEqual(driver.mock_calls, [call.fight(), call.foot_path(target), *expected])

    def test_failed_turn_replans_without_skipping_to_destination(self):
        target, turn, replacement = [3.2, 24], [2.6, 21.7], [3.2, 22]
        driver = Mock()
        driver.foot_path.side_effect = [[turn, target], [replacement, target]]
        driver.walk_direct.side_effect = [False, True, True]
        walk_route(target, fight=driver.fight, foot_path=driver.foot_path,
                   walk_direct=driver.walk_direct, mark=driver.mark,
                   controller_failure=driver.controller_failure)
        self.assertEqual(driver.mock_calls, [
            call.fight(), call.foot_path(target), call.walk_direct(turn, .2),
            call.mark('Replan foot route', target=target, attempt=1),
            call.foot_path(target), call.walk_direct(replacement, .2),
            call.walk_direct(target, .55)])

    def test_route_failure_is_bounded_to_four_attempts(self):
        target, turn = [3.2, 24], [2.6, 21.7]
        driver = Mock()
        driver.foot_path.return_value = [turn, target]
        driver.walk_direct.return_value = False
        driver.controller_failure.side_effect = RuntimeError('route exhausted')
        with self.assertRaisesRegex(RuntimeError, 'route exhausted'):
            walk_route(target, fight=driver.fight, foot_path=driver.foot_path,
                       walk_direct=driver.walk_direct, mark=driver.mark,
                       controller_failure=driver.controller_failure)
        expected = [call.fight()]
        for attempt in range(1, 5):
            expected.extend([call.foot_path(target), call.walk_direct(turn, .2),
                             call.mark('Replan foot route', target=target, attempt=attempt)])
        expected.append(call.controller_failure('Walk route exhausted '+str(target)))
        self.assertEqual(driver.mock_calls, expected)

    def test_empty_combat_probe_preserves_held_movement(self):
        held = {"w"}
        state = {"tick": "24466", "mode": "ground"}
        engage = Mock(side_effect=lambda *_: held.clear())
        for _ in range(100):
            self.assertFalse(dispatch_combat(state, lambda _: [], engage))
        self.assertEqual(held, {"w"})
        engage.assert_not_called()
        targets = [object()]
        self.assertTrue(dispatch_combat(state, lambda _: targets, engage))
        engage.assert_called_once_with(state, targets)
        self.assertEqual(held, set())

    def test_long_walk_uses_simulated_progress_not_fixed_wall_duration(self):
        walk = WalkProgress(212, 100)
        for tick in range(160, 2921, 60):
            distance = max(0, 212 - (tick - 100) * 4.5 / 60)
            self.assertTrue(walk.observe(distance, tick))
        self.assertGreater(walk.budget, 2820)
        self.assertGreater(walk.used, 0)

    def test_stall_rejected_and_combat_ticks_not_charged(self):
        walk = WalkProgress(57.5, 24466)
        self.assertTrue(walk.observe(57.5, 24586))
        walk.resume(25000)
        self.assertTrue(walk.observe(57.5, 25120))
        self.assertFalse(walk.observe(57.5, 25121))

    def test_progress_cannot_extend_total_movement_budget(self):
        walk = WalkProgress(10, 0)
        for tick in range(60, walk.budget, 60):
            self.assertTrue(walk.observe(10 - tick / 100, tick))
        self.assertFalse(walk.observe(-10, walk.budget + 1))


class HostileBrowserOcclusionTests(unittest.TestCase):
    def test_recorded_guardian_wall_blocks_actual_ray_not_center(self):
        # Exact-head 2cfcc138 replay, shot 5 at tick 6271. All 56
        # guardian shots missed; a real partition intercepted them first.
        origin = [175.445604, 1.59, 168.611039]
        body = {'id': 'breaker-guardian',
                'min': [172.53333333333333, 0, 182.25],
                'max': [174.13333333333335, 2.3, 183.75]}
        wall = {'min': [175.03333333333333, 0, 171.8],
                'max': [182.29999999999998, 3.6, 172.2]}
        d = {'mode': 'ground', 'shots': '4', 'yaw': '3.019672653', 'pitch': '0'}
        ray, limit = next_shot_ray(d)
        self.assertEqual(limit, 55)
        self.assertTrue(clear_target_ray(origin, ray, body, [], [body], limit))
        self.assertFalse(clear_target_ray(origin, ray, body, [wall], [body], limit))
        delta = [173.33333333333334-origin[0], 1.15-origin[1], 183-origin[2]]
        center = direction_for(math.atan2(-delta[0], -delta[2]),
                               math.asin(delta[1]/math.sqrt(sum(v*v for v in delta))))
        self.assertTrue(clear_target_ray(origin, center, body, [wall], [body], limit))

    def test_nearer_actor_and_tied_wall_are_not_clear_shots(self):
        target = {'id': 'target', 'min': [-1,-1,5], 'max': [1,1,6]}
        other = {'id': 'other', 'min': [-1,-1,2], 'max': [1,1,3]}
        origin, ray = [0,0,0], [0,0,1]
        self.assertFalse(clear_target_ray(origin, ray, target, [], [target,other], 10))
        self.assertFalse(clear_target_ray(origin, ray, target, [target], [target], 10))
        self.assertFalse(clear_target_ray(origin, ray, target, [], [target], 5))
        self.assertTrue(clear_target_ray(origin, ray, target, [], [target], 10))

    def test_shot_spread_matches_recorded_engine_angles(self):
        d = {'mode': 'ground', 'shots': '4', 'yaw': '3.019672653', 'pitch': '0'}
        ray, _ = next_shot_ray(d)
        expected = direction_for(3.0219432412352942, .001423529411764706)
        for actual, wanted in zip(ray, expected):
            self.assertAlmostEqual(actual, wanted, places=12)
