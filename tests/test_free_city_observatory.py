"""Runtime identity and backend admission for resumable Chromium measurements."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from free_city_observatory import RESUME_FIELDS, verify_renderer, verify_resume


class ObservatoryIdentityTests(unittest.TestCase):
    def test_actual_hardware_is_required_for_native_observations(self):
        for reported in (None, '', 'ANGLE', 'software rasterizer', 'AMD llvmpipe',
                         'Google Vulkan SwiftShader', 'Microsoft Basic Render Driver'):
            with self.subTest(renderer=reported), self.assertRaises(ValueError):
                verify_renderer('native', reported)
        self.assertEqual(verify_renderer('software', 'Vulkan SwiftShader'), 'software SwiftShader')
        renderer = 'ANGLE (NVIDIA, Vulkan 1.4 (NVIDIA GeForce RTX 5060 Ti), NVIDIA)'
        self.assertEqual(verify_renderer('native', renderer), 'hardware-reported')
        with self.assertRaises(ValueError):
            verify_renderer('software', renderer)

    def test_resume_refuses_other_source_driver_flags_or_device(self):
        current = dict.fromkeys(RESUME_FIELDS, 'original')
        for field in ('head', 'tree', 'scriptSha256', 'browserHarnessSha256',
                      'launchFlags', 'cleanSource', 'source', 'configuration'):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, field):
                verify_resume({**current, field: 'different'}, current, RESUME_FIELDS)
        gpu = {'renderer': 'NVIDIA', 'devices': [{'driverVersion': 'A'}]}
        live = {'browser': '141', 'gpu': gpu, 'fixtures': {'city': 'digest'}}
        verify_resume(live, live, live)
        for changed in ({}, {**live, 'browser': '142'}, {**live, 'gpu': {**gpu, 'devices': []}},
                        {**live, 'fixtures': {'city': 'other'}}):
            with self.subTest(previous=changed), self.assertRaises(ValueError):
                verify_resume(changed, live, live)
