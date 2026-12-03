"""Compare the shipped campaign viewport at identical verified replay poses."""
import hashlib
import json
import os
import subprocess

from pathlib import Path
from city_browser import campaign_browser, OUT, ROOT

def snap(page, path, raw):
    page.locator("#load-save").set_input_files({"name": "pose.json", "mimeType": "application/json", "buffer": raw.encode()})
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')")
    expected = json.loads(raw)["result"]
    page.wait_for_function("n=>Number(document.querySelector('#state').dataset.tick)===n", arg=expected["tick"])
    state = page.locator("#state")
    assert state.get_attribute("data-tick") == str(expected["tick"])
    assert state.get_attribute("data-mode") == expected["mode"]
    page.locator(".viewport").screenshot(path=path, animations="disabled")
    return hashlib.sha256(path.read_bytes()).hexdigest()

def capture(root, name, poses):
    result = {}
    with campaign_browser(root, viewport={"width": 1080,"height": 840},device_scale_factor=1) as (p,url):
        p.goto(url)
        p.add_style_tag(content=".viewport{width:960px!important}#view{width:960px!important;height:540px!important}")
        if name != "before":
            p.locator("#settings").evaluate("el=>el.open=true")
            p.locator("#graphics-profile").select_option(name)
        for pose, raw in poses.items():
            result[pose] = snap(p, OUT / f"city-{name}-{pose}.png", raw)
        if name == "enhanced":
            p.evaluate("""() => { const c=document.querySelector('#view'),gl=c.getContext('webgl');window.loss=gl.getExtension('WEBGL_lose_context');loss.loseContext();}""")
            p.wait_for_function("document.querySelector('#status').textContent.includes('Graphics lost')")
            p.evaluate("loss.restoreContext()")
            p.wait_for_function("document.querySelector('#status').textContent.includes('Graphics restored')")
            p.set_viewport_size({"width": 650,"height": 560})
            p.add_style_tag(content=".viewport,#view{width:600px!important}#view{height:338px!important}")
            p.wait_for_function("document.querySelector('#view').width===600")
        if name != "before":
            p.goto(url+"lab/city.html")
            p.wait_for_function("window.cityLab")
            result["performance"] = []
            for width in (960, 1920):
                for work in ("ground","combat","street","air","exchange"):
                    row=p.evaluate("args=>cityLab.trial(args)", dict(work=work,width=width,retain=False,method="sync",profile=name))
                    result["performance"].append(row)
        return result

with campaign_browser() as (page,url):
    page.goto(url+"lab/city.html")
    page.wait_for_function("window.cityLab")
    poses=page.evaluate("""async () => {
      const {restoreRun}=await import('../src/city/state.js'),r=cityLab.records;
      function change(raw,steps){const run=restoreRun(raw);for(const [n,c] of steps)for(let i=0;i<n;i++)run.step(c);return run.exportRun();}
      const cmd=(k,v)=>Array.from({length:10},(_,i)=>i===k?v:0);
      return {garage:r.ground,street:change(r.street,[[60,cmd(5,1)],[1,cmd(4,1)]]),
        interior:r.combat,weapon:change(r.combat,[[1,cmd(2,20)]]),vehicle:r.street,
        aircraft:change(r.air,[[90,cmd(0,1)],[1,cmd(3,-120)]]),exchange:r.exchange};
    }""")
baseline=Path(os.environ["SECLUSION_VISUAL_BASE"]).resolve()
candidate=Path(os.environ.get("SECLUSION_PACKAGE_ROOT", ROOT)).resolve()
report={"head":subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT,text=True).strip(),
        "poses":{k:hashlib.sha256(v.encode()).hexdigest() for k,v in poses.items()}}
for name,root in [("before",baseline),("low",candidate),("enhanced",candidate)]:
    report[name]=capture(root,name,poses)
    (OUT/"city-visuals.json").write_text(json.dumps(report,indent=2))
for key in poses:
    assert report["enhanced"][key]!=report["before"][key], key
