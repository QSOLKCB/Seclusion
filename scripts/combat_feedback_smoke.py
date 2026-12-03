"""Actual pointer-lock fire, four original previews and a persistent city encounter."""
import json
from city_browser import OUT, campaign_browser

with campaign_browser(viewport={"width": 1200, "height": 900}, accept_downloads=True) as (page, url):
    page.goto(url + "#armoury")
    page.wait_for_function("!document.querySelector('#play').disabled && document.querySelector('#armoury').open")
    signatures = {}
    for frame in ("service", "pulse", "heavy", "signal"):
        page.select_option("#gear-frame", frame)
        page.select_option("#mod-housing", "oxide")
        page.locator("#model-rotation").fill("70")
        # Same housing and camera; crop out the frame label to compare geometry.
        signatures[frame] = page.evaluate("""() => {
            const c=document.querySelector('#model-preview');
            return Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height-36).data)
                .reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261);
        }""")
        page.locator("#model-preview").screenshot(path=OUT / f"city-weapon-{frame}.png")
    assert len(set(signatures.values())) == 4
    page.locator("#armoury").evaluate("el=>el.open=false")
    page.click("#play")
    page.wait_for_function("document.pointerLockElement?.dataset.captured === 'true'")
    s = "document.querySelector('#state').dataset"
    page.wait_for_function(f"Number({s}.tick)>0")
    assert page.locator("#state").get_attribute("data-patrols") == "5"
    assert page.locator("#state").get_attribute("data-shots") == "0"
    page.keyboard.down("a")
    try:
        page.wait_for_function(f"Number({s}.x)<=-2.4")
    finally:
        page.keyboard.up("a")
    page.wait_for_function(f"Number({s}.health)<100")
    # Controlled relative movement supplies a repeatable fixture aim;
    # the actual mouse button below is a trusted browser input.
    page.evaluate("""async () => {
        const {patrolCenter}=await import('./src/city/patrols.js');
        const s=document.querySelector('#state').dataset;
        const p=patrolCenter(0,Number(s.tick)+8);
        const target=Math.atan2(Number(s.x)-p[0],Number(s.z)-p[2]);
        const delta=Math.atan2(Math.sin(target-Number(s.yaw)),Math.cos(target-Number(s.yaw)));
        window.targetYaw=target;
        document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:Math.round(-delta/.004)}));
    }""")
    page.wait_for_function(f"Math.abs(Math.atan2(Math.sin(Number({s}.yaw)-targetYaw),Math.cos(Number({s}.yaw)-targetYaw)))<.025")
    page.mouse.down(button="right")
    try:
        page.mouse.down(button="left")
        try:
            page.wait_for_function(f"Number({s}.patrols)===4")
        finally:
            page.mouse.up(button="left")
    finally:
        page.mouse.up(button="right")
    page.locator(".viewport").screenshot(path=OUT / "city-patrol-defeated.png")
    page.keyboard.press("Escape")
    page.wait_for_function("!document.pointerLockElement")
    page.locator("#vault").evaluate("el=>el.open=true")
    page.click("#save-local")
    page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
    before = page.locator("#state").get_attribute("data-health")
    page.reload()
    page.wait_for_function("!document.querySelector('#play').disabled")
    page.locator("#vault").evaluate("el=>el.open=true")
    page.click("#load-local")
    page.wait_for_function(f"Number({s}.patrols)===4")
    assert page.locator("#state").get_attribute("data-health") == before
    with page.expect_download() as download:
        page.click("#export")
    download.value.save_as(OUT / "city-patrol-replay.json")
    page.locator("#import").set_input_files(OUT / "city-patrol-replay.json")
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified')")
    (OUT / "city-combat-feedback.json").write_text(json.dumps({"browser":page.context.browser.version,
        "frameSignatures":signatures,"patrolsRemaining":4,"input":"trusted chorded left/right, controlled aim",
        "save":"v5 restored","replay":"verified"},indent=2))
