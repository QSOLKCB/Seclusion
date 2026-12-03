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
                page.goto(origin + "/Seclusion/foundry/")
                page.wait_for_function("!document.querySelector('#play').disabled")
                draft = page.locator("#draft")
                accepted = page.locator("#accepted")
                initial = accepted.inner_text()
                # Author an extra building through the placement form, then apply.
                page.locator("#entity-id").fill("browser-tower")
                page.locator("#put").click()
                edited = json.loads(draft.input_value())
                assert any(b["id"] == "browser-tower" for b in edited["buildings"])
                edited["title"] = "Browser Relay City"
                draft.fill(json.dumps(edited))
                page.locator("#apply").click()
                assert "Browser Relay City" in accepted.inner_text()
                assert "3 buildings" in accepted.inner_text()
                old_accepted = accepted.inner_text()
                # Invalid draft and dangling mission references cannot replace the accepted scene.
                invalid = json.loads(draft.input_value())
                invalid["mission"]["exit"] = "missing"
                draft.fill(json.dumps(invalid))
                page.locator("#apply").click()
                assert "Rejected" in page.locator("#edit-status").inner_text()
                assert accepted.inner_text() == old_accepted
                page.locator("#revert").click()
                with page.expect_download() as pack_download:
                    page.locator("#export-pack").click()
                pack_download.value.save_as(OUT / "foundry-pack.json")
                page.locator("#import-pack").set_input_files(OUT / "foundry-pack.json")
                page.wait_for_function("document.querySelector('#edit-status').textContent.includes('Imported draft')")
                page.locator("#apply").click()
                assert accepted.inner_text() == old_accepted
                page.locator("#map").screenshot(path=str(OUT / "foundry-map.png"))
                play = page.locator("#play")
                play.click()
                def wait(expr):
                    page.wait_for_function("() => {const s=document.querySelector('#state').dataset;return " + expr + ";}")
                def advance(z):
                    page.keyboard.down("w")
                    try:
                        wait("Number(s.z) <= " + str(z))
                    finally:
                        page.keyboard.up("w")
                    page.keyboard.press("e")
                advance(34.2)
                wait("s.mask === '1'")
                # Exercise real Pause pointer focus transfer.
                play.click()
                wait("document.querySelector('#state').textContent.startsWith('Paused')")
                tick = page.locator("#state").get_attribute("data-tick")
                page.wait_for_timeout(200)
                assert page.locator("#state").get_attribute("data-tick") == tick
                play.click()
                advance(18.2)
                wait("s.mask === '3'")
                advance(8.2)
                wait("s.phase === 'extracted'")
                page.locator("#view").screenshot(path=str(OUT / "foundry-playtest.png"))
                with page.expect_download() as replay:
                    page.locator("#export-run").click()
                replay.value.save_as(OUT / "foundry-run.json")
                tape = json.loads((OUT / "foundry-run.json").read_text())
                assert tape["pack"]["title"] == "Browser Relay City"
                assert tape["result"]["phase"] == "extracted"
                page.locator("#import-run").set_input_files(OUT / "foundry-run.json")
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified ')")
                assert not errors and not external and not bad, (errors, external, bad)
                result = {"browser": browser.version, "requested_backend": "SwiftShader", "authored_pack": tape["pack"]["id"], "phase": "extracted", "replay": "verified", "invalid_draft_retained": True, "pause": True, "outbound_requests": external, "page_errors": errors, "failed_responses": bad}
                (OUT / "foundry-browser.json").write_text(json.dumps(result, indent=2) + "\n")
                print(json.dumps(result))
                browser.close()
        finally:
            server.shutdown()
            thread.join()
