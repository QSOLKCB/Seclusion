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
    # Aim follows the moving fixture patrol. Headless Chromium can emit mouse
    # movement on CDP button presses under pointer lock, so isolate fixture aim.
    # The button events still reach the game as trusted, chorded input.
    page.evaluate("""async () => {
        const {patrolCenter} = await import('./src/city/patrols.js');
        const s = document.querySelector('#state').dataset;
        const controller = new AbortController();
        const options = {capture: true, signal: controller.signal};
        window.addEventListener('mousemove', e => {
            if (e.isTrusted) e.stopImmediatePropagation();
        }, options);
        window.chordedFire = false;
        window.addEventListener('mousedown', e => {
            if (e.isTrusted && e.button === 0 && (e.buttons & 3) === 3) window.chordedFire = true;
        }, options);
        let frame, lastTick;
        const deltaUnits = radians => Math.max(-127, Math.min(127, Math.round(radians / .004)));
        function aim() {
            const tick = Number(s.tick);
            if (tick !== lastTick) {
                lastTick = tick;
                const [x,,z] = patrolCenter(0, tick + 1);
                const target = Math.atan2(Number(s.x) - x, Number(s.z) - z);
                const delta = Math.atan2(Math.sin(target - Number(s.yaw)), Math.cos(target - Number(s.yaw)));
                window.patrolAimReady = Math.abs(delta) < .025 && Math.abs(Number(s.pitch)) < .01;
                document.dispatchEvent(new MouseEvent('mousemove', {bubbles: true,
                    movementX: deltaUnits(-delta), movementY: deltaUnits(Number(s.pitch))}));
            }
            frame = requestAnimationFrame(aim);
        }
        window.stopPatrolAim = () => { controller.abort(); cancelAnimationFrame(frame); };
        aim();
    }""")
    page.wait_for_function("window.patrolAimReady")
    try:
        page.mouse.down(button="right")
        try:
            page.mouse.down(button="left")
            try:
                page.wait_for_function(f"Number({s}.patrols)===4")
                assert page.evaluate("window.chordedFire")
            finally:
                page.mouse.up(button="left")
        finally:
            page.mouse.up(button="right")
    finally:
        page.evaluate("stopPatrolAim()")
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
