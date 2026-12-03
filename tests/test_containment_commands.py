"""Regression tests for the lab subprocess allowlist."""
import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from containment_commands import ROOT, python_alias, run_step

class CommandBoundaryTests(unittest.TestCase):
    def test_unknown_steps_and_backend_never_launch(self):
        with patch("containment_commands.subprocess.run") as launch:
            for name, backend in (("sh", "native"), ("node-tests", "native"), ("render; echo bad", "native"),
                                  ("render", "native; echo bad"), ("vendor", "--help")):
                with self.assertRaises(ValueError):
                    run_step(name, backend, ROOT, io.BytesIO(), {})
            launch.assert_not_called()

    def test_fixed_commands_and_literal_output_operand(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "space ; literal $name"
            expected = {
                "vendor": (["scripts/verify_vendor.py"], 30),
                "bun-tests": (["test", *["./" + p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "tests").glob("*.test.js"))]], 240),
                "endurance": (["run", "scripts/containment_endurance.mjs"], 120),
                "render": (["scripts/containment_render.py", "--backend", "native", "--out", str(out.resolve())], 240),
            }
            for alias in ("python", "python3"):
                for name, (tail, timeout) in expected.items():
                    with self.subTest(alias=alias, name=name), \
                         patch("containment_commands.python_alias", return_value=(alias, Path(sys.executable).parent)), \
                         patch("containment_commands.subprocess.run") as launch:
                        row, log = {}, io.BytesIO()
                        run_step(name, "native", out, log, row)
                        actual, = launch.call_args.args
                        program = alias if name in ("vendor", "render") else "bun"
                        self.assertEqual(actual, [program, *tail])
                        self.assertEqual(row["argv"], actual)
                        self.assertEqual(row["timeoutSeconds"], timeout)
                        kw = launch.call_args.kwargs
                        self.assertIs(kw["shell"], False)
                        self.assertEqual(kw["cwd"], ROOT)
                        self.assertEqual(kw["timeout"], timeout)
                        self.assertIs(kw["stdout"], log)
                        self.assertEqual(kw["stderr"], subprocess.STDOUT)
                        self.assertEqual(kw["env"]["SECLUSION_LAB_OUT"], str(out.resolve()))
                        if name in ("vendor", "render"):
                            self.assertEqual(kw["env"]["PATH"].split(os.pathsep)[0], str(Path(sys.executable).parent))

    def test_interpreter_alias_preserves_active_environment(self):
        alias, parent = python_alias()
        self.assertEqual(parent, Path(sys.executable).absolute().parent)
        self.assertTrue(os.path.samefile(parent / alias, sys.executable))

    def test_unrelated_python_alias_is_rejected(self):
        with patch("containment_commands.shutil.which", return_value=str(Path(sys.executable).parent / "python")), \
             patch("containment_commands.os.path.samefile", return_value=False):
            with self.assertRaises(RuntimeError):
                python_alias()

    def test_empty_inventory_never_launches_unbounded_discovery(self):
        with patch("containment_commands.Path.glob", return_value=[]), \
             patch("containment_commands.subprocess.run") as launch:
            with self.assertRaisesRegex(ValueError, "No admitted"):
                run_step("bun-tests", "native", ROOT, io.BytesIO(), {})
            launch.assert_not_called()

if __name__ == "__main__":
    unittest.main()
