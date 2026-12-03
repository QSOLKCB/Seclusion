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
                page.goto(origin + "/Seclusion/foundation/")
                page.locator("#play").wait_for()
                page.wait_for_function("!document.querySelector('#play').disabled")
                page.locator("#play").click()
                page.keyboard.down("w")
                page.wait_for_function("parseFloat(document.querySelector('#objective').textContent.split(' · ')[1]) <= 1.2")
                page.keyboard.up("w")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#objective').textContent.startsWith('Reach checkpoint')")
                page.keyboard.down("w")
                page.wait_for_function("parseFloat(document.querySelector('#objective').textContent.split(' · ')[1]) <= 1.2")
                page.keyboard.up("w")
                page.keyboard.press("e")
                page.wait_for_function("document.querySelector('#objective').textContent === 'Dispatch delivered'")
                page.locator("#view").screenshot(path=str(OUT / "foundation.png"))
                with page.expect_download() as d:
                    page.locator("#export").click()
                d.value.save_as(OUT / "run.json")
                page.locator("#import").set_input_files(OUT / "run.json")
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified ')")
                page.locator("#reset").click()
                play = page.locator("#play")
                play.click()
                page.wait_for_function("document.activeElement === document.querySelector('#view') && document.querySelector('#state').textContent.startsWith('Live')")
                page.keyboard.down("w")
                page.wait_for_function("Number(document.querySelector('#state').textContent.split(' · ')[1].split(' ')[1]) > 0")
                # Real pointer click: native focus transfer used to pause then resume.
                play.click()
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                assert play.inner_text() == "Resume"
                paused = page.locator("#state").inner_text()
                objective = page.locator("#objective").inner_text()
                page.wait_for_timeout(200)
                assert page.locator("#state").inner_text() == paused
                assert page.locator("#objective").inner_text() == objective
                page.keyboard.up("w")
                play.click()
                page.wait_for_function("document.activeElement === document.querySelector('#view') && document.querySelector('#state').textContent.startsWith('Live')")
                # Keyboard focus transfer still pauses; keyboard activation resumes.
                play.focus()
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                play.press("Enter")
                page.wait_for_function("document.activeElement === document.querySelector('#view') && document.querySelector('#state').textContent.startsWith('Live')")
                page.keyboard.down("w")
                page.locator("#view").evaluate("(c) => c.blur()")
                page.keyboard.up("w")
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                state = page.locator("#state").inner_text()
                page.wait_for_timeout(200)
                assert page.locator("#state").inner_text() == state
                assert not errors and not external and not bad, (errors, external, bad)
                result = {"browser": browser.version, "requested_backend": "SwiftShader", "playthrough": "complete", "replay": "verified", "focus_pause": True, "pause_button": True, "keyboard_resume": True, "outbound_requests": external, "page_errors": errors, "failed_responses": bad}
                (OUT / "browser.json").write_text(json.dumps(result, indent=2) + "\n")
                print(json.dumps(result))
                browser.close()
        finally:
            server.shutdown()
            thread.join()
