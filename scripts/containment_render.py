"""Bounded fixed-pose Chromium renderer observations, not full-game FPS."""
import argparse
import base64
import functools
import http.server
import json
import platform
import tempfile
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--backend", choices=["swiftshader", "native"], default="swiftshader")
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
report = {"format": "seclusion.containment.render.v1", "requestedBackend": args.backend,
          "platform": platform.platform(), "status": "running", "trials": []}
def persist():
    (args.out / "render.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
def metrics(cdp):
    return {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]
            if m["name"] in {"JSHeapUsedSize", "JSHeapTotalSize", "Nodes", "Documents", "JSEventListeners"}}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
try:
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "Seclusion").symlink_to(ROOT, target_is_directory=True)
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as p:
                    flags = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] if args.backend == "swiftshader" else []
                    browser = p.chromium.launch(headless=args.backend == "swiftshader", args=flags)
                    try:
                        page = browser.new_page(viewport={"width": 1200, "height": 800}, device_scale_factor=1)
                        page.set_default_timeout(30000)
                        errors, external, bad = [], [], []
                        report.update(pageErrors=errors, externalRequests=external, failedResponses=bad)
                        page.on("pageerror", lambda e: errors.append(str(e)))
                        page.on("response", lambda r: bad.append(r.url) if r.status >= 400 else None)
                        origin = f"http://127.0.0.1:{server.server_address[1]}/Seclusion/"
                        def allow(route):
                            if route.request.url.startswith(origin):
                                route.continue_()
                            else:
                                external.append(route.request.url)
                                route.abort()
                        page.route("**/*", allow)
                        page.goto(origin + "lab/")
                        page.wait_for_function("!!window.containmentLab")
                        cdp = page.context.new_cdp_session(page)
                        cdp.send("Performance.enable")
                        report.update(browser=browser.version, flags=flags, workload=page.evaluate("containmentLab.workload"),
                                      fixtureTicks=page.evaluate("containmentLab.fixtureTicks"),
                                      renderWorkload=page.evaluate("containmentLab.renderWorkload"), heapBefore=metrics(cdp))
                        profiles = page.evaluate("containmentLab.profiles")
                        # Regression on the actual survey-complete scene, before the timed trials.
                        # The previous camera failed the normal blank-sample gate on air/submit.
                        regression = {"status": "running", "trials": []}
                        report["airReadbackRegression"] = regression
                        persist()
                        for kind in ("submit", "sync"):
                            trial = page.evaluate("k => containmentLab.measure('air',k,1,3)", kind)
                            regression["trials"].append(trial)
                            persist()
                            if not any(v > 20 for i, v in enumerate(trial["signature"]) if i % 4 != 3):
                                raise RuntimeError("Airborne regression: blank signature")
                            if trial["camera"]["pitch"] != -0.55:
                                raise RuntimeError("Airborne regression: incorrect fixed camera")
                        if regression["trials"][0]["signature"] != regression["trials"][1]["signature"]:
                            raise RuntimeError("Airborne regression: submission/readback signatures differ")
                        regression["status"] = "pass"
                        persist()
                        signatures = {"air": regression["trials"][0]["signature"]}
                        # Alternate ordering to reduce systematic first/second-pass bias.
                        for order in (0, 1):
                            for profile in (profiles if order == 0 else list(reversed(profiles))):
                                for kind in (("submit", "sync") if order == 0 else ("sync", "submit")):
                                    before = metrics(cdp)
                                    print(f"Measuring {profile}/{kind}, order {order}", flush=True)
                                    trial = page.evaluate("([p,k]) => containmentLab.measure(p,k,20,90)", [profile,kind])
                                    trial.update(order=order, heapBefore=before, heapAfter=metrics(cdp))
                                    report["trials"].append(trial)
                                    persist()
                                    expected = "software" if args.backend == "swiftshader" else "hardware-reported"
                                    if trial["gpu"]["classification"] != expected:
                                        raise RuntimeError(f"Requested {args.backend}; observed {trial['gpu']}")
                                    if profile in signatures and signatures[profile] != trial["signature"]:
                                        raise RuntimeError(f"Fixed pose signatures differ across trials: {profile}")
                                    signatures[profile] = trial["signature"]
                        # A separate bounded trace; never mix tracing overhead into timed trials.
                        completed = []
                        cdp.on("Tracing.tracingComplete", lambda event: completed.append(event))
                        cdp.send("Tracing.start", {"categories": "v8,disabled-by-default-v8.gc", "transferMode": "ReturnAsStream"})
                        try:
                            page.evaluate("containmentLab.measure('annex','submit',10,60)")
                        finally:
                            cdp.send("Tracing.end")
                        deadline = time.monotonic() + 15
                        while not completed and time.monotonic() < deadline:
                            page.wait_for_timeout(50)
                        if not completed or not completed[0].get("stream"):
                            raise RuntimeError("GC trace did not complete")
                        handle = completed[0]["stream"]
                        trace = bytearray()
                        try:
                            while True:
                                chunk = cdp.send("IO.read", {"handle": handle, "size": 65536})
                                data = chunk.get("data", "")
                                trace.extend(base64.b64decode(data) if chunk.get("base64Encoded") else data.encode("utf-8"))
                                if len(trace) > 16 * 1024 * 1024:
                                    raise RuntimeError("GC trace byte limit")
                                if chunk.get("eof"):
                                    break
                        finally:
                            cdp.send("IO.close", {"handle": handle})
                        parsed = json.loads(trace)
                        (args.out / "gc-trace.json").write_bytes(trace)
                        report["gcTrace"] = {"profile": "annex", "warmup": 10, "frames": 60, "bytes": len(trace),
                                             "gcNamedEvents": sum("gc" in str(e.get("name", "")).lower() for e in parsed.get("traceEvents", []))}
                        report.update(heapAfter=metrics(cdp), pageErrors=errors, externalRequests=external, failedResponses=bad)
                        if errors or external or bad:
                            raise RuntimeError(str((errors, external, bad)))
                        report["status"] = "pass"
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                thread.join()
except Exception as error:
    report.update(status="fail", error=repr(error))
    if report.get("airReadbackRegression", {}).get("status") == "running":
        report["airReadbackRegression"]["status"] = "fail"
    raise
finally:
    persist()
