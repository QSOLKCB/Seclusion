"""Concurrent qualification runs must retain distinct, attributable evidence."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from qualify_bun import reserve_output


class QualificationOutputTests(unittest.TestCase):
    def test_simultaneous_empty_observations_have_one_owner(self):
        with TemporaryDirectory() as tmp:
            out = Path(tmp)
            both_checked = Barrier(2)
            listing = Path.iterdir

            def observe_before_creation(path):
                seen = list(listing(path))
                both_checked.wait(timeout=5)
                return iter(seen)

            def claim(owner):
                try:
                    reserve_output(out, {"owner": owner, "status": "running"})
                except FileExistsError:
                    return None
                return owner

            with patch.object(Path, "iterdir", observe_before_creation):
                with ThreadPoolExecutor(max_workers=2) as pool:
                    outcomes = list(pool.map(claim, ["first", "second"]))

            self.assertEqual(outcomes.count(None), 1)
            winner = next(owner for owner in outcomes if owner)
            self.assertEqual(json.loads((out / "manifest.json").read_text()),
                             {"owner": winner, "status": "running"})

    def test_preexisting_evidence_is_preserved(self):
        with TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "prior.log").write_bytes(b"previous attempt")
            with self.assertRaises(ValueError):
                reserve_output(out, {"status": "running"})
            self.assertEqual(list(out.iterdir()), [out / "prior.log"])
            self.assertEqual((out / "prior.log").read_bytes(), b"previous attempt")
