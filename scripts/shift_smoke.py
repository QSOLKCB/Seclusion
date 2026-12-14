"""Exercise classic drives and a Night Fares purchase through packaged Chromium."""
import argparse
import hashlib
import json
import time
from importlib.metadata import version
from pathlib import Path

from city_browser import campaign_browser
from evidence_identity import source_identity


SLOT = 'seclusion.shift.v1'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def drive(page, base, out, checks):
    road = page.locator('#road')
    press = page.keyboard.press

    def state():
        return road.evaluate('canvas => ({...canvas.dataset})')

    def wait(test, value=None, timeout=30000):
        page.wait_for_function(
            "v => {const d = document.querySelector('#road').dataset; return " + test + "}",
            arg=value, timeout=timeout)

    def paused():
        wait("d.active === 'false'")
        tick = state()['tick']
        page.wait_for_timeout(200)
        assert state()['tick'] == tick, 'Paused cab advanced'

    page.goto(base + '?classic')
    page.wait_for_function("!document.querySelector('#play').disabled")
    page.screenshot(path=out / 'root.png')
    page.click('#drive')
    page.wait_for_url(base + 'shift/?classic')
    road.wait_for()
    wait("d.active === 'true' && +d.tick > 0")
    initial = checks['start'] = state()
    assert (initial['actors'], initial['hostiles']) == ('30', '10')
    assert float(initial['z']) == 0 and initial['carrying'] == 'false'
    assert initial['fares'] == '0' and initial['camera'] == 'chase'
    page.screenshot(path=out / 'street.png')

    page.keyboard.down('w')
    page.keyboard.down('f')
    try:
        wait("d.carrying === 'true'", timeout=120000)
        checks['pickup'] = state()
        page.screenshot(path=out / 'driving.png')
        wait("+d.fares === 1 && +d.z < -450", timeout=120000)
        press('Escape')
    finally:
        page.keyboard.up('f')
        page.keyboard.up('w')
    paused()
    fare = checks['delivery'] = state()
    assert fare['carrying'] == 'false' and int(fare['credits']) >= 150
    assert int(fare['shots']) > 0 and int(fare['kills']) >= 1 and int(fare['hull']) > 0
    press('Escape')
    wait("d.active === 'true' && +d.tick > v", int(fare['tick']))
    press('c')
    wait("d.camera === 'hood'")
    press('c')
    wait("d.camera === 'chase'")
    press('m')
    page.locator('#atlas').wait_for(state='visible')
    paused()
    page.screenshot(path=out / 'map.png')
    press('m')
    page.locator('#atlas').wait_for(state='hidden')
    if state()['active'] == 'false':
        press('Escape')
    wait("d.active === 'true'")

    width = road.evaluate('c => c.width')
    page.set_viewport_size({'width': 800, 'height': 600})
    page.wait_for_function("w => {const c = document.querySelector('#road');"
                           "return c.width > 0 && c.width < w && c.clientWidth <= 800}", arg=width)
    sound = page.locator('#sound')
    before = sound.evaluate('e => [e.textContent, e.getAttribute("aria-pressed")]')
    sound.click()
    page.wait_for_function("""v => {const e = document.querySelector('#sound');
        return e.textContent !== v[0] || e.getAttribute('aria-pressed') !== v[1]}""", arg=before)
    checks['sound'] = sound.get_attribute('aria-pressed')
    assert checks['sound'] == 'true'

    page.click('#pause')
    paused()
    saved = checks['saved'] = state()
    page.click('#save')
    page.wait_for_function("key => localStorage.getItem(key) !== null", arg=SLOT)
    raw = page.evaluate("key => localStorage.getItem(key)", SLOT)
    assert json.loads(raw)['result']['tick'] == int(saved['tick'])
    press('Escape')
    wait("d.active === 'true'")

    # Headless Chromium keeps background tabs focused. Dispatch only the window
    # lifecycle event while the native key is still down, then check cancellation.
    page.keyboard.down('f')
    try:
        wait("+d.shots > v", int(saved['shots']))
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        paused()
        stopped = checks['blur'] = state()
        press('Escape')
        wait("+d.tick >= v", int(stopped['tick']) + 20)
        assert state()['shots'] == stopped['shots'], 'Held fire survived blur'
    finally:
        page.keyboard.up('f')

    page.click('#pause')
    paused()
    page.click('#load')
    wait("d.tick === v && d.active === 'false'", saved['tick'])
    restored = checks['restored'] = state()
    for key in ('seed', 'tick', 'x', 'z', 'fares', 'carrying', 'hull', 'shots', 'kills', 'credits'):
        assert restored[key] == saved[key], key
    # A context reset cannot advance a paused drive or clear its recording.
    page.evaluate('''() => {
        const gl = document.querySelector('#road').getContext('webgl2');
        window.loss = gl.getExtension('WEBGL_lose_context');
        window.loss.loseContext();
    }''')
    page.wait_for_function("document.querySelector('#message').textContent.startsWith('Graphics lost')")
    page.evaluate('window.loss.restoreContext()')
    page.wait_for_function("document.querySelector('#message').textContent === 'Graphics restored.'")
    paused()
    assert state() == restored
    checks['contextRecovery'] = True
    # Corrupt only this isolated browser context's stored result.
    corrupt = page.evaluate("""key => {
        const data = JSON.parse(localStorage.getItem(key));
        data.result.credits++;
        const text = JSON.stringify(data);
        localStorage.setItem(key, text);
        return text;
    }""", SLOT)
    page.click('#load')
    page.wait_for_function("() => /invalid|failed|error|mismatch/i.test(document.querySelector('#message').textContent)")
    checks['rejection'] = page.locator('#message').inner_text()
    assert state() == restored
    assert page.evaluate("key => localStorage.getItem(key)", SLOT) == corrupt
    page.click('#save')
    page.wait_for_function("document.querySelector('#message').textContent.startsWith('Save failed')")
    assert page.evaluate("key => localStorage.getItem(key)", SLOT) == corrupt
    assert page.evaluate("key => localStorage.getItem(key+'.backup')", SLOT) is None

    with page.expect_download() as download:
        page.locator('#menu summary').click()
        page.click('#export')
    recording = out / 'shift.json'
    download.value.save_as(recording)
    assert recording.read_text() == raw
    page.click('#remix')
    wait("d.active === 'true' && d.seed !== v", saved['seed'])
    checks['newLayout'] = state()
    press('Escape')
    paused()
    page.locator('#file').set_input_files(recording)
    wait("d.active === 'false' && d.seed === v", saved['seed'])
    assert state() == restored
    checks['portableSha256'] = digest(recording)

    # Protect even a malformed backup, then create two distinct valid slots.
    page.evaluate("""([key,a,b]) => {
        localStorage.setItem(key,a);
        localStorage.setItem(key+'.backup',b);
    }""", [SLOT, raw, corrupt])
    page.click('#save')
    page.wait_for_function("document.querySelector('#message').textContent.includes('Invalid backup')")
    slots = "key => [localStorage.getItem(key),localStorage.getItem(key+'.backup')]"
    assert page.evaluate(slots, SLOT) == [raw, corrupt]
    page.evaluate("key => localStorage.removeItem(key+'.backup')", SLOT)
    page.click('#remix')
    wait("d.active === 'true' && d.seed !== v", saved['seed'])
    press('Escape')
    paused()
    page.click('#save')
    page.wait_for_function("document.querySelector('#message').textContent.startsWith('Shift saved')")
    before_failure = page.evaluate(slots, SLOT)
    assert before_failure[0] != raw and before_failure[1] == raw

    # Simulate a quota failure after the backup write. Only the primary
    # setItem throws. The original method is restored in this isolated page.
    press('Escape')
    wait("d.active === 'true' && +d.tick > v", json.loads(before_failure[0])['result']['tick'])
    press('Escape')
    paused()
    page.evaluate("""key => {
        window.realWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if(k===key) throw new DOMException('Simulated quota', 'QuotaExceededError');
            return window.realWrite.call(this,k,v);
        };
    }""", SLOT)
    try:
        page.click('#save')
        page.wait_for_function("document.querySelector('#message').textContent.includes('Simulated quota')")
        assert page.evaluate(slots, SLOT) == before_failure
        checks['quotaRollback'] = True
    finally:
        page.evaluate("() => { Storage.prototype.setItem = window.realWrite; delete window.realWrite; }")

    # A fresh cockpit drive must leave both verified slots untouched. The
    # original keyboard-only drive above still exports a v1 recording.
    assert json.loads(raw)['rules'] == 'seclusion.shift.v1'
    page.set_viewport_size({'width': 1280, 'height': 800})
    page.goto(base + '?classic')
    page.click('#cockpit-shift')
    page.wait_for_url(base + 'shift/?view=cockpit&classic')
    road.wait_for()
    wait("d.active === 'true' && d.camera === 'cockpit' && +d.tick > 0")
    cockpit = checks['cockpit'] = {'start': state()}
    assert cockpit['start']['aim'] == 'assist'
    assert page.locator('#dashboard').is_visible() and page.locator('#sight').is_visible()
    page.screenshot(path=out / 'cockpit.png')
    press('v')
    wait("d.camera === 'chase'")
    assert not page.locator('#dashboard').is_visible()
    page.click('#combat')
    wait("d.camera === 'cockpit'")
    box = road.bounding_box()
    page.mouse.move(box['x'] + .78 * box['width'], box['y'] + .48 * box['height'])
    wait("+d.aim > 0 && +d.aim <= 240")
    aimed = state()
    assert aimed['shots'] == cockpit['start']['shots']
    page.mouse.down()
    try:
        wait("+d.shots > v", int(aimed['shots']))
        manual = cockpit['manual'] = state()
        assert 0 < int(manual['aim']) <= 240
    finally:
        page.mouse.up()
    press('r')
    wait("d.aim === 'assist'")
    assisted = state()
    page.keyboard.down('w')
    page.keyboard.down('f')
    try:
        wait("d.carrying === 'true' && +d.shots > v[0] && +d.hits > v[1]",
             [int(assisted['shots']), int(assisted['hits'])], timeout=120000)
        cockpit['pickup'] = state()
        assert cockpit['pickup']['camera'] == 'cockpit' and cockpit['pickup']['aim'] == 'assist'
        press('Escape')
    finally:
        page.keyboard.up('f')
        page.keyboard.up('w')
    paused()
    recorded = state()
    with page.expect_download() as download:
        page.locator('#menu summary').click()
        page.click('#export')
    recording = out / 'cockpit.json'
    download.value.save_as(recording)
    data = json.loads(recording.read_text())
    assert data['rules'] == 'seclusion.shift.v2'
    assert data['result']['tick'] == int(recorded['tick'])
    # The first v2 command must carry the bearing shown during the mouse shot.
    start = data['commands'].index('~') + 2
    assert int(data['commands'][start:start + 2], 36) - 240 == int(manual['aim'])
    press('Escape')
    wait("d.active === 'true' && +d.tick > v", int(recorded['tick']))
    press('Escape')
    paused()
    page.locator('#file').set_input_files(recording)
    wait("d.active === 'false' && d.tick === v", recorded['tick'])
    replayed = cockpit['restored'] = state()
    for key in ('seed', 'tick', 'x', 'z', 'carrying', 'fares', 'hull', 'shots', 'hits', 'kills', 'credits'):
        assert replayed[key] == recorded[key], key
    cockpit['portableSha256'] = digest(recording)
    assert page.evaluate(slots, SLOT) == before_failure


def night_fares(page, base, out, checks, legacy=False):
    if legacy:
        out = out / 'legacy'
        out.mkdir()
    night = checks['night' if legacy else 'afterglow'] = {}
    press = page.keyboard.press
    road = page.locator('#road')
    desk = page.locator('#desk')
    arc = desk.locator('[data-service="arc"]')

    def state():
        return road.evaluate('canvas => ({...canvas.dataset})')

    def open_desk(key):
        press(key)
        desk.wait_for(state='visible')
        assert state()['active'] == 'false'

    def close_desk():
        press('Escape')
        desk.wait_for(state='hidden')
        page.wait_for_selector('#road[data-active="true"]')

    # Remove only the two classic slots created in this isolated test context.
    page.evaluate("""key => {
        localStorage.removeItem(key);
        localStorage.removeItem(key + '.backup');
    }""", SLOT)
    if legacy:
        page.goto(base + 'shift/?night')
    else:
        page.goto(base)
        page.click('#drive')
        page.wait_for_url(base + 'shift/')
    page.wait_for_selector('#road[data-active="true"]')
    initial = night['start'] = state()
    assert initial['weapon'] == 'pulse' and initial['selected'] == '0'
    assert initial['credits'] == initial['fares'] == '0' and initial['carrying'] == 'false'
    page.click('#sound')
    page.wait_for_selector('#sound[aria-pressed="true"]')
    night['sound'] = True

    # The pause menu advertises the same shortcuts as the in-cab controls.
    for key, panel in (('b', '#offers'), ('g', '#parts')):
        press('Escape')
        page.locator('#menu').wait_for(state='visible')
        tick = state()['tick']
        open_desk(key)
        assert page.locator('#menu').is_hidden() and desk.locator(panel).is_visible()
        assert state()['tick'] == tick
        close_desk()

    for choice in ('1', '0'):
        open_desk('b')
        if choice == '1':
            page.screenshot(path=out / 'night-fares.png')
        desk.locator(f'[data-service="fare{choice}"]').click()
        desk.wait_for(state='hidden')
        page.wait_for_selector(f'#road[data-active="true"][data-selected="{choice}"]')
        night['fare' + choice] = state()
    open_desk('g')
    assert arc.is_disabled()
    close_desk()

    page.keyboard.down('w')
    page.keyboard.down('f')
    try:
        page.wait_for_selector('#road[data-carrying="true"]', timeout=120000)
        pickup = night['pickup'] = state()
        assert pickup['credits'] == pickup['fares'] == '0' and int(pickup['shots']) > 0
        page.screenshot(path=out / 'night-passenger.png')
        page.wait_for_selector('#road[data-fares="1"]', timeout=120000)
        open_desk('g')
    finally:
        page.keyboard.up('f')
        page.keyboard.up('w')
    paid = night['delivery'] = state()
    assert paid['carrying'] == 'false' and int(paid['credits']) in (220, 270)
    assert arc.is_enabled()
    page.screenshot(path=out / 'night-garage.png')
    arc.click()
    page.wait_for_selector('#road[data-weapon="arc"]')
    fitted = night['fitted'] = state()
    assert desk.is_visible() and fitted['active'] == 'false' and fitted['tick'] == paid['tick']
    assert int(fitted['credits']) == int(paid['credits']) - 180
    close_desk()
    for key, weapon in (('x', 'pulse'), ('2', 'arc'), ('1', 'pulse'), ('x', 'arc')):
        press(key)
        page.wait_for_selector(f'#road[data-weapon="{weapon}"]')
        changed = state()
        assert changed['active'] == 'true' and changed['credits'] == fitted['credits']
    page.keyboard.down('f')
    try:
        page.wait_for_function("n => +document.querySelector('#road').dataset.shots > n",
                               arg=int(fitted['shots']))
        press('Escape')
    finally:
        page.keyboard.up('f')
    page.locator('#menu').wait_for(state='visible')
    saved = night['saved'] = state()
    assert saved['weapon'] == 'arc' and saved['credits'] == fitted['credits']
    with page.expect_download() as download:
        page.locator('#menu summary').click()
        page.click('#export')
    recording = out / 'night.json'
    download.value.save_as(recording)
    data = json.loads(recording.read_text())
    assert data['rules'] == ('seclusion.shift.v3' if legacy else 'seclusion.shift.v4')
    assert data['result']['tick'] == int(saved['tick'])

    # Restart first, so a rejected or ineffective import cannot pass on stale state.
    page.click('#restart')
    page.wait_for_selector('#road[data-active="true"][data-weapon="pulse"][data-credits="0"]')
    press('Escape')
    page.locator('#menu').wait_for(state='visible')
    page.locator('#file').set_input_files(recording)
    page.wait_for_selector('#road[data-active="false"][data-weapon="arc"]')
    restored = night['restored'] = state()
    for key in ('seed', 'tick', 'x', 'z', 'hull', 'shots', 'hits', 'kills', 'credits',
                'weapon', 'selected', 'fares', 'carrying'):
        assert restored[key] == saved[key], key
    # Check the full recording too, including passenger offers and transaction order.
    with page.expect_download() as replay:
        if not page.locator('#export').is_visible():
            page.locator('#menu summary').click()
        page.click('#export')
    night['portableSha256'] = digest(recording)
    assert digest(replay.value.path()) == night['portableSha256']


def driver_setup(page, base, package, checks):
    """A synthetic standard pad exercises the same polling path as a controller."""
    page.goto(base + 'shift/')
    page.wait_for_selector('#road[data-active="true"]')
    page.evaluate("""() => {
      const pad = {mapping:'standard', connected:true, index:0, id:'fixture',
        axes:[0,0,0,0], buttons:Array.from({length:16},()=>({pressed:false}))};
      pad.buttons[0].pressed=true;
      window.pad=pad;
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    }""")

    def frames():
        page.evaluate("() => new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")

    def button(index, down):
        page.evaluate("([i,v]) => {window.pad.buttons[i].pressed=v}", [index, down])
        frames()

    def tap(index):
        button(index, True)
        button(index, False)

    road = page.locator('#road')
    frames()
    assert road.get_attribute('data-shots') == '0'
    button(0, False)
    tap(4)
    assert page.locator('#offers').is_visible()
    assert 'Malik Flux' in page.locator('#offers').text_content()
    tap(13)
    tap(1)
    assert road.get_attribute('data-active') == 'true'
    tap(5)
    assert page.locator('[data-service="comet"]').is_disabled()
    tap(1)
    tap(9)
    page.locator('#menu summary').click()
    for field, value in [('steering', 'steady'), ('layout', 'arcade'), ('zone', '0.24'),
                         ('detail', 'retro'), ('station', 'glass')]:
        page.select_option('#' + field, value)
    page.click('#listen')
    page.wait_for_selector('#sound[aria-pressed="true"]')
    assert road.evaluate('e=>e.width') <= 960
    tap(9)
    button(0, True)
    page.wait_for_function("Number(document.querySelector('#road').dataset.z)<0")
    assert road.get_attribute('data-shots') == '0'
    button(0, False)
    tap(7)
    assert int(road.get_attribute('data-shots')) > 0
    tap(13)
    assert page.locator('#station').input_value() == 'shift'
    page.evaluate("""() => {
      const e = new Event('gamepaddisconnected');
      e.gamepad=window.pad;
      window.pad.connected=false;
      window.dispatchEvent(e);
    }""")
    assert page.locator('#menu').is_visible()
    page.reload()
    page.wait_for_selector('#road[data-active="true"]')
    assert page.locator('#layout').input_value() == 'arcade'
    assert page.locator('#station').input_value() == 'shift'
    assert page.locator('#sound').get_attribute('aria-pressed') == 'false'
    page.keyboard.press('Escape')
    sample = package / 'docs/evidence/open-streets/comet-drive.json'
    page.locator('#file').set_input_files(sample)
    page.wait_for_selector('#road[data-active="false"][data-weapon="comet"][data-fares="5"]')
    assert road.get_attribute('data-credits') == '260'
    page.click('#resume')
    page.keyboard.down('f')
    try:
        page.wait_for_function("Number(document.querySelector('#road').dataset.hits)>0")
    finally:
        page.keyboard.up('f')
    checks['comet'] = digest(sample)
    checks['syntheticPad'] = {'device': 'standard fixture', 'settingsRestored': True}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package', type=Path, required=True)
    cli.add_argument('--out', type=Path, required=True)
    args = cli.parse_args()
    package, out = args.package.resolve(), args.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    manifest = package / 'PACKAGE-MANIFEST.json'
    report = {'format': 'seclusion.shift.browser.v1', 'source': source_identity(), 'status': 'running',
              'driverSha256': digest(Path(__file__)), 'packageManifestSha256': digest(manifest),
              'playwright': version('playwright'), 'renderer': 'SwiftShader', 'checks': {}}
    start = time.monotonic()
    try:
        for file in json.loads(manifest.read_text())['files']:
            assert digest(package / file['path']) == file['sha256'], file['path']
        with campaign_browser(package, viewport={'width': 1280, 'height': 800}) as (page, base):
            report['chromium'] = page.context.browser.version
            try:
                drive(page, base, out, report['checks'])
                night_fares(page, base, out, report['checks'], legacy=True)
                night_fares(page, base, out, report['checks'])
                driver_setup(page, base, package, report['checks'])
            except Exception:
                try:
                    report['failureState'] = page.evaluate("""() => ({
                        ...document.querySelector('#road')?.dataset,
                        message: document.querySelector('#message')?.textContent,
                        focused: document.hasFocus(), hidden: document.hidden
                    })""")
                    page.screenshot(path=out / 'failure.png', timeout=5000)
                except Exception as diagnostic:
                    report['diagnosticError'] = repr(diagnostic)
                raise
        report['status'] = 'passed'
    except BaseException as error:
        report.update(status='failed', error=repr(error))
        raise
    finally:
        report['seconds'] = round(time.monotonic() - start, 3)
        report['screenshots'] = {p.name: digest(p) for p in sorted(out.glob('*.png'))}
        (out / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
        print(report['status'], out)


if __name__ == '__main__':
    main()
