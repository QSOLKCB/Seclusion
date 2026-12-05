"""Play stock and alternate road/air courses in the packaged Chromium workshop."""
import hashlib
import json
import os
from pathlib import Path
from city_browser import OUT, campaign_browser
from evidence_identity import source_identity

out = Path(os.environ.get('SECLUSION_MACHINE_PRACTICE_OUT', OUT / 'sec-206' / 'practice-browser'))
out.mkdir(parents=True, exist_ok=False)
report = {'format': 'seclusion.machine-practice.browser.v1', 'source': source_identity(), 'status': 'running', 'routes': []}
def persist():
    (out / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
persist()
try:
    with campaign_browser(viewport={'width': 1280, 'height': 960}) as (page, url):
        page.goto(url)
        page.wait_for_function("!document.querySelector('#play').disabled")
        page.click('#workshop-link')
        campaign = page.locator('#state')
        before = campaign.evaluate("el=>({...el.dataset})")
        dialog = page.locator('.machine-course')
        report['browser'] = page.context.browser.version
        for frame, course in [('courier','sprint'), ('dray','sprint'), ('shuttle','landing'), ('tern','landing')]:
            page.select_option('#machine-frame',frame)
            page.select_option('#machine-course',course)
            page.fill('#machine-seed','2096')
            page.click('#machine-test')
            page.wait_for_selector('.machine-course[open]')
            # Buttons and key commands must reach only the practice session.
            start_key = 'w' if course == 'sprint' else 'q'
            finish_key = 'Space' if course == 'sprint' else 'z'
            try:
                page.keyboard.down(start_key)
                predicate = "Number(d.z)<-2.7" if course == 'sprint' else "d.stage==='1'"
                page.wait_for_function(f"() => {{const d=document.querySelector('.machine-course').dataset;return {predicate}}}", timeout=15000)
                page.keyboard.up(start_key)
                page.keyboard.down(finish_key)
                page.wait_for_function("document.querySelector('.machine-course').dataset.phase==='clear'", timeout=10000)
            finally:
                page.keyboard.up(start_key)
                page.keyboard.up(finish_key)
            card = dialog.locator('[data-score]').inner_text()
            assert frame in card and 'clear' in card
            if frame in ('dray','tern'): assert 'Previous, same course and seed:' in card
            path = out / (frame + '.png')
            dialog.screenshot(path=path)
            report['routes'].append({'frame': frame, 'course': course, 'ticks': int(dialog.get_attribute('data-tick')), 'scorecard': card,
                                     'screenshot': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
            dialog.locator('[data-return]').click()
            assert dialog.evaluate('d => !d.open')
            assert campaign.evaluate("el=>({...el.dataset})") == before
            persist()
        # A held control and loss of focus discard input without charging the campaign.
        page.click('#machine-test')
        page.keyboard.down('q')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        page.keyboard.up('q')
        tick=dialog.get_attribute('data-tick')
        page.wait_for_timeout(180)
        assert tick==dialog.get_attribute('data-tick')
        page.keyboard.press('Escape')
        assert dialog.evaluate('d => !d.open')
        assert campaign.evaluate("el=>({...el.dataset})")==before
        report['focus']='blur paused held input; Escape closed the modal'
        report['campaign']='HUD state identical before and after each isolated run'
    assert source_identity()==report['source'], 'Source identity changed during qualification'
    report['status']='pass'
except BaseException as err:
    report.update(status='failed',error=repr(err))
    raise
finally:
    persist()
    print(json.dumps({'status':report['status'],'routes':len(report['routes']),'out':str(out)}))
