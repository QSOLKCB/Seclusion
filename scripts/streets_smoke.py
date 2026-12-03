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
                page.goto(origin + "/Seclusion/streets/")
                play = page.locator("#play")
                page.wait_for_function("!document.querySelector('#play').disabled")
                play.click()
                state = page.locator("#state")
                # Every transition uses actual keyboard input; data attributes are read-only HUD observations.
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.contract === 'carrying'")
                page.keyboard.down("w")
                page.wait_for_function("Number(document.querySelector('#state').dataset.z) <= 21.7")
                page.keyboard.up("w")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.mode === 'street'")
                page.locator("#view").screenshot(path=str(OUT / "streets-garage.png"))
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.mode === 'ground'")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.mode === 'street'")
                page.keyboard.down("w")
                page.wait_for_function("Number(document.querySelector('#state').dataset.z) <= 11.3")
                page.keyboard.up("w")
                page.keyboard.down("Space")
                page.wait_for_function("Number(document.querySelector('#state').dataset.speed) === 0")
                page.keyboard.up("Space")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#status').textContent.includes('Exit blocked')")
                assert state.get_attribute("data-mode") == "street"
                page.keyboard.down("w")
                page.wait_for_function("Number(document.querySelector('#state').dataset.z) <= -19.6")
                page.keyboard.up("w")
                page.keyboard.down("Space")
                page.wait_for_function("Number(document.querySelector('#state').dataset.speed) === 0")
                page.keyboard.up("Space")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.contract === 'delivered'")
                assert state.get_attribute("data-credits") == "150"
                page.locator("#view").screenshot(path=str(OUT / "streets-checkpoint.png"))
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.mode === 'ground'")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#state').dataset.mode === 'street'")
                assert state.get_attribute("data-credits") == "150"
                play.click()
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                paused = state.inner_text()
                page.wait_for_timeout(200)
                assert state.inner_text() == paused
                with page.expect_download() as d:
                    page.locator("#export").click()
                d.value.save_as(OUT / "streets-run.json")
                record = json.loads((OUT / "streets-run.json").read_text())
                assert record["result"]["credits"] == 150
                assert record["result"]["mission"]["status"] == "delivered"
                assert record["result"]["vehicle"]["driver"] == record["result"]["player"]
                page.locator("#import").set_input_files(OUT / "streets-run.json")
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified ')")
                assert not errors and not external and not bad, (errors, external, bad)
                result = {"browser": browser.version, "requested_backend": "SwiftShader", "courier": "delivered", "credits": 150, "blocked_exit": True, "handoff": True, "pause_button": True, "replay": "verified", "outbound_requests": external, "page_errors": errors, "failed_responses": bad}
                (OUT / "streets-browser.json").write_text(json.dumps(result, indent=2) + "\n")
                print(json.dumps(result))
                browser.close()
        finally:
            server.shutdown()
            thread.join()
