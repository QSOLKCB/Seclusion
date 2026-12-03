"""Two ordered trials of the current city. Persist each completed observation."""
import json
import math
import os
import platform
import subprocess
from pathlib import Path
from city_browser import OUT, ROOT, campaign_browser

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def distribution(values):
    a = sorted(values)
    return {k: a[math.ceil(len(a) * p) - 1] for k, p in
            [("median", .5), ("p95", .95), ("p99", .99), ("worst", 1)]}

def persist():
    path = OUT / "city-performance.json"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(report, indent=1))
    tmp.replace(path)

report = {"format": "seclusion.city-observatory.v2", "head": git("rev-parse", "HEAD"),
          "tree": git("rev-parse", "HEAD^{tree}"), "platform": platform.platform(),
          "cleanSource": not git("status", "--porcelain"), "trials": [], "live": [], "dprChecks": [], "status": "running"}
profiles = ["ground", "street", "combat", "air", "exchange", "foundry"]
try:
    with campaign_browser(viewport={"width": 1200, "height": 900}, device_scale_factor=1) as (page, url):
        report["browser"] = page.context.browser.version
        page.goto(url + "lab/city.html")
        page.wait_for_function("window.cityLab !== undefined")
        records = page.evaluate("cityLab.records")
        cdp = page.context.new_cdp_session(page)
        def heap():
            return cdp.send("Runtime.getHeapUsage")
        oracles = {}
        for width in (960, 1920):
            for order in (0, 1):
                for retain in ((False, True) if not order else (True, False)):
                    for method in (("submit", "sync") if not order else ("sync", "submit")):
                        for work in profiles:
                            args = dict(work=work, width=width, retain=retain, method=method)
                            report["pending"] = dict(order=order, **args)
                            row = page.evaluate("args => cityLab.trial(args)", args)
                            row.update(order=order, heap=heap())
                            if work == 'foundry':
                                # Starter pack: two road boxes, one road mesh plus world and marker meshes.
                                assert row['roadMeshOwned'] and row['resources'] == 3, row
                                assert all(s['calls'] == 3 and s['roadDraws'] == 1 and s['roadVertices'] == 72 for s in row['samples']), row
                            row["distribution"] = {k: distribution([v[k] for v in row["samples"]])
                                                   for k in row["samples"][0]}
                            report["trials"].append(row)
                            signature = (row["pixels"], row["replay"])
                            assert signature == oracles.setdefault((work, width), signature), (args, "oracle mismatch")
                            assert "swiftshader" in (row["renderer"] or "").lower(), row["renderer"]
                            persist()
        page.click("#measure")  # grant activation for a real AudioContext
        page.wait_for_function("document.querySelector('#result').textContent.includes('samples')")
        report["audio"] = page.evaluate("cityLab.sound()")
        assert report["audio"]["ready"] and report["audio"]["samples"] > 0
        # Independent V8 sampling/trace. Keep instrumentation out of timed trials.
        cdp.send("HeapProfiler.startSampling", {"samplingInterval": 4096})
        events = []
        cdp.on("Tracing.dataCollected", lambda event: events.extend(event["value"]))
        done = []
        cdp.on("Tracing.tracingComplete", lambda event: done.append(True))
        cdp.send("Tracing.start", {"categories": "v8,disabled-by-default-v8.gc", "transferMode": "ReportEvents"})
        try:
            page.evaluate("cityLab.trial({work:'combat',width:960,retain:false,method:'submit'})")
        finally:
            cdp.send("Tracing.end")
            report["allocationProfile"] = cdp.send("HeapProfiler.stopSampling")
        for _ in range(200):
            if done:
                break
            page.wait_for_timeout(50)
        assert done, "trace incomplete"
        (OUT / "city-gc.json").write_text(json.dumps(events))
        report["traceEvents"] = len(events)
        persist()
        # Measure foreground game frames with normal input/HUD/audio policy. No sync readbacks here.
        for width in (960, 1920):
            for work in profiles:
                page.goto(url + ("foundry/" if work == "foundry" else ""))
                page.wait_for_function("!document.querySelector('#play').disabled")
                startup = page.evaluate("performance.now()")
                page.add_style_tag(content=f"#view{{width:{width}px!important;height:{width*9//16}px!important}}")
                if work != "foundry":
                    page.locator("#load-save").set_input_files({"name": "fixture.json", "mimeType": "application/json",
                                                               "buffer": records[work].encode()})
                    page.wait_for_function("document.querySelector('#status').textContent.includes('restored')")
                page.locator("#play").press("Enter")
                live = page.evaluate("""async () => {
                    const stamps=[],ticks=[],view=document.querySelector('#view'),state=document.querySelector('#state');
                    for(let i=0;i<26;i++){stamps.push(await new Promise(requestAnimationFrame));ticks.push(Number(state.dataset.tick));}
                    return {ms:stamps.slice(5).map((x,i)=>x-stamps[i+4]),ticks,width:view.width,height:view.height};
                }""")
                assert live["width"] == width and live["height"] == width*9//16
                assert live["ticks"][-1] > live["ticks"][4], "authoritative run did not advance"
                report["live"].append(dict(work=work, startupObservedMs=startup, **live, distribution=distribution(live["ms"])))
                persist()
        report.pop("pending", None)
    # Exercise the direct interactive path under fractional, Retina and capped DPR.
    # Keep these separate from the DPR=1 comparative timing matrix.
    for dpr in (1.25, 2, 3):
        with campaign_browser(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr) as (page, url):
            report["pending"] = {"kind": "dpr", "dpr": dpr}
            page.goto(url + "lab/city.html")
            page.wait_for_function("window.cityLab !== undefined")
            page.click("#measure")
            page.wait_for_function("document.querySelector('#result').textContent.includes('samples')")
            for width in (960, 1920):
                row = page.evaluate("args => cityLab.trial(args)", dict(work="foundry", width=width, retain=False, method="sync"))
                assert row["width"] == width and row["height"] == width*9//16 and row["dpr"] == dpr, row
                assert row["roadMeshOwned"] and row["resources"] == 3 and row["meshesAfterDispose"] == 0, row
                assert all(s["calls"] == 3 and s["roadDraws"] == 1 and s["roadVertices"] == 72 for s in row["samples"]), row
                report["dprChecks"].append(row)
                persist()
    report.pop("pending", None)
    report["status"] = "pass"
except Exception as exc:
    report.update(status="failed", error=repr(exc))
    raise
finally:
    OUT.mkdir(exist_ok=True)
    persist()
