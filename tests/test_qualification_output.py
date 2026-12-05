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
from qualify_bun import MAX_JUNIT_BYTES, execute_step, read_junit, reserve_output


class QualificationOutputTests(unittest.TestCase):
    def test_project_regressions_use_the_qualified_bun_registrar(self):
        directory = Path(__file__).parent
        for source in sorted(directory.rglob("*.test.js")):
            with self.subTest(file=source.name):
                text = source.read_text(encoding="utf-8")
                self.assertRegex(text, r"""['"]bun:test['"]""")
                self.assertNotRegex(text, r"""['"]node:test['"]""")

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

    def test_junit_admission(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "generated.xml"
            path.write_text('<?xml version="1.0"?><testsuites><system-out>'
                            '<![CDATA[literal <!DOCTYPE example>]]></system-out></testsuites>')
            self.assertEqual(read_junit(path).findtext("system-out"), "literal <!DOCTYPE example>")
            for encoding in ("utf-8", "utf-16"):
                with self.subTest(encoding=encoding):
                    path.write_bytes('<!DOCTYPE testsuites><testsuites/>'.encode(encoding))
                    with self.assertRaisesRegex(ValueError, "DTD"):
                        read_junit(path)
            path.write_bytes(b" " * (MAX_JUNIT_BYTES + 1))
            with self.assertRaisesRegex(ValueError, "size limit"):
                read_junit(path)

    def test_dispatch_preserves_literal_paths_and_fixed_process_boundaries(self):
        with TemporaryDirectory() as tmp, patch("qualify_bun.subprocess.run") as launch:
            out = Path(tmp) / "output ; with $ characters"
            out.mkdir()
            binaries = Path(tmp) / "isolated tools"
            env = {"PATH": str(binaries)}
            report = {"steps": []}
            with self.assertRaisesRegex(ValueError, "Unknown"):
                execute_step("anything", out, binaries, env, report)
            launch.assert_not_called()
            launch.return_value.returncode = 0
            execute_step("bun-tests", out, binaries, env, report)
            args, opts = launch.call_args
            self.assertEqual(args[0], [str(binaries / "bun"), "test", "./tests", "--reporter=junit",
                                       "--reporter-outfile=" + str(out / "tests.xml")])
            self.assertIs(opts["shell"], False)
            self.assertEqual(opts["timeout"], 240)
            self.assertEqual(opts["env"], env)
            execute_step("python-tests", out, binaries, env, report)
            self.assertEqual(launch.call_args.args[0][0], str(binaries / "python"))
            launch.return_value.returncode = 1
            with self.assertRaisesRegex(RuntimeError, "endurance failed"):
                execute_step("endurance", out, binaries, env, report)
            self.assertEqual(report["steps"][-1]["exitCode"], 1)
            self.assertEqual(launch.call_args.kwargs["timeout"], 120)
