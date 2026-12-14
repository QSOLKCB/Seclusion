"""Actual packaged Hostile City equipment, practice, save and graphics controls.

All live gameplay changes use native inputs or verified public save imports.
Supplemental funded/historical saves must be produced by recorded public
commands, not edited state. Read-only replay reconstruction is separately named.
WebGL wrappers observe buffer ownership; WEBGL_lose_context injects device loss.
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

PROFILES = {
    'service': {'capacity':12, 'range':55, 'damage':2, 'handling':12, 'reload':36, 'heat':12, 'cost':0},
    'pulse': {'capacity':24, 'range':32, 'damage':1, 'handling':4, 'reload':48, 'heat':8, 'cost':55},
    'heavy': {'capacity':4, 'range':40, 'damage':7, 'handling':28, 'reload':72, 'heat':35, 'cost':95},
    'signal': {'capacity':6, 'range':110, 'damage':4, 'handling':22, 'reload':54, 'heat':24, 'cost':75},
}


def observe_reload(page):
    """Retain the first positive HUD sample even if the keypress round trip outlasts it."""
    probe = page.evaluate_handle("""() => {
        const state = document.querySelector('#state');
        const status = document.querySelector('#weapon-status');
        const probe = {first: null};
        // The HUD publishes the timer and label synchronously. Observe after
        // that update, before another frame can change either value.
        probe.observer = new MutationObserver(() => {
            const left = Number(state.dataset.reloadLeft);
            if (left > 0) {
                probe.first = {left, tick: state.dataset.tick, label: status.innerText};
                probe.observer.disconnect();
            }
        });
        probe.observer.observe(state, {attributeFilter: ['data-reload-left']});
        return probe;
    }""")
    try:
        page.keyboard.press('r')
        return page.wait_for_function('probe => probe.first', arg=probe).json_value()
    finally:
        probe.evaluate('probe => probe.observer.disconnect()')
        probe.dispose()


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package',type=Path,default=Path(os.environ.get('SECLUSION_PACKAGE_ROOT','.')))
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--funded-save',type=Path,required=True)
    cli.add_argument('--historical-save',type=Path,required=True)
    cli.add_argument('--historical-reloading-save',type=Path)
    args=cli.parse_args();package=args.package.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda data:hashlib.sha256(data).hexdigest()
    manifest=json.loads((package/'PACKAGE-MANIFEST.json').read_text())
    assert all(sha((package/r['path']).read_bytes())==r['sha256'] for r in manifest['files'])
    runtime=[r for r in manifest['files'] if r['path'].startswith(('src/','vendor/')) or r['path'] in ['index.html','style.css']]
    fixtures={k:Path(p).resolve() for k,p in {'funded':args.funded_save,'historical':args.historical_save,'historicalReload':args.historical_reloading_save}.items() if p}
    report={'format':'seclusion.hostile-ui-acceptance.v1','status':'running','source':source_identity(),
        'environment':environment(),'playwright':importlib.metadata.version('playwright'),
        'packageManifestSha256':sha((package/'PACKAGE-MANIFEST.json').read_bytes()),'driverSha256':sha(Path(__file__).read_bytes()),
        'fixtures':{k:{'path':str(p),'sha256':sha(p.read_bytes())} for k,p in fixtures.items()},'runtimeFiles':runtime,'checks':[],
        'servedMatchesSourceAtStart':all(sha((ROOT/r['path']).read_bytes())==r['sha256'] for r in runtime),
        'limitations':['SwiftShader observations do not establish native hardware performance or owner enjoyment.',
            'Supplemental funded/historical saves reach equipment counters through verified recorded public commands; their import is not a fresh-start playthrough.',
            'Native quick and chorded mouse button events are tested. Headless pointer-lock warp can produce paired relative deltas, so natural mouse feel remains an owner check.',
            'Explicit WEBGL_lose_context and buffer wrappers are device experiments, not gameplay-state changes.']}
    start=time.monotonic()
    def write(): (out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    def check(name,**data): report['checks'].append({'name':name,**data});write()
    def peer(expression,*values,timeout=120):
        r=subprocess.run(['bun','-e',expression,*map(str,values)],capture_output=True,text=True,timeout=timeout)
        assert r.returncode==0,r.stderr
        return json.loads(r.stdout)
    write()
    try:
        with campaign_browser(package,viewport={'width':1440,'height':1000},accept_downloads=True,
                record_video_dir=str(out/'video'),record_video_size={'width':1440,'height':1000}) as (page,base):
            report['chromium']=page.context.browser.version
            page.add_init_script("""{
             const create=WebGLRenderingContext.prototype.createBuffer,drop=WebGLRenderingContext.prototype.deleteBuffer;
             const owners=new Map();window.bufferOwnership=()=>Array.from(owners,([gl,buffers])=>({canvas:gl.canvas.id,live:buffers.size,lost:gl.isContextLost()}));
             WebGLRenderingContext.prototype.createBuffer=function(){const b=create.call(this);if(b){if(!owners.has(this))owners.set(this,new Set());owners.get(this).add(b);}return b;};
             WebGLRenderingContext.prototype.deleteBuffer=function(b){owners.get(this)?.delete(b);return drop.call(this,b);};
            }""")
            page.goto(base);page.wait_for_function("!document.querySelector('#play').disabled")
            state=lambda:page.locator('#state').evaluate('e=>({...e.dataset})')
            def pause():
                page.keyboard.press('Escape')
                page.wait_for_function("!document.pointerLockElement && !document.querySelector('#state').textContent.startsWith('Live')")
            def details(id,open_=True):
                el=page.locator('#'+id)
                if el.evaluate('e=>e.open')!=open_:el.locator('summary').click()
            def export(button,name):
                with page.expect_download() as got:page.locator('#'+button).click()
                p=out/name;got.value.save_as(p);return p.read_text()
            def export_save(name):
                pause();details('vault');return export('export-save',name)
            def load(p):
                pause();details('vault');page.locator('#load-save').set_input_files(p)
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')",timeout=120000)
                assert not page.locator('#play').is_disabled()
            def start_keyboard():
                page.locator('#play').focus();page.keyboard.press('Enter')
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
            def ticks(n):
                tick=int(state()['tick']);page.wait_for_function('(t)=>Number(document.querySelector("#state").dataset.tick)>=t',arg=tick+n)
            def level_camera():
                # The admitted keyboard alternatives avoid headless lock warps.
                for _ in range(12):
                    s=state();yaw=float(s['yaw']);pitch=float(s['pitch'])
                    if abs(yaw)<.15 and abs(pitch)<.12:return
                    for axis,value,margin,positive,negative in [('yaw',yaw,.15,'ArrowRight','ArrowLeft'),('pitch',pitch,.12,'k','i')]:
                        if abs(value)<=margin:continue
                        key=positive if value>0 else negative;page.keyboard.down(key)
                        try:
                            page.wait_for_function('([axis,value,margin])=>{const n=Number(document.querySelector("#state").dataset[axis]);return Math.abs(n)<margin || Math.sign(n)!==Math.sign(value)}',arg=[axis,value,margin],timeout=10000)
                        finally:page.keyboard.up(key)
                raise AssertionError('Keyboard camera budget: '+str(state()))
            fresh=state();assert fresh['edition']=='seclusion.hostile-city.v1' and fresh['mag']=='12' and fresh['reserve']=='48'
            build_version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
            expected_title = f'Seclusion v{build_version} · Open Streets · Afterglow'
            assert page.title() == expected_title, (page.title(), expected_title)
            initial=export_save('initial-current.json')
            check('ordinary root starts current loaded pulse carbine',state=fresh,title=page.title())
            page.locator('#menu-settings').click();page.locator('#audio-enable').click()
            page.wait_for_function("document.querySelector('#audio-state').dataset.status==='ready'")
            for frame,spec in PROFILES.items():
                details('armoury');page.locator('#gear-frame').select_option(frame)
                table=page.locator('#gear-stats tr').evaluate_all('rows=>rows.map(r=>Array.from(r.cells,c=>c.textContent))')
                expected=[spec[k] for k in ['capacity','range','damage']]
                assert [int(r[2]) for r in table[:3]]==expected
                assert int(table[4][2])==spec['handling'] and int(table[5][2])==spec['reload'] and int(table[6][2])==spec['heat']
                page.locator('#range-enter').click()
                page.wait_for_function("document.pointerLockElement?.dataset.captured==='true'")
                ticks(3);assert int(state()['shots'])==0 and int(state()['mag'])==spec['capacity'] and int(state()['reserve'])==48
                page.evaluate("window.chordSeen=false;window.addEventListener('mousedown',e=>{if(e.isTrusted&&e.button===0&&(e.buttons&3)===3)window.chordSeen=true})")
                page.mouse.down(button='right');page.mouse.down(button='left');page.mouse.up(button='left')
                page.wait_for_function("Number(document.querySelector('#state').dataset.shots)>0")
                assert page.evaluate('window.chordSeen');page.mouse.up(button='right')
                ticks(spec['handling']+2)
                previous=int(state()['shots']);page.mouse.down(button='left')
                try:page.wait_for_function('(n)=>Number(document.querySelector("#state").dataset.shots)>=n',arg=previous+2)
                finally:page.mouse.up(button='left')
                fired=state();assert int(fired['shots'])>=3
                observed=observe_reload(page)
                assert 'Reloading' in observed['label'], observed
                page.wait_for_function("Number(document.querySelector('#state').dataset.reloadLeft)===0")
                reloaded=state();assert int(reloaded['mag'])==spec['capacity'] and int(reloaded['reserve'])==48-int(reloaded['shots'])
                pause();start_keyboard();level_camera();pause();stopped=state();page.wait_for_timeout(100);assert state()['tick']==stopped['tick']
                raw=export('range-export',frame+'-range.json');record=json.loads(raw)
                assert record['rules']=='seclusion.signal-range.v2'
                reconstruction=peer("""const {RangeRun}=await import(process.argv[1]);const r=JSON.parse(await Bun.file(process.argv[2]).text());const run=new RangeRun(r.loadout,r.seed,r.layout,r.rules),shots=[],reload=[];for(const cmd of r.commands){const a=run.state,b=run.step(cmd);if(b.weapon.shots>a.weapon.shots)shots.push(b.tick);if(b.gear.reloadLeft>a.gear.reloadLeft)reload.push({start:b.tick,duration:b.gear.reloadDuration});}if(JSON.stringify(run.scorecard)!==JSON.stringify(r.scorecard))throw Error('Range peer mismatch');process.stdout.write(JSON.stringify({state:run.state,shots,reload}));""",(package/'src/armoury/range.js').as_uri(),out/(frame+'-range.json'))
                gaps=[b-a for a,b in zip(reconstruction['shots'],reconstruction['shots'][1:])]
                assert min(gaps)>=spec['handling'] and spec['handling'] in gaps
                assert reconstruction['reload'][-1]['duration']==spec['reload']
                assert reconstruction['state']['weapon']['mag']==spec['capacity']
                check(frame+' practice: actual profile, capture safety, quick chord, held firing, reload and Bun replay',table=table,shots=reconstruction['shots'],reload=reconstruction['reload'],after=stopped)
                page.locator('#game').screenshot(path=out/(frame+'-practice.png'))
                page.locator('#range-return').click();page.wait_for_function("document.querySelector('#state').dataset.range==='false'")
            assert export_save('after-practice.json')==initial
            check('four practice sessions preserve campaign resources and history exactly')
            # Every supplemental load enters through the ordinary verified file UI.
            load(fixtures['funded']);funded=state();assert int(funded['credits'])>=350
            start_keyboard();level_camera();page.keyboard.down('w')
            try:page.wait_for_function("Number(document.querySelector('#state').dataset.z)<20.2")
            finally:page.keyboard.up('w')
            pause();details('workshop');page.locator('#mounted-rig').select_option('road-projector')
            credits=state()['credits'];page.locator('#mounted-buy').click()
            assert 'Park the owned machine' in page.locator('#hostile-message').inner_text() and state()['credits']==credits
            check('remote mounted purchase rejects without spending',state=state(),notice=page.locator('#hostile-message').inner_text())
            load(fixtures['funded']);details('workshop');page.locator('#mounted-rig').select_option('road-projector')
            page.locator('#mounted-buy').click();assert 'purchased' in page.locator('#hostile-message').inner_text()
            page.locator('#mounted-equip').click();assert 'fitted' in page.locator('#hostile-message').inner_text()
            assert int(state()['credits'])==int(funded['credits'])-90
            fitted=export_save('mounted-fitted.json')
            fitted_state=peer("const {decodeSave}=await import(process.argv[1]);process.stdout.write(JSON.stringify(decodeSave(await Bun.file(process.argv[2]).text()).state));",(package/'src/city/save.js').as_uri(),out/'mounted-fitted.json')
            assert fitted_state['hostile']['rigs']['road']=='road-projector' and fitted_state['playability']['mounted']['road']['mag']<=6
            check('physical garage purchase and fit uses owned independent mounted ledger',mounted=fitted_state['playability']['mounted'],credits=fitted_state['credits'])
            # Current GPU owners must plateau through actual device loss/rebuild.
            counts=[]
            for cycle in range(3):
                before=export_save('context-before-'+str(cycle)+'.json')
                counts.append(page.evaluate("bufferOwnership().filter(r=>r.canvas==='view').reduce((n,r)=>n+r.live,0)"))
                page.locator('#view').evaluate("c=>{window.lostGL=c.getContext('webgl').getExtension('WEBGL_lose_context');lostGL.loseContext()}")
                page.wait_for_function("document.querySelector('#status').textContent==='Graphics lost. Simulation paused.'")
                assert page.evaluate("bufferOwnership().filter(r=>r.canvas==='view').every(r=>r.live===0)")
                page.evaluate('lostGL.restoreContext()');page.wait_for_function("document.querySelector('#status').textContent==='Graphics restored. Resume when ready.'")
                assert export_save('context-after-'+str(cycle)+'.json')==before
            assert len(set(counts))==1
            check('three actual WebGL losses release owned buffers and restore identical gameplay',bufferCounts=counts,hostile=json.loads(page.locator('#view').get_attribute('data-hostile-set')))
            page.locator('#save-local').click();page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
            saved=page.evaluate("localStorage.getItem('seclusion.campaign.v12')");assert saved==fitted
            page.reload();page.locator('#continue-game').click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Saved campaign loaded')",timeout=120000)
            assert export_save('continued-current.json')==saved
            check('ordinary Continue Game restores current equipment, independent ammunition and history exactly')
            load(fixtures['historical']);historical=state();assert historical['mag']=='6'
            page.locator('#save-local').click();version=json.loads(fixtures['historical'].read_text())['version'];slot='seclusion.campaign.v'+str(version)
            stored=page.evaluate('(slot)=>localStorage.getItem(slot)',slot);assert stored==fixtures['historical'].read_text()
            page.locator('#continue-playability').click()
            page.wait_for_function("document.querySelector('#state').dataset.edition==='seclusion.hostile-city.v1'",timeout=120000)
            assert state()['mag']=='4' and int(state()['reserve'])==int(historical['reserve'])+2
            assert page.evaluate('(slot)=>localStorage.getItem(slot)',slot)==stored
            exported=export_save('heavy-continuation.json')
            peer("const {decodeSave,encodeSave}=await import(process.argv[1]);const raw=await Bun.file(process.argv[2]).text();if(encodeSave(decodeSave(raw))!==raw)throw Error('Continuation peer mismatch');process.stdout.write('true');",(package/'src/city/save.js').as_uri(),out/'heavy-continuation.json')
            check('explicit historical heavy continuation conserves excess magazine cells and leaves historical slot untouched',before=historical,after=state(),sourceSha256=sha(stored.encode()),continuedSha256=sha(exported.encode()))
            if 'historicalReload' in fixtures:
                load(fixtures['historicalReload']);before=state();assert int(before['reloadLeft'])>0
                page.locator('#continue-playability').click();page.wait_for_function("document.querySelector('#state').dataset.edition==='seclusion.hostile-city.v1'",timeout=120000)
                after=state();assert after['reloadLeft']=='0' and int(after['mag'])+int(after['reserve'])==int(before['mag'])+int(before['reserve'])
                check('historical unfinished reload continuation retains resource total and cancels incompatible timer',before=before,after=after)
            page.locator('#game').screenshot(path=out/'continued-campaign.png')
            report['status']='passed'
    except BaseException as error:
        report['status']='failed';report['error']=repr(error);raise
    finally:
        report['seconds']=round(time.monotonic()-start,3)
        report['files']=[{'path':str(p.relative_to(out)),'sha256':sha(p.read_bytes())} for p in sorted(out.rglob('*')) if p.is_file() and p.name!='manifest.json']
        write()


if __name__=='__main__':main()
