"""Native Chromium Free City board, playable courier route, trading and v6 vault.

Uses trusted keyboard controls and the UI; does not inject authoritative state.
The local server uses the Pages project prefix and blocks outside requests.
"""
import json
import time
from city_browser import OUT, campaign_browser
from evidence_identity import source_identity, environment

def verify_quota_recovery(page):
    # Force one metadata-size check on a real tick. The separate history stress
    # gate saturates actual journal bytes and verifies the aggregate limit.
    slot = "seclusion.campaign.v6"
    read_slot = "key => localStorage.getItem(key)"
    before = page.evaluate(read_slot, slot)
    tick = page.locator("#state").get_attribute("data-tick")
    assert before is not None
    page.evaluate("""() => {
        const encode = TextEncoder.prototype.encode;
        TextEncoder.prototype.encode = function(input) {
            if (input?.startsWith('{"rules":"seclusion.free-city.v1"') && input.includes('"commands":[]')) {
                TextEncoder.prototype.encode = encode;
                return {length: 3 * 1024 * 1024};
            }
            return encode.call(this, input);
        };
    }""")
    page.locator("#play").press("Enter")
    page.wait_for_function("document.querySelector('#status').textContent.includes('Replay byte budget')")
    assert page.locator("#state").inner_text().startswith("Paused")
    assert page.locator("#state").get_attribute("data-tick") == tick
    page.locator("#vault").evaluate("el => el.open = true")
    page.click("#save-local")
    assert page.locator("#status").inner_text().startswith("Campaign saved")
    assert page.evaluate(read_slot, slot) == before
    page.click("#free-city-link")
    page.click("#city-continue")
    page.locator("#vault").evaluate("el => el.open = true")
    page.click("#save-local")
    continued = json.loads(page.evaluate(read_slot, slot))["replay"]
    assert continued["anchor"] == json.loads(before)["replay"]
    assert continued["startTick"] == int(tick)
    return {"tick": int(tick), "admission": "injected segment byte limit",
            "save": "last accepted bytes preserved", "continuation": continued["segment"]}


source = source_identity()
report = {"format":"seclusion.free-city.browser.v1", "source":source, "environment":environment(), "status":"running", "workload":"sec-205-native-courier.v1"}
OUT.mkdir(exist_ok=True)
(OUT / "free-city-browser.json").write_text(json.dumps(report,indent=2)+"\n")
try:
    s = "document.querySelector('#state').dataset"
    with campaign_browser(viewport={"width": 1280, "height": 960}, accept_downloads=True) as (page, url):
        page.goto(url)
        page.wait_for_function("!document.querySelector('#play').disabled")
        vault = page.locator('#vault')
        vault.evaluate('el => el.open = true')
        # Retain both historical slots while the new edition plays and saves.
        page.click('#save-local')
        page.click('#save-local')
        assert page.evaluate("localStorage.getItem('seclusion.campaign.v5.backup') !== null")
        vault.evaluate('el => el.open = false')
        page.click("#city-start")
        page.wait_for_function(f"{s}.city === 'true'")
        assert page.locator(".city-contract").count() == 8
        courier = page.locator('.city-contract').filter(has=page.locator('#city-job-courier'))
        assert courier.get_attribute("data-status") == "AVAILABLE"
        assert courier.locator('button').is_disabled(), 'remote acceptance unavailable'
        started = time.monotonic()

        def wait(predicate):
            try:
                page.wait_for_function(f"() => {{const s={s}; return {predicate};}}", timeout=45000)
            except Exception:
                observation = page.evaluate("({...document.querySelector('#state').dataset,status:document.querySelector('#status').textContent})")
                (OUT / "free-city-browser-failure.json").write_text(json.dumps({"predicate": predicate, "observation": observation}, indent=2))
                raise

        def resume():
            if not page.locator('#state').inner_text().startswith('Live'):
                page.locator('#play').press('Enter')
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")

        def move(key, predicate):
            resume()
            page.keyboard.down(key)
            try:
                wait(predicate)
            finally:
                page.keyboard.up(key)

        def pause():
            page.keyboard.press('Escape')
            page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")

        def interact():
            resume()
            previous = int(page.locator('#state').get_attribute('data-tick'))
            page.keyboard.press('e')
            wait(f"Number(s.tick)>{previous}")

        move('d', 'Number(s.x)>=3.15')
        pause()
        page.locator('#free-city').evaluate('el=>el.open=true')
        courier.locator('button').click()
        assert courier.get_attribute('data-status') == 'ACCEPTED'
        page.locator('#free-city').screenshot(path=OUT / 'free-city-contract-board.png')
        interact()
        page.wait_for_function("document.querySelector('#status').textContent.startsWith('Contract active')")
        pause()
        assert courier.get_attribute('data-status') == 'ACTIVE'
        assert 'Exchange Pouch' in page.locator('#city-cargo').inner_text()
        # The ordinary north route remains continuous; the contact is west of the
        # original finale, so this optional job never grants original story progress.
        move('s', 'Number(s.z)>=54')
        move('a', 'Number(s.x)<=-2.55')
        interact()
        page.wait_for_function("document.querySelector('#status').textContent.startsWith('Objective recorded')")
        pause()
        page.locator('.viewport').screenshot(path=OUT / 'free-city-exchange-delivery.png')
        assert page.locator('#state').get_attribute('data-finale') == 'pending'
        # An actual accessible Guild interior, traversed through its doorway.
        move('w', 'Number(s.z)<=44')
        move('a', 'Number(s.x)<=-10')
        move('w', 'Number(s.z)<=37.4')
        pause()
        page.locator('.viewport').screenshot(path=OUT / 'free-city-guild-interior.png')
        move('s', 'Number(s.z)>=44')
        move('d', 'Number(s.x)>=3.15')
        move('w', 'Number(s.z)<=24.1')
        interact()
        wait("s.completedContracts==='1'")
        pause()
        assert courier.get_attribute('data-status') == 'COMPLETED'
        assert page.locator('#state').get_attribute('data-credits') == '45'
        assert page.locator('#state').get_attribute('data-completed-contracts') == '1'
        page.select_option('#city-market', 'garage09')
        page.select_option('#city-commodity', 'alloy')
        before_stock = page.locator('#city-stock').inner_text()
        page.click('#city-buy')
        assert 'Salvaged alloy × 1' in page.locator('#city-cargo').inner_text()
        page.click('#city-sell')
        assert page.locator('#city-stock').inner_text() == before_stock
        assert int(page.locator('#state').get_attribute('data-credits')) < 45
        page.locator('#vault').evaluate('el=>el.open=true')
        page.click('#save-local')
        page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
        credits = page.locator('#state').get_attribute('data-credits')
        with page.expect_download() as save:
            page.click('#export-save')
        save.value.save_as(OUT / 'free-city-browser-save.json')
        with page.expect_download() as replay:
            page.click('#export')
        replay.value.save_as(OUT / 'free-city-browser-replay.json')
        page.reload()
        page.wait_for_function("!document.querySelector('#play').disabled")
        page.locator('#vault').evaluate('el=>el.open=true')
        page.click('#load-local')
        wait("s.city==='true'&&s.completedContracts==='1'")
        assert page.locator('#state').get_attribute('data-credits') == credits
        page.locator('#import').set_input_files(OUT / 'free-city-browser-replay.json')
        page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified')")
        page.click('#free-city-link')
        page.locator('#free-city').screenshot(path=OUT / 'free-city-journal-restored.png')
        result = {"format": "seclusion.free-city.browser.v1", "source":source, "environment":environment(), "workload":"sec-205-native-courier.v1", "browser": page.context.browser.version,
                  "renderer": "SwiftShader", "controls": "trusted keyboard plus native board/trade/vault controls",
                  "contract": "courier completed once", "interior": "Guild office entered through door",
                  "trade": "buy/sell conserved stock; spread charged", "save": "v6 restored", "replay": "verified",
                  "wallSeconds": time.monotonic()-started, "ownerPlaythrough": False,
                  "state": page.locator('#state').evaluate('el=>({...el.dataset})')}
        vault.evaluate('el => el.open = true')
        for key in ('seclusion.campaign.v5', 'seclusion.campaign.v5.backup', 'seclusion.campaign.v6'):
            page.select_option('#stored-slot', key)
            page.click('#load-stored')
            assert page.locator('#status').inner_text().startswith('Campaign restored')
            assert page.locator('#state').get_attribute('data-city') == ('true' if key.endswith('v6') else 'false')
        result['slotSelection'] = 'Patrol primary and backup and Free City primary loaded with both editions present'
        result['quotaRecovery'] = verify_quota_recovery(page)
        assert source_identity() == source, "Source changed during browser execution"
        report.update(result, status='pass')
        print(json.dumps(result))
except Exception as error:
    report.update(status="fail", error=str(error))
    raise
finally:
    (OUT / "free-city-browser.json").write_text(json.dumps(report, indent=2)+"\n")
