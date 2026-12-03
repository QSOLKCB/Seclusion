"""Bounded local browser smoke; install pinned Playwright separately."""
import functools
import http.server
import json
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".evidence"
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
                page = browser.new_page(viewport={"width": 1200, "height": 1000}, accept_downloads=True)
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
                page.goto(origin + "/Seclusion/music/")
                play = page.locator("#play")
                state = page.locator("#state")
                page.wait_for_function("!document.querySelector('#play').disabled")
                audio = page.locator("#audio-state")
                assert audio.get_attribute("data-context") == "none"
                page.locator("#audio-enable").click()
                page.wait_for_function("document.querySelector('#audio-state').dataset.context === 'running'")
                play.click()
                def sound(track, engine=""):
                    page.wait_for_function("([track, engine]) => {const a=document.querySelector('#audio-state').dataset;return a.track===track && a.engine===engine && (track?Number(a.voices)<=8:Number(a.voices)===0);}", arg=[track, engine])
                sound("garage")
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
                sound("street", "street")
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
                sound("annex")
                move("w", "Number(s.z) <= -28")
                page.locator("#view").screenshot(path=str(OUT / "music-annex.png"))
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
                sound("air", "air")
                move("q", "Number(s.altitude) >= 14")
                use()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Landing rejected')")
                assert state.get_attribute("data-mode") == "air"
                move("w", "Number(s.z) <= -45.5")
                move("Space", "Number(s.speed) === 0")
                wait("s.airMission === 'surveyed'")
                page.locator("#view").screenshot(path=str(OUT / "music-survey.png"))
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
                sound("deck")
                page.keyboard.press("8")
                wait("s.failures === '1' && s.progress === '0'")
                page.keyboard.press("0")
                wait("s.progress === '1'")
                page.locator("#save-local").click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
                with page.expect_download() as save_download:
                    page.locator("#export-save").click()
                save_download.value.save_as(OUT / "music-save.json")
                tick = state.get_attribute("data-tick")
                page.reload()
                page.wait_for_function("!document.querySelector('#play').disabled")
                assert audio.get_attribute("data-context") == "none"
                page.locator("#audio-enable").click()
                page.wait_for_function("document.querySelector('#audio-state').dataset.context === 'running'")
                page.locator("#load-local").click()
                wait("s.salvageSurvey === 'sold' && Number(s.credits) === 276 && s.connected === 'true' && s.progress === '1'")
                assert state.get_attribute("data-tick") == tick
                play.click()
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
                page.locator(".signal-panel").screenshot(path=str(OUT / "music-journal.png"))
                # Screenshot scroll must not change simulation focus; resume if needed.
                if state.inner_text().startswith("Paused"):
                    play.click()
                move("s", "Number(s.z) >= Number(s.carZ) - 0.4")
                use()
                wait("s.mode === 'street'")
                assert state.get_attribute("data-credits") == "336"
                sound("street", "street")
                play.click()
                sound("")
                page.locator("#mute").check()
                play.click()
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
                sound("")
                page.locator("#mute").uncheck()
                # Focus transfer pauses; restart only if paused.
                if state.inner_text().startswith("Paused"):
                    play.click()
                sound("street", "street")
                play.click()
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                paused = state.inner_text()
                page.wait_for_timeout(200)
                assert state.inner_text() == paused
                sound("")
                page.locator("#audio-disable").click()
                assert audio.get_attribute("data-context") == "none"
                with page.expect_download() as wav:
                    page.locator("#export-track").click()
                wav.value.save_as(OUT / "machine-cold-boot.wav")
                assert (OUT / "machine-cold-boot.wav").read_bytes()[:4] == b"RIFF"
                with page.expect_download() as d:
                    page.locator("#export").click()
                d.value.save_as(OUT / "music-run.json")
                record = json.loads((OUT / "music-run.json").read_text())
                final = record["result"]
                assert final["inventory"] == ["relay-core"]
                assert final["story"]["ending"] == "guild"
                assert final["story"]["decoded"] is True
                assert final["credits"] == 336
                assert final["weapon"]["mag"] + final["weapon"]["reserve"] + final["weapon"]["shots"] == 24
                assert final["vehicle"]["driver"] == final["player"]
                assert final["vehicle"]["hull"] == 100
                assert final["aircraft"]["pilot"] is None
                assert final["aircraft"]["mission"] == "complete"
                assert final["aircraft"]["hull"] == 100
                page.locator("#import").set_input_files(OUT / "music-run.json")
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified ')")
                assert not errors and not external and not bad, (errors, external, bad)
                result = {"browser": browser.version, "requested_backend": "SwiftShader", "annex": "returned", "survey": "complete", "flight": "returned to car", "economy": "sold both salvage caches", "save": "mid-puzzle restored after reload", "story": final["story"], "audio": "opt-in, five modes, pause, mute, reload, disable, WAV export", "health": final["health"], "weapon": final["weapon"], "replay": "verified", "outbound_requests": external, "page_errors": errors, "failed_responses": bad}
                (OUT / "music-browser.json").write_text(json.dumps(result, indent=2) + "\n")
                print(json.dumps(result))
                browser.close()
        finally:
            server.shutdown()
            thread.join()
