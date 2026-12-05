"""Exercise configure, inspect, practice, compare, save, purchase and equip in the package."""
import json
import subprocess
from pathlib import Path
from city_browser import campaign_browser, OUT, ROOT

OUT.mkdir(exist_ok=True)
head=subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT,text=True).strip()
with campaign_browser(viewport={"width":1100,"height":820},record_video_dir=OUT/"range-video",
                      record_video_size={"width":960,"height":720},accept_downloads=True) as (p,url):
    p.goto(url)
    p.wait_for_function("!document.querySelector('#play').disabled")
    # Fund the courier through the original campaign command route. The UI verifies and anchors it.
    raw=p.evaluate("""async()=>{const {cityFixtures}=await import('./src/lab/city-fixtures.js');
      const {restoreRun}=await import('./src/city/state.js');const {C}=await import('./src/lab/fixture.js');
      const r=restoreRun(cityFixtures().air);
      for(const [cmd,pred] of [[C.brake,s=>s.aircraft.speed===0],[C.back,s=>s.position[1]>=-24.3],
         [C.brake,s=>s.aircraft.speed===0],[C.down,s=>s.aircraft.altitude<=1.3]]){
        for(let i=0;i<1800&&!pred(r.state);i++)r.step(cmd);if(!pred(r.state))throw Error('Service route');
      } r.step(C.use);return r.exportRun();}""")
    p.locator("#load-save").set_input_files({"name":"market.json","mimeType":"application/json","buffer":raw.encode()})
    p.wait_for_function("document.querySelector('#state').dataset.credits==='150'")
    p.locator("#vault").evaluate("(el)=>el.open=true")
    def exported(button,filename):
        with p.expect_download() as capture:
            p.click(button)
        capture.value.save_as(OUT/filename)
        return (OUT/filename).read_text()
    before=exported("#export","city-before-range.json")
    p.click("#workshop-link")
    assert p.locator("#workshop").evaluate("el=>el.open")
    p.click("#armoury-link")
    p.select_option("#gear-frame","pulse");p.select_option("#mod-optic","lens")
    p.select_option("#mod-housing","oxide");p.select_option("#mod-power","boost")
    p.locator("#model-rotation").fill("83")
    p.locator("#model-preview").screenshot(path=OUT/"city-equipment.png")
    p.click("#gear-equip")
    assert "Purchase" in p.locator("#gear-message").inner_text()
    for attempt in range(2):
        if attempt:
            p.select_option("#range-layout","crossing")
            p.select_option("#gear-frame","heavy")
        p.locator("#range-enter").press("Enter")
        p.wait_for_function("document.querySelector('#state').dataset.range==='true'")
        assert p.locator("#workshop").evaluate("el=>el.open && el.inert")
        p.keyboard.down("f")
        p.wait_for_function("Number(document.querySelector('#state').dataset.hits)>=1")
        p.keyboard.up("f")
        p.keyboard.press("Escape")
        p.locator(".viewport").screenshot(path=OUT/f"city-range-{attempt+1}.png")
        p.click("#range-return")
        assert p.locator("#workshop").evaluate("el=>el.open && !el.inert")
        assert p.locator("#workshop-link").get_attribute("aria-disabled")=="false"
    assert "Previous:" in p.locator("#range-comparison").inner_text()
    after=exported("#export","city-after-range.json")
    assert after==before, "practice altered campaign bytes"
    run=exported("#range-export","city-range-replay.json")
    p.locator("#range-import").set_input_files(OUT/"city-range-replay.json")
    p.wait_for_function("document.querySelector('#gear-message').textContent.startsWith('Verified range')")
    p.select_option("#gear-frame","pulse");p.select_option("#mod-optic","lens");p.select_option("#mod-housing","oxide");p.select_option("#mod-power","boost")
    p.click("#preset-save");p.select_option("#gear-frame","heavy");p.click("#preset-load")
    assert p.locator("#gear-frame").input_value()=="pulse"
    loadout=exported("#gear-export","city-loadout.json")
    p.locator("#gear-import").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"format":1}'})
    p.wait_for_function("document.querySelector('#gear-message').textContent.includes('Unknown')")
    p.locator("#gear-import").set_input_files(OUT/"city-loadout.json")
    p.wait_for_function("document.querySelector('#gear-message').textContent.includes('imported')")
    p.click("#gear-purchase");p.click("#gear-purchase")
    assert "Already owned" in p.locator("#gear-message").inner_text()
    p.click("#gear-equip");p.click("#save-local");p.reload()
    p.locator("#vault").evaluate("el=>el.open=true");p.click("#load-local")
    p.wait_for_function("document.querySelector('#status').textContent.includes('restored')")
    final=json.loads(exported("#export","city-equipped-replay.json"))
    assert final["result"]["gear"]["equipped"]==json.loads(loadout)
    assert final["result"]["credits"]==57 and final["result"]["weapon"]==json.loads(before)["result"]["weapon"]
    p.click("#armoury-link");p.click("#gear-equipped")
    p.locator("#armoury").screenshot(path=OUT/"city-armoury.png")
    (OUT/"city-armoury.json").write_text(json.dumps({"head":head,"browser":p.context.browser.version,
        "scorecard":json.loads(run)["scorecard"],"campaignBeforeEqualsAfterPractice":before==after,
        "creditsBefore":150,"creditsAfter":57,"equipped":json.loads(loadout)},indent=2))
