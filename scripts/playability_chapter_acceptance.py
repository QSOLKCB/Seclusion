"""Targeted packaged Chromium evidence for chapter controls and v10 continuity.

A verified completed-city fixture establishes the departure. All admitted chapter
commands in this check come from browser input; fixture setup is labelled.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import subprocess
import time
from city_browser import campaign_browser, ROOT
from evidence_identity import source_identity, environment


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package', type=Path, default=Path(os.environ.get('SECLUSION_PACKAGE_ROOT', '.')))
    cli.add_argument('--out', type=Path, required=True)
    args = cli.parse_args()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    package = args.package.resolve()
    digest = lambda b: hashlib.sha256(b).hexdigest()
    report = {'format': 'seclusion.playability-chapter-acceptance.v1', 'status': 'running',
              'source': source_identity(), 'environment': environment(),
              'packageManifestSha256': digest((package / 'PACKAGE-MANIFEST.json').read_bytes()),
              'driverSha256': digest(Path(__file__).read_bytes()),
              'playwright': importlib.metadata.version('playwright'), 'checks': [],
              'fixture': 'Replay a historical completed Guild city; explicitly continue under current city rules; import that verified departure through the public Night Dispatch file control.',
              'limitations': ['SwiftShader, not native hardware performance.', 'Automated checks do not establish owner enjoyment.', 'Controller input is simulated through the browser Gamepad API.', 'Headless CDP may emit a cancelling mouse warp; trusted deltas are recorded and a separately labelled controlled relative event verifies command admission.']}
    package_manifest = json.loads((package / 'PACKAGE-MANIFEST.json').read_text())
    runtime = [entry for entry in package_manifest['files'] if entry['path'].startswith(('src/','vendor/','long-night/')) or entry['path'] in ('index.html','style.css')]
    report['runtimeFiles'] = runtime
    report['servedMatchesSourceAtStart'] = all((ROOT / entry['path']).exists() and digest((ROOT / entry['path']).read_bytes()) == entry['sha256'] for entry in runtime)
    assert all(digest((package / entry['path']).read_bytes()) == entry['sha256'] for entry in package_manifest['files']), 'Package manifest byte mismatch'
    def write():
        (out / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
    def check(name, **evidence):
        report['checks'].append({'name': name, **evidence}); write()
    write()
    began = time.monotonic()
    try:
        with campaign_browser(package, viewport={'width':1280,'height':900}, accept_downloads=True,
                              record_video_dir=str(out / 'video'), record_video_size={'width':1280,'height':900}) as (page, base):
            report['chromium'] = page.context.browser.version
            page.add_init_script("""window.testPad=null;Object.defineProperty(navigator,'getGamepads',{value:()=>window.testPad?[window.testPad]:[]});""")
            page.goto(base + 'long-night/')
            source = page.evaluate("""async()=>{
              const {endingSources}=await import('../src/lab/long-night-sources.js');
              const {Seclusion}=await import('../src/city/state.js');
              const {encodeSave}=await import('../src/city/save.js');
              return encodeSave(Seclusion.continuePlayability(endingSources('guild')[4]));
            }""")
            (out / 'departure.json').write_text(source)
            page.locator('#source-file').set_input_files({'name':'departure.json','mimeType':'application/json','buffer':source.encode()})
            page.wait_for_function("document.querySelector('#notice').textContent.includes('solid opposition enabled')")
            page.locator('[data-operation="lamp-nine"]').click()
            page.wait_for_function("document.querySelector('.chapter-player')?.open")
            dialog = page.locator('.chapter-player')
            data = "document.querySelector('.chapter-player').dataset"
            def state():
                return dialog.evaluate('e=>({...e.dataset})')
            def ticks(n):
                tick = int(state()['tick'])
                page.wait_for_function(f'Number({data}.tick)>={tick+n}')
            before = state()
            canvas = page.locator('.chapter-player [data-view]')
            canvas.click()
            page.wait_for_function("document.pointerLockElement?.dataset.captured==='true'")
            ticks(3)
            assert state()['shots'] == before['shots']
            check('capture click does not fire', before=before, after=state())
            page.evaluate("window.relativeDeltas=[];document.addEventListener('mousemove',e=>{if(e.isTrusted&&(e.movementX||e.movementY))relativeDeltas.push([e.movementX,e.movementY])})")
            page.mouse.move(670,330,steps=3); ticks(3)
            assert page.evaluate('relativeDeltas.length') > 0
            check('native relative mouse deltas observed', deltas=page.evaluate('relativeDeltas'), after=state())
            page.evaluate("document.querySelector('[data-view]').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:27,movementY:-11}))")
            ticks(3)
            aimed = state()
            assert aimed['yaw'] != before['yaw'] and aimed['pitch'] != before['pitch']
            check('controlled relative event admits horizontal and vertical aim', yaw=aimed['yaw'], pitch=aimed['pitch'])
            page.mouse.down(button='right')
            shots = int(state()['shots'])
            page.mouse.down(button='left');page.mouse.up(button='left')
            page.wait_for_function(f'Number({data}.shots)>{shots}')
            page.mouse.up(button='right')
            check('RMB and quick LMB chord fires', after=state())
            page.keyboard.press('r')
            page.wait_for_function(f'Number({data}.reloadLeft)>0')
            check('reload feedback starts', readout=page.locator('[data-readout]').inner_text())
            page.wait_for_function(f'Number({data}.reloadLeft)===0')
            assert int(state()['mag']) == 6
            check('reload restores magazine from reserve', after=state())
            page.keyboard.press('Escape')
            page.wait_for_function("document.pointerLockElement===null&&document.querySelector('[data-readout]').textContent.startsWith('Paused')")
            stopped = state();page.wait_for_timeout(150)
            assert state()['tick'] == stopped['tick'] and dialog.evaluate('e=>e.open')
            check('Escape pauses and releases lock without discarding assignment', after=stopped)
            page.locator('[data-play]').click();canvas.click()
            page.wait_for_function("document.pointerLockElement?.dataset.captured==='true'")
            at = state();page.keyboard.down('w');ticks(12);page.keyboard.up('w')
            assert (state()['x'], state()['z']) != (at['x'], at['z'])
            check('ground movement remains responsive', before=at, after=state())
            page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.wait_for_function("document.pointerLockElement===null&&document.querySelector('[data-readout]').textContent.startsWith('Paused')")
            page.locator('[data-play]').click();canvas.click();ticks(3)
            check('focus loss clears capture and movement', after=state())
            # CDP's lock warps can leave the camera looking at sky. Use the
            # supported keyboard alternatives to frame a readable world view.
            page.keyboard.press('Escape')
            page.locator('[data-audio]').click()
            page.wait_for_function("document.querySelector('[data-audio]').textContent==='Audio enabled'")
            page.locator('[data-play]').click();canvas.focus()
            pitch=float(state()['pitch'])
            if abs(pitch)>.04:
                key='k' if pitch>0 else 'i';page.keyboard.down(key)
                try:page.wait_for_function(f"Number({data}.pitch){'<.04' if pitch>0 else '>-.04'}")
                finally:page.keyboard.up(key)
            yaw=float(state()['yaw'])
            if abs(yaw)>.04:
                key='ArrowRight' if yaw>0 else 'ArrowLeft';page.keyboard.down(key)
                try:page.wait_for_function(f"Number({data}.yaw){'<.04' if yaw>0 else '>-.04'}")
                finally:page.keyboard.up(key)
            check('keyboard aim alternatives and synthesized audio enable', after=state())
            report['presentationObservation'] = page.evaluate("""async()=>{
              const canvas=document.querySelector('[data-view]'),gl=canvas.getContext('webgl'),ext=gl.getExtension('WEBGL_debug_renderer_info');
              const intervals=[];let before=null;
              await new Promise(resolve=>{function frame(now){if(before!==null)intervals.push(now-before);before=now;if(intervals.length<60)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame)});
              return {backend:'SwiftShader requested',dpr:devicePixelRatio,width:canvas.width,height:canvas.height,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),frameIntervalsMs:intervals,heapBytes:performance.memory?.usedJSHeapSize??null};
            }""")
            page.screenshot(path=out / 'chapter-gameplay.png')
            page.keyboard.press('Escape')
            page.locator('[data-save]').click()
            page.wait_for_function("document.querySelector('[data-message]').textContent==='Progress saved.'")
            saved = page.evaluate("localStorage.getItem('seclusion.campaign.v10.long-night')")
            assert saved and json.loads(saved)['format'] == 'seclusion.long-night.v10'
            assert page.evaluate("localStorage.getItem('seclusion.last-session.v1')") == 'night'
            (out / 'saved-night.json').write_text(saved)
            page.locator('[data-return]').click()
            page.locator('#resume').click()
            page.wait_for_function("document.querySelector('#notice').textContent.includes('solid opposition enabled')")
            page.locator('#play').click();after = state()
            expected = page.evaluate("""async text=>{const {restoreLongNight}=await import('../src/long-night/campaign.js');return (await restoreLongNight(text)).active.state;}""", saved)
            assert int(after['shots']) == expected['weapon']['shots']
            assert int(after['reserve']) == expected['weapon']['reserve']
            check('saved v10 resource and operation continuity', after=after, expectedWeapon=expected['weapon'])
            # A connected controller starts held. Neutral admission must prevent
            # it from moving or shooting until all controls have been released.
            page.keyboard.press('Escape')
            page.evaluate("window.testPad={id:'acceptance-controller',index:0,connected:true,mapping:'standard',axes:[1,1,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===7,value:i===7?1:0}))}")
            page.locator('[data-play]').click();canvas.focus();old = state();ticks(6)
            assert state()['shots'] == old['shots'] and (state()['x'],state()['z']) == (old['x'],old['z'])
            page.evaluate("window.testPad.axes=[0,0,0,0];window.testPad.buttons=window.testPad.buttons.map(()=>({pressed:false,value:0}))")
            ticks(3)
            page.evaluate("window.testPad.buttons[9]={pressed:true,value:1}")
            page.wait_for_function("document.querySelector('[data-readout]').textContent.startsWith('Paused')")
            page.evaluate("window.testPad.buttons[9]={pressed:false,value:0}")
            page.wait_for_timeout(150)
            page.evaluate("window.testPad.buttons[9]={pressed:true,value:1}")
            page.wait_for_function("document.querySelector('[data-readout]').textContent.startsWith('Live')")
            page.evaluate("window.testPad=null")
            page.wait_for_function("document.querySelector('[data-readout]').textContent.startsWith('Paused')")
            check('controller neutral admission, pause/resume and disconnect', after=state())
            peer = subprocess.run(['bun','run',str(Path(__file__).with_name('playability_night_receipt.mjs')),
                                   '--package',str(package),'--out',str(out/'bun-peer')], capture_output=True,text=True,timeout=120,check=False)
            (out/'bun-peer.stdout').write_text(peer.stdout);(out/'bun-peer.stderr').write_text(peer.stderr)
            assert peer.returncode == 0, peer.stderr
            for faction in ['guild','circuit']:
                expected_wire=(out/'bun-peer'/(faction+'.json')).read_text()
                observed=page.evaluate("""async({faction,expected})=>{
                  const {Seclusion}=await import('../src/city/state.js');
                  const {encodeSave}=await import('../src/city/save.js');
                  const {endingSources}=await import('../src/lab/long-night-sources.js');
                  const {openLongNight,restoreLongNight}=await import('../src/long-night/campaign.js');
                  const {finishPlayableNightOperation}=await import('../src/lab/playable-night-route.js');
                  if(await (await restoreLongNight(expected)).export()!==expected)throw Error('JSC proof does not restore in V8');
                  const night=await openLongNight(encodeSave(Seclusion.continuePlayability(endingSources(faction)[4]))),operations=[];
                  while(night.available.length){
                    const op=night.available[0];
                    while(!night.quoteStart(op.id).ok){
                      if(night.quote('provision',op.id).ok)await night.service('provision',op.id);
                      else if(night.quote('ammo').ok)await night.service('ammo');
                      else throw Error(night.quoteStart(op.id).reason);
                    }
                    if(night.state.health<75&&night.quote('medical').ok)await night.service('medical');
                    const run=await night.start(op.id);finishPlayableNightOperation(run,faction);
                    operations.push({id:op.id,ticks:run.state.tick});await night.advance();
                  }
                  const text=await night.export();if(text!==expected)throw Error('JSC and V8 current routes differ');
                  return {operations,completed:night.state.completed,mounted:night.state.mounted};
                }""",{'faction':faction,'expected':expected_wire})
                check('current '+faction+' full route matches Bun and Chromium', sha256=digest(expected_wire.encode()), **observed)
            report['status'] = 'passed'
    except BaseException as error:
        report['status'] = 'failed';report['error'] = repr(error)
        raise
    finally:
        report['elapsedSeconds'] = round(time.monotonic()-began,3)
        report['files'] = [{'path':str(p.relative_to(out)), 'sha256':digest(p.read_bytes())} for p in sorted(out.rglob('*')) if p.is_file() and p.name!='manifest.json']
        write()


if __name__ == '__main__':
    main()
