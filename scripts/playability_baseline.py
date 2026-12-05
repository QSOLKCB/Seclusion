"""Record owner-reported paths against an immutable packaged pre-fix build.

These observations are reproduction evidence, not owner acceptance. Gameplay
uses browser keyboard/mouse input. Fixture setup is separately labelled.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import sys
import time


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package', type=Path, required=True)
    cli.add_argument('--baseline-source', type=Path, required=True)
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--live', action='store_true')
    args = cli.parse_args()
    folder = args.out.resolve()
    folder.mkdir(parents=True, exist_ok=False)
    sys.path.insert(0, str(args.baseline_source.resolve() / 'scripts'))
    from city_browser import campaign_browser, FLAGS
    from playwright.sync_api import sync_playwright
    sha = lambda data: hashlib.sha256(data).hexdigest()
    report = {'format': 'seclusion.playability-baseline.v1', 'status': 'running',
              'commit': 'f0aebdab95b5c8f64ac6580a8e6fadd090a5ad7c',
              'tree': 'b233a281720ba447df484be39154d3f5998c047b',
              'packageManifestSha256': sha((args.package / 'PACKAGE-MANIFEST.json').read_bytes()),
              'driverSha256': sha(Path(__file__).read_bytes()),
              'playwright': importlib.metadata.version('playwright'),
              'observations': [], 'limitations': ['Automated direct routes are not human enjoyment or owner acceptance.']}
    def write():
        (folder / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
    write()
    try:
        with campaign_browser(args.package, viewport={'width':1280,'height':900}, accept_downloads=True,
                              record_video_dir=str(folder / 'video'), record_video_size={'width':1280,'height':900}) as (page, base):
            report['chromium'] = page.context.browser.version
            page.goto(base)
            page.wait_for_function("!document.querySelector('#play').disabled")
            report['cleanStorage'] = page.evaluate('Object.fromEntries(Object.entries(localStorage))')
            data = "document.querySelector('#state').dataset"
            def state():
                return page.locator('#state').evaluate('e=>({...e.dataset})')
            def observe(name, expected, actual, **details):
                report['observations'].append({'name':name,'expected':expected,'actual':actual,**details}); write()
            def pause():
                if page.locator('#state').inner_text().startswith('Live'):
                    page.keyboard.press('Escape')
                    page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
            def start():
                page.click('#play')
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
            def ticks(n):
                t=int(state()['tick'])
                page.wait_for_function(f"Number({data}.tick)>={t+n}")
            def key(k,n=1):
                page.keyboard.down(k)
                try: ticks(n)
                finally: page.keyboard.up(k)
            def export(name):
                pause();page.locator('#vault').evaluate('e=>e.open=true')
                with page.expect_download() as event:page.click('#export')
                path=folder/name;event.value.save_as(path)
                return json.loads(path.read_text())
            def install(text):
                pause();page.locator('#load-save').set_input_files({'name':'verified.json','mimeType':'application/json','buffer':text.encode()})
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')")
            initial=state();page.screenshot(path=folder/'clean-root.png')
            observe('clean-root','Latest gameplay and a ready weapon',initial)
            start();page.wait_for_function("document.pointerLockElement?.dataset.captured==='true'")
            observe('pointer-lock-acquisition','No firing from acquisition',state(),locked=True)
            page.mouse.down()
            try:page.wait_for_function(f"Number({data}.shots)>=1")
            finally:page.mouse.up()
            first=state();observe('first-LMB','Loaded weapon fires',first)
            page.keyboard.press('r');page.wait_for_function(f"Number({data}.mag)===6")
            observe('reload','Magazine loads from reserve',state(),status=page.locator('#status').inner_text())
            page.mouse.down()
            try:page.wait_for_function(f"Number({data}.mag)===0")
            finally:page.mouse.up()
            for _ in range(3):
                if int(state()['reserve'])==0:break
                page.keyboard.press('r');page.wait_for_function(f"Number({data}.mag)>0")
                page.mouse.down()
                try:page.wait_for_function(f"Number({data}.mag)===0")
                finally:page.mouse.up()
            ticks(15);page.mouse.click(500,350);ticks(15)
            observe('depleted-fire','Explain empty magazine and zero reserve',state(),status=page.locator('#status').inner_text())
            page.keyboard.press('r');ticks(30)
            observe('depleted-reload','Explain no reserve ammunition',state(),status=page.locator('#status').inner_text())
            page.keyboard.press('6');ticks(2)
            observe('starter-resupply','Meaningful zero-credit recovery',state(),status=page.locator('#status').inner_text())
            pause();page.locator('.viewport').screenshot(path=folder/'depleted-starter.png')
            depleted=export('depleted-patrol.json')
            page.click('#save-local');saved=state();page.reload();page.wait_for_function("!document.querySelector('#play').disabled")
            page.locator('#vault').evaluate('e=>e.open=true');page.click('#load-local')
            page.wait_for_function("document.querySelector('#status').textContent.includes('restored')")
            observe('depleted-save-reload','Preserve legitimate depletion',state(),saved=saved)
            page.click('#reset');start()
            key('w',15);moved=state();key('s',15)
            page.mouse.move(280,240,steps=3);ticks(2)
            observe('movement-mouse','WASD and real relative mouse aim',state(),afterMovement=moved)
            # Return to original clean campaign through its ordinary Restart control.
            pause();page.locator('#vault').evaluate('e=>e.open=true');page.click('#reset');start()
            page.keyboard.press('e');ticks(2);key('w',23);page.keyboard.press('e');ticks(2)
            observe('starter-vehicle-entry','Enter road vehicle',state())
            if state()['mode']=='street':
                before=state();page.mouse.down()
                try:ticks(45)
                finally:page.mouse.up()
                observe('default-mounted-fire','Usable mounted weapon',state(),before=before,status=page.locator('#status').inner_text())
                key('w',45);observe('road-throttle','Accelerate on road',state())
                key('Space',60);page.keyboard.press('e');ticks(2)
                observe('road-exit','Exit safely stopped',state())
            pause();page.locator('.viewport').screenshot(path=folder/'starter-vehicle.png')
            root=export('root-route.json');report['rootRules']=root['rules']
            # Public-command fixture: replaying the historical campaign to establish
            # an eligible Long Night departure, not state injection or a human route.
            fixture=page.evaluate("""async()=>{
              const {completedCampaign}=await import('./src/lab/free-city-fixtures.js');
              const r=completedCampaign();
              for(let i=0;i<2000&&(r.state.weapon.mag+r.state.weapon.reserve);i++){
                const c=Array(10).fill(0);c[r.state.weapon.mag?6:7]=1;r.step(c);
              }
              return r.exportRun();
            }""")
            (folder/'depleted-completed-city.json').write_text(fixture)
            install(fixture);page.click('#night-depart');page.wait_for_url('**/long-night/?departure=*')
            page.locator('#dispatch').wait_for();observe('Long-Night-depleted-arrival','Inherited legitimate ammo remains depleted',page.locator('#ledger').inner_text(),setup='Public-command completedCampaign fixture, then fire/reload commands to deplete.')
            page.screenshot(path=folder/'night-depleted-ledger.png')
            provisions=page.locator('[data-provision]:enabled')
            operation='lamp-nine'
            if provisions.count():
                operation=provisions.first.get_attribute('data-provision')
                provisions.first.click();page.wait_for_function("document.querySelector('#notice').textContent==='Briefing supplies recorded.'")
                observe('Long-Night-briefing-provision','Ready weapon or clear reload guidance',page.locator('#ledger').inner_text(),notice=page.locator('#notice').inner_text())
            page.locator('[data-operation="'+operation+'"]').click();dlg=page.locator('.chapter-player');dlg.wait_for()
            initial=dlg.evaluate('e=>({...e.dataset})');canvas=dlg.locator('canvas').first
            canvas.click();page.mouse.down()
            try:page.wait_for_timeout(450)
            finally:page.mouse.up()
            observe('Long-Night-initial-LMB','Same pointer-lock and firing contract',dlg.evaluate('e=>({...e.dataset})'),before=initial,locked=page.evaluate('Boolean(document.pointerLockElement)'))
            page.keyboard.press('r');page.wait_for_timeout(500)
            observe('Long-Night-manual-reload','Reserve becomes loaded',dlg.evaluate('e=>({...e.dataset})'))
            dlg.screenshot(path=folder/'night-first-person.png')
            dlg.locator('[data-return]').click()
        if args.live:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(args=FLAGS)
                context=browser.new_context(viewport={'width':1280,'height':900})
                page=context.new_page()
                try:
                    page.goto('https://qsolkcb.github.io/Seclusion/',wait_until='networkidle',timeout=30000)
                    page.wait_for_function("!document.querySelector('#play').disabled")
                    report['live']={'url':page.url,'title':page.title(),'state':page.locator('#state').evaluate('e=>({...e.dataset})'),
                                    'appSha256':page.evaluate("async()=>{const b=await(await fetch('./src/city/app.js')).arrayBuffer();return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');}")}
                    page.screenshot(path=folder/'live-root.png')
                except Exception as error:report['live']={'status':'unavailable','error':str(error)}
                finally:context.close();browser.close()
        report['status']='recorded'
    except BaseException as error:
        report.update(status='failed',error=repr(error));raise
    finally:
        report['files']=[{'path':str(p.relative_to(folder)),'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in sorted(folder.rglob('*')) if p.is_file() and p.name!='manifest.json']
        write()


if __name__=='__main__':main()
