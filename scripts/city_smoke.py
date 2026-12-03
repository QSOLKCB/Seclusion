"""Bounded local browser smoke; install pinned Playwright separately."""
import base64
import functools
import http.server
import json
import os
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

CHECKOUT = Path(__file__).resolve().parents[1]
ROOT = Path(os.environ.get("SECLUSION_PACKAGE_ROOT", str(CHECKOUT))).resolve()
OUT = CHECKOUT / ".evidence"
OUT.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

# Exercise a project-relative deployment, not only the domain root.
with tempfile.TemporaryDirectory() as tmp:
    (Path(tmp) / "Seclusion").symlink_to(ROOT, target_is_directory=True)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp)) as server:
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
                page = browser.new_page(viewport={"width": 1200, "height": 1000}, accept_downloads=True, has_touch=True)
                errors, external, bad = [], [], []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("response", lambda response: bad.append(response.url) if response.status >= 400 else None)
                origin = f"http://127.0.0.1:{port}"
                def route(r):
                    if r.request.url.startswith(origin + "/Seclusion/"):
                        r.continue_()
                    else:
                        external.append(r.request.url)
                        r.abort()
                page.route("**/*", route)
                # WebGL's default back buffer is transient. Copy the terminal frame in
                # the microtask following the actual authoritative draw, before compositing.
                page.add_init_script("""document.addEventListener('DOMContentLoaded',()=>{
                  const state=document.getElementById('state');
                  new MutationObserver((_, observer)=>{
                    if(state.dataset.phase!=='complete')return;
                    observer.disconnect();
                    const view=document.getElementById('view'), copy=document.createElement('canvas');
                    copy.width=view.width;copy.height=view.height;const g=copy.getContext('2d');
                    g.drawImage(view,0,0);
                    const px=g.getImageData(0,0,copy.width,copy.height).data;const colors=new Set();
                    for(let i=0;i<px.length;i+=4*137)colors.add((px[i]<<16)|(px[i+1]<<8)|px[i+2]);
                    g.drawImage(document.getElementById('instruments'),0,0,copy.width,copy.height);
                    window.terminalCapture={png:copy.toDataURL('image/png').split(',')[1],
                      colors:colors.size,width:copy.width,height:copy.height,tick:Number(state.dataset.tick)};
                  }).observe(state,{attributes:true,attributeFilter:['data-phase']});
                })""")
                page.goto(origin + "/Seclusion/")
                play = page.locator("#play")
                state = page.locator("#state")
                page.wait_for_function("!document.querySelector('#play').disabled")
                # Touch and standard-gamepad browser adapters, before the full route.
                def panels():
                    for panel in ("settings", "log-panel", "vault"):
                        page.locator("#" + panel).evaluate("(el) => el.open = true")
                panels()
                page.locator("#touch-enabled").check()
                play.press("Enter")
                page.locator('[data-touch="use"]').tap()
                page.wait_for_function("document.querySelector('#state').dataset.contract === 'carrying'")
                page.locator("#reset").click()
                page.locator("#touch-enabled").uncheck()
                page.evaluate("""() => {
                    window.fixturePad = {index:0,id:'standard test pad',mapping:'standard',connected:true,
                        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
                    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.fixturePad]});
                }""")
                play.press("Enter")
                # Wait for the actual post-resume neutral admission, not an elapsed delay.
                try:
                    page.wait_for_function("""() => document.querySelector('#input-state').dataset.ready === 'true'
                        && document.querySelector('#state').textContent.startsWith('Live')
                        && Number(document.querySelector('#state').dataset.tick) > 0""")
                    page.evaluate("window.fixturePad.buttons[0]={pressed:true,value:1}")
                    page.wait_for_function("document.querySelector('#state').dataset.contract === 'carrying'")
                except Exception:
                    diagnostic = page.evaluate("""() => ({
                        state: {...document.querySelector('#state').dataset},
                        stateText: document.querySelector('#state').textContent,
                        input: document.querySelector('#input-state').textContent,
                        ready: document.querySelector('#input-state').dataset.ready,
                        status: document.querySelector('#status').textContent,
                        focused: document.activeElement?.id,
                        pad: window.fixturePad
                    })""")
                    diagnostic["pageErrors"] = errors
                    (OUT / "city-input-failure.json").write_text(json.dumps(diagnostic, indent=2) + "\n")
                    print(json.dumps(diagnostic), flush=True)
                    raise
                page.evaluate("Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]})")
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                page.locator("#reset").click()
                play.press("Enter")
                def wait(expr):
                    page.wait_for_function("() => { const s = document.querySelector('#state').dataset; return " + expr + "; }")
                def move(key, expr):
                    page.keyboard.down(key)
                    try:
                        wait(expr)
                    finally:
                        page.keyboard.up(key)
                def use():
                    page.keyboard.press("e")
                use()
                wait("s.contract === 'carrying'")
                move("w", "Number(s.z) <= 21.7")
                use()
                wait("s.mode === 'street'")
                move("w", "Number(s.z) <= -19.6")
                move("Space", "Number(s.speed) === 0")
                use()
                wait("s.contract === 'delivered'")
                use()
                wait("s.mode === 'ground'")
                assert state.get_attribute("data-x") == "2.6"
                move("w", "Number(s.z) <= -25.8")
                # Fire into the closed door: a round is spent but guard is unharmed.
                move("f", "Number(s.shots) >= 1")
                assert state.get_attribute("data-guard") == "3"
                use()
                wait("s.annex === 'breach'")
                move("w", "Number(s.z) <= -28")
                page.locator("#view").screenshot(path=str(OUT / "city-annex.png"))
                move("f", "Number(s.guard) === 0")
                assert int(state.get_attribute("data-health")) > 0
                page.keyboard.press("r")
                wait("Number(s.mag) === 6")
                move("w", "Number(s.z) <= -30.8")
                use()
                wait("s.annex === 'recovered'")
                move("s", "Number(s.z) >= Number(s.carZ) - 1")
                use()
                wait("s.mode === 'street' && s.annex === 'returned'")
                assert state.get_attribute("data-credits") == "150"
                use()
                wait("s.mode === 'ground'")
                move("w", "Number(s.z) <= -22.8")
                use()
                wait("s.mode === 'air'")
                move("q", "Number(s.altitude) >= 14")
                use()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Landing rejected')")
                assert state.get_attribute("data-mode") == "air"
                move("w", "Number(s.z) <= -45.5")
                move("Space", "Number(s.speed) === 0")
                wait("s.airMission === 'surveyed'")
                page.locator("#view").screenshot(path=str(OUT / "city-survey.png"))
                move("s", "Number(s.z) >= -24.3")
                move("Space", "Number(s.speed) === 0")
                move("z", "Number(s.altitude) <= 1.3")
                use()
                wait("s.mode === 'ground' && s.airMission === 'complete'")
                page.keyboard.press("1")
                wait("s.salvageAnnex === 'held'")
                page.keyboard.press("1")
                wait("s.salvageSurvey === 'held'")
                page.keyboard.press("2")
                wait("s.salvageAnnex === 'sold'")
                page.keyboard.press("3")
                wait("s.salvageSurvey === 'sold'")
                assert state.get_attribute("data-credits") == "300"
                page.keyboard.press("6")
                wait("Number(s.credits) === 276")
                wait("s.logs === '7'")
                page.keyboard.press("h")
                wait("s.connected === 'true'")
                page.keyboard.press("8")
                wait("s.failures === '1' && s.progress === '0'")
                page.keyboard.press("0")
                wait("s.progress === '1'")
                page.locator("#save-local").click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
                with page.expect_download() as save_download:
                    page.locator("#export-save").click()
                save_download.value.save_as(OUT / "city-save.json")
                tick = state.get_attribute("data-tick")
                page.reload()
                page.wait_for_function("!document.querySelector('#play').disabled")
                panels()
                page.locator("#load-local").click()
                wait("s.salvageSurvey === 'sold' && Number(s.credits) === 276 && s.connected === 'true' && s.progress === '1'")
                assert state.get_attribute("data-tick") == tick
                play.press("Enter")
                page.keyboard.press("8")
                wait("s.progress === '2'")
                page.keyboard.press("9")
                wait("s.decoded === 'true'")
                assert "PROJECT STILLWATER" in page.locator("#archive").inner_text()
                page.keyboard.press("b")
                wait("s.ending === 'guild' && Number(s.credits) === 336")
                page.keyboard.press("n")
                page.wait_for_function("document.querySelector('#status').textContent.includes('Signal Lost concluded')")
                assert state.get_attribute("data-credits") == "336"
                page.locator(".signal-panel").screenshot(path=str(OUT / "city-journal.png"))
                # Screenshot scroll must not change simulation focus; resume if needed.
                if state.inner_text().startswith("Paused"):
                    play.press("Enter")
                move("s", "Number(s.z) >= Number(s.carZ) - 0.4")
                use()
                wait("s.mode === 'street'")
                assert state.get_attribute("data-credits") == "336"
                move("s", "Number(s.z) >= 52")
                move("Space", "Number(s.speed) === 0")
                wait("s.district === 'district-11-central'")
                use()
                wait("s.mode === 'ground'")
                use()
                wait("s.phase === 'complete' && s.finale === 'resolved'")
                assert "WARDEN-09" in page.locator("#finale").inner_text()
                capture = page.evaluate("window.terminalCapture")
                assert capture and capture["colors"] >= 12 and capture["width"] > 100 and capture["height"] > 100
                assert capture["tick"] == int(state.get_attribute("data-tick"))
                final_png = base64.b64decode(capture["png"], validate=True)
                assert final_png.startswith(bytes.fromhex("89504e470d0a1a0a"))
                (OUT / "city-finale.png").write_bytes(final_png)
                tick = state.get_attribute("data-tick")
                page.wait_for_timeout(200)
                assert state.get_attribute("data-tick") == tick
                with page.expect_download() as d:
                    page.locator("#export").click()
                d.value.save_as(OUT / "city-run.json")
                record = json.loads((OUT / "city-run.json").read_text())
                final = record["result"]
                assert final["inventory"] == ["relay-core"]
                assert final["story"]["ending"] == "guild"
                assert final["story"]["decoded"] is True
                assert final["credits"] == 336
                assert final["weapon"]["mag"] + final["weapon"]["reserve"] + final["weapon"]["shots"] == 24
                assert final["vehicle"]["driver"] is None
                assert final["phase"] == "complete"
                assert final["finale"] == "resolved"
                assert final["vehicle"]["hull"] == 100
                assert final["aircraft"]["pilot"] is None
                assert final["aircraft"]["mission"] == "complete"
                assert final["aircraft"]["hull"] == 100
                page.locator("#import").set_input_files(OUT / "city-run.json")
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified ')")
                assert not errors and not external and not bad, (errors, external, bad)
                result = {"browser": browser.version, "requested_backend": "SwiftShader", "annex": "returned", "survey": "complete", "flight": "returned to car", "economy": "sold both salvage caches", "save": "mid-puzzle restored after reload", "story": final["story"], "finale": final["finale"], "district": final["district"], "packaged": ROOT != CHECKOUT, "input": "touch, simulated standard controller, keyboard", "health": final["health"], "weapon": final["weapon"], "replay": "verified", "outbound_requests": external, "page_errors": errors, "failed_responses": bad}
                (OUT / "city-browser.json").write_text(json.dumps(result, indent=2) + "\n")
                print(json.dumps(result))
                browser.close()
        finally:
            server.shutdown()
            thread.join()
