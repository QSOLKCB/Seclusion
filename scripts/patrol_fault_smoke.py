"""Exercise both patrol invariant failures through the packaged campaign UI."""
import hashlib
import json
from city_browser import OUT, campaign_browser

STATE = "document.querySelector('#state').dataset"
STATUS = "document.querySelector('#status').textContent"
SLOTS = """() => ['', '.backup', '.damaged'].map(suffix =>
    localStorage.getItem('seclusion.campaign.v5' + suffix))"""


def inject_patrol_faults(route):
    # Change the candidate inputs at their producers. The packaged predicates,
    # commit boundaries and application failure handlers execute as shipped.
    response = route.fetch()
    assert response.ok, response.status
    source = response.text()
    for marker, fixture in (
        (" return {patrols:Object.freeze(next)",
         " if(globalThis.patrolFixtureFault==='state') next[0]={...next[0],hp:next[0].hp+1};\n"
         " return {patrols:Object.freeze(next)"),
        (" for(const p of PATROLS){",
         " const fixture={'space-wall':{b:[-11,22.1]},'space-boundary':{a:[50,22.1],b:[50,25]}}[globalThis.patrolFixtureFault];\n"
         " const lanes=fixture?[{...PATROLS[0],...fixture},...PATROLS.slice(1)]:PATROLS;\n"
         " for(const p of lanes){"),
    ):
        assert source.count(marker) == 1, marker
        source = source.replace(marker, fixture)
    route.fulfill(response=response, body=source)


def open_vault(page):
    page.locator("#vault").evaluate("el => el.open = true")


def start_live(page):
    page.click("#play")
    page.wait_for_function("document.pointerLockElement?.dataset.captured === 'true'")
    page.wait_for_function("document.querySelector('#audio-state').dataset.track !== ''")


def assert_paused(page, snapshot):
    page.wait_for_function("!document.pointerLockElement")
    # Give any incorrectly retained animation callback a chance to publish.
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    assert page.locator("#state").inner_text().startswith("Paused")
    assert page.evaluate(f"() => ({{...{STATE}}})") == snapshot
    audio = page.locator("#audio-state").evaluate("el => ({...el.dataset})")
    assert (audio["track"], audio["engine"], audio["voices"]) == ("", "", "0")


def verify_retained_replay(page, fixture, tick):
    path = OUT / f"city-patrol-{fixture}-fault-replay.json"
    with page.expect_download() as exported:
        page.click("#export")
    exported.value.save_as(path)
    payload = path.read_bytes()
    replay = json.loads(payload)
    assert replay["result"]["tick"] == len(replay["commands"]) == tick
    assert replay["result"]["patrols"][0]["hp"] == 2
    page.locator("#import").set_input_files(path)
    page.wait_for_function(f"{STATUS}.startsWith('Verified {tick} ticks')")
    return {"retainedTick": tick, "replaySha256": hashlib.sha256(payload).hexdigest()}


with campaign_browser(viewport={"width": 1200, "height": 900}, accept_downloads=True) as (page, url):
    page.route(url + "src/city/patrols.js", inject_patrol_faults)
    page.goto(url)
    page.wait_for_function("!document.querySelector('#play').disabled")
    open_vault(page)
    page.click("#save-local")
    page.wait_for_function(f"{STATUS}.includes('saved locally')")
    saved_slots = page.evaluate(SLOTS)
    assert json.loads(saved_slots[0])["version"] == 5

    page.locator("#settings").evaluate("el => el.open = true")
    page.click("#audio-enable")
    page.wait_for_function("document.querySelector('#audio-state').dataset.status === 'ready'")
    start_live(page)
    state_before = page.evaluate(f"""() => {{
        window.patrolFixtureFault = 'state';
        return {{...{STATE}}};
    }}""")
    page.wait_for_function(f"{STATUS}.startsWith('INV-STATE-205:')")
    state_failure = page.locator("#status").inner_text()
    assert_paused(page, state_before)
    assert page.locator("#play").is_disabled()
    page.evaluate("delete window.patrolFixtureFault")
    page.click("#save-local")
    assert "Faulted run" in page.locator("#status").inner_text()
    assert page.evaluate(SLOTS) == saved_slots
    state_receipt = verify_retained_replay(page, "state", int(state_before["tick"]))
    page.click("#load-local")
    page.wait_for_function(f"{STATUS}.startsWith('Campaign restored') && Number({STATE}.tick) === 0")
    assert page.locator("#play").is_enabled()

    space_receipts = {}
    for fixture in ("space-wall", "space-boundary"):
        start_live(page)
        space_before = page.evaluate(f"""fixture => {{
            const before = {{...{STATE}}};
            window.patrolFixtureFault = fixture;
            document.querySelector('#reset').click();
            return before;
        }}""", fixture)
        failure = "INV-SPACE-205: Patrol lane garage-watch"
        actual = page.locator("#status").inner_text()
        assert actual == failure, (fixture, actual)
        assert_paused(page, space_before)
        assert page.evaluate(SLOTS) == saved_slots
        page.evaluate("delete window.patrolFixtureFault")
        space_receipts[fixture] = {"diagnostic": failure,
                                   **verify_retained_replay(page, fixture, int(space_before["tick"]))}

    page.click("#reset")
    page.wait_for_function(f"!document.querySelector('#play').disabled && Number({STATE}.tick) === 0")
    start_live(page)
    page.keyboard.press("Escape")
    page.wait_for_function("!document.pointerLockElement")
    (OUT / "city-patrol-faults.json").write_text(json.dumps({
        "browser": page.context.browser.version,
        "state": {"diagnostic": state_failure, **state_receipt, "recovery": "stored checkpoint restored"},
        "space": {**space_receipts, "recovery": "campaign restarted and resumed"},
    }, indent=2))
