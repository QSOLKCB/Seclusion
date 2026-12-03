"""Run and seal exact-checkout lab evidence. No network at runtime."""
import argparse
import hashlib
import json
import os
import platform
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()
def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            h.update(block)
    return h.hexdigest()
def inventory(out):
    result = []
    for path in sorted(out.rglob("*")):
        if path.is_symlink():
            raise ValueError("Evidence symlink")
        if path.is_file() and path != out / "manifest.json":
            result.append({"path": path.relative_to(out).as_posix(), "bytes": path.stat().st_size, "sha256": digest(path)})
    return result
def clean():
    # Ignored evidence is allowed; untracked source/tests are not.
    return not git("status", "--porcelain", "--untracked-files=all")
def identity():
    return {"commit": git("rev-parse", "HEAD"), "tree": git("rev-parse", "HEAD^{tree}")}
parser = argparse.ArgumentParser()
parser.add_argument("--backend", choices=["swiftshader", "native"], default="swiftshader")
parser.add_argument("--out", type=Path, required=True)
parser.add_argument("--expected-head")
parser.add_argument("--verify", action="store_true")
args = parser.parse_args()
out = args.out.resolve()
if args.verify:
    receipt = json.loads((out / "manifest.json").read_text())
    if not clean() or receipt["identity"] != identity() or receipt["files"] != inventory(out):
        raise SystemExit("Evidence identity or bytes differ")
    print("Manifest matches checkout and recorded evidence bytes; status:", receipt["status"])
    raise SystemExit(0 if receipt["status"] == "pass" else 1)
source = identity()
if args.expected_head and source["commit"] != args.expected_head:
    raise SystemExit("Unexpected exact head")
if not clean():
    raise SystemExit("Checkout is dirty (tracked or nonignored untracked files)")
if out.exists() and any(out.iterdir()):
    raise SystemExit("Evidence destination is not empty")
out.mkdir(parents=True, exist_ok=True)
report = {"format": "seclusion.containment.manifest.v1", "identity": source,
          "backendRequested": args.backend, "platform": platform.platform(),
          "python": sys.version, "status": "running", "steps": [],
          "independentReview": "not run by harness", "ownerAcceptance": "not run by harness",
          "nativePerformanceTarget": "not a pass/fail gate"}
env = dict(os.environ, SECLUSION_LAB_OUT=str(out))
def execute(name, argv, timeout):
    start = time.monotonic()
    row = {"name": name, "argv": argv, "status": "running"}
    report["steps"].append(row)
    try:
        with (out / (name + ".log")).open("wb") as log:
            result = subprocess.run(argv, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=timeout)
        row.update(exitCode=result.returncode, status="pass" if result.returncode == 0 else "fail")
        if result.returncode:
            # Retain the full log in the artifact and expose its tail in Actions.
            with (out / (name + ".log")).open("rb") as log:
                log.seek(max(0, (out / (name + ".log")).stat().st_size - 8192))
                print(log.read().decode("utf-8", errors="replace"), flush=True)
            raise RuntimeError(name + " failed; see log")
    except Exception as error:
        row.update(status="fail", error=repr(error))
        raise
    finally:
        row["elapsedSeconds"] = time.monotonic() - start
try:
    execute("vendor", [sys.executable, "scripts/verify_vendor.py"], 30)
    execute("node-tests", ["node", "--test", *[str(p.relative_to(ROOT)) for p in sorted((ROOT / "tests").glob("*.test.js"))]], 240)
    execute("endurance", ["node", "scripts/containment_endurance.mjs"], 120)
    execute("render", [sys.executable, "scripts/containment_render.py", "--backend", args.backend, "--out", str(out)], 240)
    for filename in ("endurance.json", "render.json"):
        if json.loads((out / filename).read_text())["status"] != "pass":
            raise RuntimeError(filename + " did not report pass")
    if identity() != source or not clean():
        raise RuntimeError("Source changed during evidence run")
    report["status"] = "pass"
except Exception as error:
    report.update(status="fail", error=repr(error))
    raise
finally:
    report["files"] = inventory(out)
    (out / "manifest.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("Evidence manifest:", out / "manifest.json", report["status"])
