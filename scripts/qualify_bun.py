"""BUN-001: exact inventory, semantic parity and isolated executable-path evidence.

Uses installed tools only. Node/npm are absent from the child's PATH; this is
executable-path isolation, not a filesystem sandbox or an uninstall.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "4518ddb69209004ec83a8e7d210a4874b1c1e7fa"

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def reconcile(junit):
    expected = []
    preserved = []
    files = git("ls-tree", "-r", "--name-only", BASE, "tests/").splitlines()
    for name in files:
        if not name.endswith(".test.js"):
            continue
        original = subprocess.check_output(["git", "show", BASE + ":" + name], cwd=ROOT)
        current = (ROOT / name).read_bytes()
        old_import = b"import test from 'node:test';\n"
        new_import = b"import {test} from 'bun:test';\n"
        if not original.startswith(old_import) or current != new_import + original[len(old_import):]:
            raise ValueError("Original regression body changed: " + name)
        names = re.findall(r"^test\('([^']+)'", original.decode(), re.M)
        expected.extend((name, value) for value in names)
        preserved.append({"file": name, "tests": names,
                          "bodySha256": hashlib.sha256(original[len(old_import):]).hexdigest()})
    report = ET.parse(junit).getroot()
    actual = []
    for suite in report.findall("testsuite"):
        for case in suite.findall("testcase"):
            if list(case):
                raise ValueError("Failed, skipped or incomplete test: " + case.attrib["name"])
            actual.append((suite.attrib["file"], case.attrib["name"]))
    extras = [("tests/bun-runtime.test.js", "Bun strict compatibility assertions reject coercion, changed shape and missing exceptions")]
    if Counter(actual) != Counter(expected + extras) or len(expected) != 81:
        raise ValueError("Executed test inventory mismatch")
    for attr in ("failures", "skipped"):
        if report.attrib.get(attr) != "0":
            raise ValueError("Nonpassing JUnit summary")
    if int(report.attrib["tests"]) != len(actual):
        raise ValueError("JUnit count mismatch")
    return {"originalTests": len(expected), "executedTests": len(actual),
            "originalBodiesPreserved": preserved, "additionalTests": extras}

def compare(baseline, candidate):
    register = json.loads((ROOT / "docs/BUN-001-baseline.json").read_text())
    if register["source"]["commit"] != BASE or register["source"]["status"]:
        raise ValueError("Invalid baseline identity")
    for entry in register["files"]:
        if digest(baseline / entry["path"]) != entry["sha256"]:
            raise ValueError("Baseline bytes changed: " + entry["path"])
    fixture = register["supplementalFixture"]
    if digest(ROOT / fixture["path"]) != fixture["sha256"]:
        raise ValueError("Supplemental fixture changed")
    observations = []
    for name, old_format, new_format in (
        ("machine-score.json", "seclusion.music-evidence.v1", "seclusion.music-evidence.v2"),
        ("containment/endurance.json", "seclusion.containment.endurance.v1", "seclusion.containment.endurance.v2"),
        ("runtime-semantics.json", "seclusion.runtime-semantics.v1", "seclusion.runtime-semantics.v1"),
    ):
        a, b = (json.loads((folder / name).read_text()) for folder in (baseline, candidate))
        if a.pop("format") != old_format or b.pop("format") != new_format:
            raise ValueError("Unexpected evidence format: " + name)
        if name != "runtime-semantics.json":
            if a.pop("node") != "v22.18.0":
                raise ValueError("Unexpected original runtime")
            runtime = b.pop("runtime")
            if runtime["name"] != "Bun" or runtime["version"] != "1.4.5" or runtime["engine"] != "JavaScriptCore":
                raise ValueError("Unexpected candidate runtime")
        if name == "containment/endurance.json":
            if a["status"] != "pass" or b["status"] != "pass":
                raise ValueError("Nonpassing endurance")
            for case in a["cases"] + b["cases"]:
                case.pop("elapsedMs")
        if a != b:
            raise ValueError("Semantic evidence differs: " + name)
        observations.append({"file": name, "result": "equal",
                             "baselineSha256": digest(baseline / name),
                             "candidateSha256": digest(candidate / name)})
    return observations

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--baseline", required=True, type=Path)
    parser.add_argument("--expected-head", required=True)
    parser.add_argument("--allow-dirty", action="store_true", help="Exploration only, recorded explicitly")
    args = parser.parse_args()
    out, baseline = args.out.resolve(), args.baseline.resolve()
    source = {"commit": git("rev-parse", "HEAD"), "tree": git("rev-parse", "HEAD^{tree}"),
              "worktreeStatus": git("status", "--porcelain", "--untracked-files=all")}
    if source["commit"] != args.expected_head or (source["worktreeStatus"] and not args.allow_dirty):
        raise ValueError("Unexpected HEAD or dirty checkout")
    if out.exists() and any(out.iterdir()):
        raise ValueError("Evidence destination must be empty")
    out.mkdir(parents=True, exist_ok=True)
    report = {"format": "seclusion.bun-qualification.v1", "repository": "QSOLKCB/Seclusion",
              "milestone": "BUN-001", "source": source, "status": "running", "steps": [],
              "isolation": "PATH contains only Bun and active Python aliases; filesystem not isolated",
              "browserQualification": "separate Chromium gate", "baselineCommit": BASE}
    try:
        bun = shutil.which("bun")
        if not bun:
            raise ValueError("Bun is not installed")
        with tempfile.TemporaryDirectory(prefix="seclusion-bun-path-") as temporary:
            binaries = Path(temporary)
            for alias, target in (("bun", bun), ("python", sys.executable), ("python3", sys.executable)):
                (binaries / alias).symlink_to(Path(target).absolute())
            env = dict(os.environ, PATH=str(binaries))
            if shutil.which("node", path=env["PATH"]) or shutil.which("npm", path=env["PATH"]):
                raise ValueError("Node/npm unexpectedly available")
            report["nodeAvailableOnPath"] = report["npmAvailableOnPath"] = False
            def execute(name, argv, timeout=240, additions=None):
                row = {"name": name, "argv": argv, "timeoutSeconds": timeout}
                report["steps"].append(row)
                with (out / (name + ".log")).open("wb") as log:
                    result = subprocess.run(argv, cwd=ROOT, env=dict(env, **(additions or {})),
                                            stdout=log, stderr=subprocess.STDOUT, timeout=timeout, shell=False)
                row["exitCode"] = result.returncode
                if result.returncode:
                    raise RuntimeError(name + " failed; retained log")
            version = subprocess.check_output(["bun", "--version"], env=env, text=True).strip()
            if version != (ROOT / ".bun-version").read_text().strip():
                raise ValueError("Bun pin mismatch")
            report["runtime"] = {"name": "Bun", "version": version, "engine": "JavaScriptCore"}
            execute("bun-tests", ["bun", "test", "./tests", "--reporter=junit", "--reporter-outfile=" + str(out / "tests.xml")])
            report["inventory"] = reconcile(out / "tests.xml")
            execute("music", ["bun", "run", "scripts/music_receipt.mjs"])
            shutil.copyfile(ROOT / ".evidence/machine-score.json", out / "machine-score.json")
            execute("endurance", ["bun", "run", "scripts/containment_endurance.mjs"], 120,
                    {"SECLUSION_LAB_OUT": str(out / "containment")})
            execute("runtime-semantics", ["bun", "run", "scripts/runtime_semantics.mjs"])
            shutil.copyfile(out / "runtime-semantics.log", out / "runtime-semantics.json")
            execute("python-tests", ["python", "-m", "unittest", "discover", "-s", "tests"])
            report["comparisons"] = compare(baseline, out)
        if source != {"commit": git("rev-parse", "HEAD"), "tree": git("rev-parse", "HEAD^{tree}"),
                      "worktreeStatus": git("status", "--porcelain", "--untracked-files=all")}:
            raise ValueError("Source changed during qualification")
        report["status"] = "pass"
    except Exception as error:
        report.update(status="fail", error=str(error))
        raise
    finally:
        report["files"] = [{"path": p.relative_to(out).as_posix(), "sha256": digest(p)}
                           for p in sorted(out.rglob("*")) if p.is_file() and p.name != "manifest.json"]
        (out / "manifest.json").write_text(json.dumps(report, indent=2) + "\n")
        print(out / "manifest.json", report["status"])

if __name__ == "__main__":
    main()
