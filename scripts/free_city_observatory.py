"""Versioned Free City Chromium observations; retain raw samples and failures.

Existing pinned tool environment:
  uv run --no-project --with playwright==1.56.0 python scripts/free_city_observatory.py
Native Vulkan example (use --backend native alone for the system default):
  uv run --no-project --with playwright==1.56.0 python scripts/free_city_observatory.py --backend native --native-vulkan

The native option does not certify the owner's GPU baseline. Read the observed
renderer, sample configuration and raw distributions before drawing conclusions.
"""
import argparse
import base64
import hashlib
import importlib.metadata
import json
import math
import os
import platform
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def runtime_identity(root):
    paths = [root / "index.html", root / "style.css"]
    for directory in ("src", "vendor", "lab"):
        paths.extend(p for p in (root / directory).rglob("*") if p.is_file())
    files = [{"path": p.relative_to(root).as_posix(), "sha256": sha(p.read_bytes())}
             for p in sorted(paths)]
    return {"sha256": sha(json.dumps(files, sort_keys=True).encode()), "files": files}


def distribution(values):
    ordered = sorted(values)
    return {key: ordered[math.ceil(len(ordered) * quantile) - 1]
            for key, quantile in (("median", .5), ("p95", .95), ("p99", .99), ("worst", 1))}


def verify_renderer(requested, renderer):
    name = (renderer or "").lower()
    if requested == "software" and "swiftshader" in name:
        return "software SwiftShader"
    software = re.search(r"swiftshader|llvmpipe|softpipe|software|lavapipe|basic render|\bwarp\b", name)
    hardware = re.search(r"nvidia|radeon|amd|intel|apple|adreno|mali|powervr", name)
    if requested == "native" and hardware and not software:
        return "hardware-reported"
    raise ValueError(f"Requested {requested} renderer, observed {renderer!r}")


RESUME_FIELDS = (
    "format", "repository", "workload", "head", "tree", "cleanSource", "source",
    "servedMatchesWorktree", "scriptSha256", "browserHarnessSha256", "platform",
    "python", "playwright", "configuration", "requestedBackend", "launchFlags",
)


def verify_resume(previous, current, fields):
    for key in fields:
        if key not in previous or previous[key] != current[key]:
            raise ValueError(f"Resume identity changed or is missing: {key}")


def main():
    import city_browser
    from city_browser import campaign_browser

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / ".evidence" / "free-city-observatory")
    parser.add_argument("--backend", choices=("software", "native"), default="software")
    parser.add_argument("--native-vulkan", action="store_true", help="request headless ANGLE Vulkan on the native GPU")
    parser.add_argument("--widths", type=int, choices=(960, 1920), nargs="+", default=[960, 1920])
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--warmup", type=int, default=8)
    parser.add_argument("--dpr", type=float, choices=(1, 1.25, 2, 3), default=1)
    parser.add_argument("--profile", choices=("low", "enhanced"), default="enhanced")
    parser.add_argument("--resume", action="store_true", help="resume only interrupted rows against identical frozen runtime/configuration")
    args = parser.parse_args()
    if not 12 <= args.samples <= 120 or not 4 <= args.warmup <= 32:
        parser.error("samples must be 12..120 and warmup 4..32")
    if args.native_vulkan and args.backend != "native":
        parser.error("--native-vulkan requires --backend native")
    args.out.mkdir(parents=True, exist_ok=True)
    receipt = args.out / "observatory.json"
    if receipt.exists() and not args.resume:
        parser.error("output already contains a receipt; choose a new directory to preserve prior observations")
    if args.resume and not receipt.exists():
        parser.error("resume requires an existing interrupted receipt")
    root = Path(os.environ.get("SECLUSION_PACKAGE_ROOT", ROOT)).resolve()
    initial = runtime_identity(root)
    city_browser.FLAGS = (["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
                          if args.backend == "software" else ["--enable-gpu"])
    if args.native_vulkan:
        city_browser.FLAGS += ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"]
    report = {"format": "seclusion.free-city-observatory.v2", "workload": "sec-205-city-observatory.v1",
              "repository": "QSOLKCB/Seclusion", "milestone": "SEC-205", "head": git("rev-parse", "HEAD"),
              "tree": git("rev-parse", "HEAD^{tree}"), "cleanSource": not git("status", "--porcelain"),
              "classification": "EXECUTED", "status": "running", "platform": platform.platform(),
              "python": sys.version, "playwright": importlib.metadata.version("playwright"),
              "scriptSha256": sha(Path(__file__).read_bytes()), "browserHarnessSha256": sha(Path(city_browser.__file__).read_bytes()), "source": initial,
              "servedMatchesWorktree": initial == runtime_identity(ROOT),
              "requestedBackend": args.backend, "launchFlags": city_browser.FLAGS,
              "configuration": {"widths": args.widths, "dpr": args.dpr, "profile": args.profile,
                                "samples": args.samples, "warmup": args.warmup, "orders": ["reference,candidate", "candidate,reference"]},
              "runtime": "Chromium V8 and WebGL; Bun runtime measurements are excluded",
              "nativeGPUQualification": "outstanding: owner-nominated hardware and owner acceptance are separate gates",
              "trials": [], "screenshots": [], "comparison": [], "performanceClaim": None}
    driver_sha = report["scriptSha256"]
    previous = None
    if args.resume:
        previous = json.loads(receipt.read_text())
        if previous["status"] not in ("running", "interrupted"):
            parser.error("resume requires an interrupted or running receipt")
        verify_resume(previous, report, RESUME_FIELDS)
    # Keep the interrupted receipt intact until the new browser and GPU agree.
    # A failed attempt to resume gets a separate failure receipt.
    output = receipt if previous is None else args.out / f"resume-attempt-{time.time_ns()}.json"
    started = time.monotonic()

    def persist():
        temporary = output.with_suffix(".tmp")
        temporary.write_text(json.dumps(report, indent=2) + "\n")
        temporary.replace(output)

    if previous is None:
        persist()
    def interrupted(signum, _frame):
        report.update(status="interrupted", classification="BLOCKED", interruptionSignal=signum)
        persist()
        raise KeyboardInterrupt("observatory interrupted by signal " + str(signum))
    signal.signal(signal.SIGTERM, interrupted)
    try:
        with campaign_browser(viewport={"width": 2040, "height": 1280}, device_scale_factor=args.dpr) as (page, url):
            page.set_default_timeout(120000)
            browser = page.context.browser.version
            report["browser"] = browser
            page.goto(url + "lab/city.html")
            page.wait_for_function("window.cityLab !== undefined")
            report["gpu"] = page.evaluate("""() => {
                const gl = document.createElement('canvas').getContext('webgl');
                if (!gl) throw Error('WebGL unavailable');
                const ext = gl.getExtension('WEBGL_debug_renderer_info');
                const gpu = {vendor: ext && gl.getParameter(ext.UNMASKED_VENDOR_WEBGL),
                             renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
                gl.getExtension('WEBGL_lose_context')?.loseContext();
                return gpu;
            }""")
            cdp_browser = page.context.browser.new_browser_cdp_session()
            try:
                devices = cdp_browser.send("SystemInfo.getInfo")["gpu"]["devices"]
                report["gpu"]["devices"] = devices
            finally:
                cdp_browser.detach()
            report["observedBackend"] = verify_renderer(args.backend, report["gpu"]["renderer"])
            records = page.evaluate("cityLab.freeRecords()")
            fixtures = {name: {"sha256": sha(raw.encode()), "tick": json.loads(raw)["result"]["tick"]}
                        for name, raw in records.items()}
            report["fixtures"] = fixtures
            if previous is not None:
                # An observation may have stopped before any browser identity or
                # fixture was obtained. Only reuse completed rows with full identity.
                for key in ("browser", "gpu", "fixtures"):
                    if previous["trials"] or key in previous:
                        verify_resume(previous, report, [key])
                previous.setdefault("resumptions", []).append({
                    "priorStatus": previous["status"], "pending": previous.get("pending")
                })
                previous.setdefault("interruptedTrials", []).extend(
                    row for row in previous["trials"] if row.get("oracleEqual") is not True
                )
                previous["trials"] = [row for row in previous["trials"] if row.get("oracleEqual") is True]
                previous.update({key: report[key] for key in ("browser", "gpu", "fixtures", "observedBackend")})
                report = previous
                report.update(status="running", classification="EXECUTED interrupted observation resumption")
                report["comparison"] = []
                output = receipt
            persist()
            cdp = page.context.new_cdp_session(page)
            oracles = {(r["work"], r["width"]): (r["pixels"], r["replay"], r["fixture"]) for r in report["trials"]}
            completed = {(r["work"], r["width"], r["order"], r["retain"], r["method"]) for r in report["trials"]}
            for width in args.widths:
                for order in (0, 1):
                    for retain in ((False, True) if order == 0 else (True, False)):
                        for method in (("submit", "sync") if order == 0 else ("sync", "submit")):
                            for work in ("traversal", "interior", "encounter", "road", "air"):
                                if (work, width, order, retain, method) in completed:
                                    continue
                                capture = width == args.widths[0] and order == 0 and not retain and method == "sync"
                                options = dict(work=work, width=width, retain=retain, method=method, profile=args.profile,
                                               warmup=args.warmup, samples=args.samples, capture=capture)
                                report["pending"] = dict(order=order, **options)
                                persist()
                                heap_before = cdp.send("Runtime.getHeapUsage")
                                trial_started = time.monotonic()
                                row = page.evaluate("options => cityLab.freeTrial(options)", options)
                                row.update(order=order, heapBeforeCDP=heap_before, heapAfterCDP=cdp.send("Runtime.getHeapUsage"),
                                           wallSeconds=time.monotonic()-trial_started, driverSha256=driver_sha)
                                png = row.pop("capturePng", None)
                                if png:
                                    assert png.startswith("data:image/png;base64,"), "capture format"
                                    path = args.out / ("free-city-" + work + ".png")
                                    path.write_bytes(base64.b64decode(png.split(",", 1)[1], validate=True))
                                    report["screenshots"].append({"file": path.name, "sha256": sha(path.read_bytes()),
                                                                  "work": work, "tick": row["endTick"], "kind": "actual Chromium canvas readback"})
                                report["trials"].append(row)
                                persist()
                                assert row["status"] == "pass", row
                                assert len(row["samples"]) == args.samples and row["meshesAfterDispose"] == 0, row
                                assert row["drawingBuffer"] == {"width": width, "height": width * 9 // 16}, row
                                assert row["worldBoxes"] == 78 and row["endTick"] - row["startTick"] == args.samples + args.warmup, row
                                row["distribution"] = {key: distribution([sample[key] for sample in row["samples"]])
                                                       for key in ("input", "tick", "render", "raf")}
                                row["observedBackend"] = verify_renderer(args.backend, row["renderer"])
                                if (row["renderer"], row["vendor"]) != (report["gpu"]["renderer"], report["gpu"]["vendor"]):
                                    raise ValueError("Trial GPU identity changed")
                                signature = (row["pixels"], row["replay"], row["fixture"])
                                assert signature == oracles.setdefault((work, width), signature), (options, "pixel/replay/fixture oracle mismatch")
                                row["oracleEqual"] = True
                                persist()
            # V8 allocation/GC instrumentation runs separately from frame trials.
            events, done = [], []
            cdp.on("Tracing.dataCollected", lambda event: events.extend(event["value"]))
            cdp.on("Tracing.tracingComplete", lambda event: done.append(True))
            cdp.send("HeapProfiler.startSampling", {"samplingInterval": 4096})
            cdp.send("Tracing.start", {"categories": "v8,disabled-by-default-v8.gc", "transferMode": "ReportEvents"})
            try:
                allocation_trial = page.evaluate("args => cityLab.freeTrial(args)", dict(work="encounter", width=args.widths[0], retain=False, method="submit", profile=args.profile, warmup=args.warmup, samples=args.samples))
                assert allocation_trial["status"] == "pass", allocation_trial
            finally:
                cdp.send("Tracing.end")
                allocation = cdp.send("HeapProfiler.stopSampling")
            for _ in range(200):
                if done:
                    break
                page.wait_for_timeout(50)
            assert done, "V8 trace incomplete"
            for name, data in (("v8-gc.json", events), ("v8-allocation.json", allocation)):
                path = args.out / name
                path.write_text(json.dumps(data) + "\n")
                report[name] = {"file": name, "sha256": sha(path.read_bytes()), "bytes": path.stat().st_size}
            if (allocation_trial["renderer"], allocation_trial["vendor"]) != (report["gpu"]["renderer"], report["gpu"]["vendor"]):
                raise ValueError("Allocation trial GPU identity changed")
            report["allocationTrial"] = allocation_trial
            report["traceEvents"] = len(events)
            for work in records:
                for width in args.widths:
                    for method in ("submit", "sync"):
                        rows = [r for r in report["trials"] if (r["work"], r["width"], r["method"]) == (work, width, method)]
                        report["comparison"].append({"work": work, "width": width, "method": method,
                            "orders": [{"order": order,
                                        "referenceRenderMedian": next(r["distribution"]["render"]["median"] for r in rows if r["order"] == order and not r["retain"]),
                                        "candidateRenderMedian": next(r["distribution"]["render"]["median"] for r in rows if r["order"] == order and r["retain"])} for order in (0, 1)],
                            "oracleEqual": all(r["oracleEqual"] for r in rows), "defaultChange": False})
        final = runtime_identity(root)
        report["finalSourceSha256"] = final["sha256"]
        report["finalHead"] = git("rev-parse", "HEAD")
        report["finalTree"] = git("rev-parse", "HEAD^{tree}")
        report["finalCleanSource"] = not git("status", "--porcelain")
        if report["head"] != report["finalHead"] or report["tree"] != report["finalTree"] or report["cleanSource"] != report["finalCleanSource"]:
            raise ValueError("Source revision or cleanliness changed during observation")
        assert initial == final, "served runtime files changed during observation"
        report.pop("pending", None)
        report["status"] = "pass"
        report["classification"] = "VERIFIED" if report["cleanSource"] and report["servedMatchesWorktree"] and report["head"] == report["finalHead"] else "EXECUTED exploratory identified source"
    except BaseException as exc:
        stopped = isinstance(exc, KeyboardInterrupt)
        report.update(status="interrupted" if stopped else "failed", classification="BLOCKED" if stopped else "FAILED", error=repr(exc))
        raise
    finally:
        report.setdefault("executionIntervals", []).append({"driverSha256": driver_sha, "wallSeconds": time.monotonic()-started, "status": report["status"]})
        persist()
        print(json.dumps({"status": report["status"], "trials": len(report["trials"]), "receipt": str(output)}))


if __name__ == "__main__":
    main()
