"""Packaged SEC-FIX-001 public root route; no authoritative state injection."""
import argparse
import hashlib
import importlib.metadata
import json
import math
from pathlib import Path
import time

from city_browser import campaign_browser, ROOT
from evidence_identity import source_identity


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package',type=Path,required=True)
    cli.add_argument('--out',type=Path,required=True)
    args=cli.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    report={'format':'seclusion.playability-browser.v1','status':'running','source':source_identity(),
            'driverSha256':sha(Path(__file__).read_bytes()),'packageManifestSha256':sha((args.package/'PACKAGE-MANIFEST.json').read_bytes()),
            'playwright':importlib.metadata.version('playwright'),'viewport':{'width':960,'height':800},'route':[],
            'limitations':['Software rendering is not owner hardware performance.','Automated direct route is not owner acceptance.']}
    package_manifest=json.loads((args.package/'PACKAGE-MANIFEST.json').read_text())
    runtime=[r for r in package_manifest['files'] if r['path'].startswith(('src/','vendor/')) or r['path'] in ('index.html','style.css')]
    report['runtimeFiles']=runtime
    report['servedMatchesSourceAtStart']=all((ROOT/r['path']).exists() and sha((ROOT/r['path']).read_bytes())==r['sha256'] for r in runtime)
    assert all(sha((args.package/r['path']).read_bytes())==r['sha256'] for r in package_manifest['files']), 'Package manifest byte mismatch'
    start_time=time.monotonic()
    def write():(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    write()
    try:
        # The software-rendered CI workload uses an explicit smaller desktop
        # viewport so native keyboard correction is not routinely batched into
        # six catch-up ticks. The earlier 1280x900 evidence remains separate.
        with campaign_browser(args.package,viewport=report['viewport'],accept_downloads=True,
                              record_video_dir=str(out/'video'),record_video_size=report['viewport']) as (p,base):
            p.set_default_timeout(12000)
            report['chromium']=p.context.browser.version
            p.add_init_script("""(()=>{let prev=0;window.playabilityFrames=[];window.playabilityContacts=[];window.playabilityActorTrace=[];
              function sample(t){const d=document.querySelector('#state')?.dataset;
                if(d&&document.querySelector('#state').textContent.startsWith('Live')){
                  if(prev&&playabilityFrames.length<12000)playabilityFrames.push(t-prev);prev=t;
                  const contacts=JSON.parse(document.querySelector('#map')?.dataset.contacts||'[]');
                  const actor=contacts.find(b=>b.id==='intercept-unit');
                  if(actor&&playabilityActorTrace.length<3000)playabilityActorTrace.push({tick:+d.tick,player:[+d.x,+d.z],position:actor.position});
                  const pos=[+d.x,d.mode==='ground'?.9:d.mode==='street'?.735:+d.altitude,+d.z];
                  const half=d.mode==='ground'?[.3,.9,.3]:d.mode==='street'?[2,.735,2]:[1.45,.55,1.45];
                  for(const b of contacts){const gap=Math.max(...pos.map((v,i)=>Math.abs(v-b.position[i])-half[i]-b.half[i]));
                    if(gap<.2&&playabilityContacts.length<12000)playabilityContacts.push({tick:+d.tick,mode:d.mode,id:b.id,gap,position:pos,body:b});}
                }else prev=0;requestAnimationFrame(sample);}requestAnimationFrame(sample);})();""")
            p.goto(base);p.wait_for_function("!document.querySelector('#play').disabled")
            live="document.querySelector('#state').dataset"
            def s():return p.locator('#state').evaluate('e=>({...e.dataset})')
            def contacts():return p.locator('#map').evaluate("e=>JSON.parse(e.dataset.contacts||'[]')")
            def mark(name,**extra):
                report['route'].append({'action':name,'state':s(),'weaponStatus':p.locator('#weapon-status').inner_text(),
                                        'status':p.locator('#status').inner_text(),**extra});write()
            def ticks(n):
                tick=int(s()['tick']);p.wait_for_function(f"Number({live}.tick)>={tick+n}")
            def key(code,n=1):
                p.keyboard.down(code)
                try:ticks(n)
                finally:p.keyboard.up(code)
            def pause():
                if p.locator('#state').inner_text().startswith('Live'):p.keyboard.press('Escape')
                p.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
            def resume():
                p.locator('#play').press('Enter');p.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
            def capture():
                if not p.evaluate('Boolean(document.pointerLockElement)'):
                    p.locator('#view').click();p.wait_for_function("document.pointerLockElement?.id==='view'")
                    # Headless CDP retains absolute mouse coordinates in down/up
                    # calls even during relative capture. Zero them once, then
                    # let the real captured warp drain before keyboard aiming.
                    p.mouse.move(0,0);ticks(20)
            def wrap(v):return math.atan2(math.sin(v),math.cos(v))
            def aim(yaw=0,pitch=0):
                for axis,target,positive,negative in [('yaw',yaw,'ArrowLeft','ArrowRight'),('pitch',pitch,'i','k')]:
                    trace=[]
                    for attempt in range(48):
                        current=float(s()[axis]);delta=wrap(target-current) if axis=='yaw' else target-current
                        if abs(delta)<.04:break
                        direction=1 if delta>0 else -1
                        code=positive if direction>0 else negative
                        if abs(delta)>.24:
                            p.keyboard.down(code)
                            try:p.wait_for_function("""([axis,target,direction])=>{const d=document.querySelector('#state').dataset;
                              let delta=target-Number(d[axis]);if(axis==='yaw')delta=Math.atan2(Math.sin(delta),Math.cos(delta));
                              return delta*direction<.10;}""",arg=[axis,target,direction],timeout=5000)
                            finally:p.keyboard.up(code)
                            method='coarse hold'
                        else:
                            # Native short taps avoid holding through extra
                            # catch-up ticks while the automation round trip
                            # returns. Vary the finite durations so a tap is
                            # not permanently phase-locked between RAFs.
                            delay=(2,4,8,12,18,26)[attempt%6]
                            p.keyboard.press(code,delay=delay);ticks(1)
                            method=f'native {delay} ms tap'
                        trace.append({'attempt':attempt,'before':current,'after':float(s()[axis]),'method':method})
                    else:
                        # The final bounded tap may itself have settled.
                        actual=float(s()[axis]);remaining=wrap(target-actual) if axis=='yaw' else target-actual
                        if abs(remaining)>=.04:
                            mark('Aim convergence failure',axis=axis,target=target,tolerance=.04,attempts=trace)
                            screenshot('aim-failure.png');raise AssertionError('Aim did not settle '+axis)
                    report.setdefault('aimConvergence',[]).append({'axis':axis,'target':target,'tolerance':.04,'settled':float(s()[axis]),'attempts':trace})
            def move(axis,target):
                aim();value=float(s()[axis]);delta=target-value
                if abs(delta)<.11:return
                code=('d' if delta>0 else 'a') if axis=='x' else ('s' if delta>0 else 'w')
                direction=1 if delta>0 else -1;p.keyboard.down(code)
                try:p.wait_for_function("([axis,target,direction])=>Number(document.querySelector('#state').dataset[axis])*direction>=target*direction-.08",arg=[axis,target,direction])
                finally:p.keyboard.up(code)
            def fire_until(predicate,timeout=12000):
                capture();p.mouse.down()
                try:p.wait_for_function(predicate,timeout=timeout)
                finally:p.mouse.up()
            def screenshot(name):p.locator('#game').screenshot(path=out/name)
            def kill(identifier):
                for attempt in range(15):
                    found=next((b for b in contacts() if b['id']==identifier),None)
                    if found is None:return
                    state=s();x,z=float(state['x']),float(state['z']);b=found['position'];dist=math.hypot(x-b[0],z-b[2])
                    capture();aim(math.atan2(x-b[0],z-b[2]),math.atan2(b[1]-1.59,dist))
                    if int(state['mountedMag'] or state['mag'])==0:
                        p.keyboard.press('r');ticks(42)
                    p.mouse.down()
                    try:ticks(14)
                    finally:p.mouse.up()
                    report.setdefault('fireAttempts',[]).append({'target':identifier,'body':found,'state':s()});write()
                raise AssertionError('Hostile not defeated '+identifier)
            assert p.evaluate('localStorage.length')==0
            p.click('#continue-game');assert 'No saved campaign' in p.locator('#status').inner_text()
            mark('Continue Game with no save reports the missing save')
            # Malformed external storage is an explicit negative-input fixture;
            # it never installs or mutates an accepted gameplay state.
            p.evaluate("localStorage.setItem('seclusion.campaign.v9','invalid external save')")
            p.click('#continue-game')
            assert 'Saved campaign loaded' not in p.locator('#status').inner_text()
            assert s()['tick']=='0' and p.evaluate("localStorage.getItem('seclusion.campaign.v9')")== 'invalid external save'
            mark('Continue Game rejects a corrupt save without false success or replacing its bytes')
            p.evaluate("localStorage.removeItem('seclusion.campaign.v9')")
            p.locator('#new-game').press('Enter');ticks(2)
            state=s();assert state['edition']=='seclusion.playability.v1',state
            assert (state['mag'],state['reserve'])==('6','48'),state
            mark('New Game from ordinary root, six-round carbine and forty-eight reserve');screenshot('first-minute.png')
            before=int(s()['shots']);capture();ticks(3);assert int(s()['shots'])==before
            mark('Pointer capture does not fire')
            p.evaluate("window.playabilityMouse=[];document.addEventListener('mousemove',e=>{if(e.isTrusted&&(e.movementX||e.movementY))playabilityMouse.push([e.movementX,e.movementY]);})")
            mouse_before=s();p.mouse.move(280,240,steps=1);ticks(1)
            mark('Native relative mouse input observed',before=mouse_before,trustedDeltas=p.evaluate('playabilityMouse'))
            p.mouse.move(0,0);ticks(20)
            fire_until(f"Number({live}.shots)>{before}");mark('LMB fires loaded starter')
            p.keyboard.press('r');p.wait_for_function(f"Number({live}.reloadLeft)>0")
            mark('R displays reload state');p.wait_for_function(f"Number({live}.reloadLeft)===0&&Number({live}.mag)===6")
            # Fire above the city to observe finite resource depletion independently
            # of encounter rewards; all aiming uses native keyboard alternatives.
            aim(0,1.25)
            while int(s()['mag'])+int(s()['reserve']):
                if int(s()['mag'])==0:
                    p.keyboard.press('r');p.wait_for_function(f"Number({live}.mag)>0")
                fire_until(f"Number({live}.mag)===0")
            ticks(15);p.keyboard.press('r');ticks(2)
            assert 'No reserve ammunition' in p.locator('#weapon-status').inner_text()
            mark('Ammunition depleted with explicit recovery guidance');screenshot('empty-weapon.png')
            aim();move('x',2.8);move('z',21.7);p.keyboard.press('e');ticks(2)
            assert 'garage-ammo' in s()['collected'] and s()['reserve']=='18',s()
            mark('Physical garage ammunition collected with E');screenshot('supplies-collected.png')
            reserve=s()['reserve'];p.keyboard.press('e');ticks(2);assert s()['reserve']==reserve
            p.keyboard.press('r');p.wait_for_function(f"Number({live}.mag)===6")
            move('z',26);aim();approach_tick=int(s()['tick']);p.keyboard.down('a')
            try:p.wait_for_function("""tick=>Number(document.querySelector('#state').dataset.x)<=-4.57||
              playabilityContacts.some(row=>row.tick>=tick&&row.id==='garage-watch'&&row.gap<.08)""",arg=approach_tick)
            except BaseException:
                mark('Approach failure diagnostic',contacts=contacts(),sampledContacts=p.evaluate('playabilityContacts'))
                screenshot('approach-failure.png');raise
            finally:p.keyboard.up('a')
            # A solid patrolling body may already stop the lateral approach.
            # Keep walking toward it, then inspect actual occupied volumes;
            # requiring a fixed waypoint beyond that body would test tunnelling.
            key('w',110)
            near=p.evaluate('playabilityContacts.filter(x=>x.id==="garage-watch")')
            assert near and min(v['gap'] for v in near)>=-1e-6,near[-3:]
            mark('Attempted walking through a live patrol: occupied volumes remain separate',minimumGap=min(v['gap'] for v in near))
            screenshot('solid-live-enemy.png');kill('garage-watch');assert not any(b['id']=='garage-watch' for b in contacts())
            mark('Handheld combat disables hostile and removes active collision body')
            move('z',25);move('x',2.8);move('z',19)
            # An admitted approximate heading can drift laterally during the
            # approach. Align beside the actual car before its normal E range.
            move('x',2.65);p.keyboard.press('e');ticks(2)
            assert s()['mode']=='street',s();assert (s()['mountedMag'],s()['mountedReserve'])==('12','48')
            mark('Starter road vehicle has its own loaded pulse weapon');screenshot('mounted-weapon.png')
            handheld=(s()['mag'],s()['reserve'],s()['shots'])
            kill('sortie-road');mark('Mounted pulse clears road jammer')
            aim();p.keyboard.down('w')
            try:p.wait_for_function(f"Number({live}.z)<10")
            finally:p.keyboard.up('w')
            key('Space',90);mark('Drive and brake nearer the ordinary hostile patrol')
            kill('street-watch')
            assert (s()['mag'],s()['reserve'],s()['shots'])==handheld
            assert int(s()['mountedShots'])>0
            mark('Mounted LMB defeats an ordinary hostile patrol without consuming handheld ammunition')
            p.keyboard.press('r');p.wait_for_function(f"Number({live}.reloadLeft)>0");mark('Mounted reload feedback')
            p.wait_for_function(f"Number({live}.reloadLeft)===0");aim()
            key('w',90);mark('Road acceleration');screenshot('road-traversal.png')
            key('Space',90);assert float(s()['speed'])==0
            p.keyboard.press('e');ticks(2);assert s()['mode']=='ground'
            mark('Brake, safe exit, shared progression retained');pause()
            frames=p.evaluate('playabilityFrames');ordered=sorted(frames)
            report['frameObservations']={'samples':len(frames),'medianMs':ordered[len(ordered)//2],
              'p95Ms':ordered[min(len(ordered)-1,math.ceil(len(ordered)*.95)-1)],'worstMs':max(ordered),
              'scope':'Active gameplay requestAnimationFrame intervals, including browser automation; not isolated render timing.'}
            (out/'frame-intervals.json').write_text(json.dumps(frames)+'\n')
            contact_samples=p.evaluate('playabilityContacts')
            assert all(row['gap']>=-1e-6 for row in contact_samples)
            (out/'contact-samples.json').write_text(json.dumps(contact_samples)+'\n')
            report['gpu']=p.locator('#view').evaluate("""c=>{const g=c.getContext('webgl')||c.getContext('webgl2');const e=g?.getExtension('WEBGL_debug_renderer_info');return {width:c.width,height:c.height,dpr:devicePixelRatio,renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'unavailable',vendor:e?g.getParameter(e.UNMASKED_VENDOR_WEBGL):'unavailable'};}""")
            p.locator('#vault').evaluate('e=>e.open=true')
            with p.expect_download() as event:p.click('#export')
            before_path=out/'before-save-replay.json';event.value.save_as(before_path)
            p.click('#save-local');p.wait_for_function("document.querySelector('#status').textContent.includes('saved')")
            p.reload();p.wait_for_function("!document.querySelector('#play').disabled");p.click('#continue-game')
            p.wait_for_function("document.querySelector('#status').textContent.includes('Saved campaign loaded')")
            p.locator('#vault').evaluate('e=>e.open=true')
            with p.expect_download() as event:p.click('#export')
            after_path=out/'after-load-replay.json';event.value.save_as(after_path)
            assert after_path.read_bytes()==before_path.read_bytes()
            mark('Continue Game restores byte-identical resource, pickup and encounter history');screenshot('saved-continuity.png')
            report['finalReplaySha256']=sha(after_path.read_bytes())
            report['simulatedSeconds']=json.loads(after_path.read_text())['result']['tick']/60
            report['wallSeconds']=time.monotonic()-start_time
            # A separate optional encounter is staged exclusively through the
            # repository's public-command replay fixture. The played courier's
            # save above remains intact; no accepted state is injected.
            fixture=p.evaluate("async()=> (await import('./src/lab/playability-detour-fixture.js')).playabilityDetourFixture().exportRun()")
            (out/'detour-setup-replay.json').write_text(fixture)
            p.locator('#load-save').set_input_files({'name':'detour-setup.json','mimeType':'application/json','buffer':fixture.encode()})
            p.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')")
            resume();tick=int(s()['tick']);screenshot('opponent-detour-start.png')
            p.wait_for_function(f"Number({live}.tick)>={tick+1000}",timeout=30000)
            trace=p.evaluate('playabilityActorTrace');assert trace
            car=[float(s()['x']),float(s()['z'])]
            assert min(row['position'][2] for row in trace)<car[1]-2.3 and max(row['position'][2] for row in trace)>car[1]+2.3
            near=p.evaluate('playabilityContacts.filter(x=>x.id==="intercept-unit")')
            assert all(row['gap']>=-1e-6 for row in near)
            report['opponentNavigation']={'setup':'Imported public-command fixture with explicit historical continuation; separate optional encounter.',
              'ticksObserved':int(s()['tick'])-tick,'samples':len(trace),'car':car,'minX':min(r['position'][0] for r in trace),
              'maxX':max(r['position'][0] for r in trace),'minZ':min(r['position'][2] for r in trace),'maxZ':max(r['position'][2] for r in trace),
              'minimumPlayerContactGap':min((r['gap'] for r in near),default=None)}
            (out/'opponent-detour-trace.json').write_text(json.dumps(trace)+'\n')
            target=next(b for b in contacts() if b['id']=='intercept-unit')['position']
            aim(math.atan2(car[0]-target[0],car[1]-target[2]),0);screenshot('opponent-detour-observed.png');pause()
            with p.expect_download() as event:p.click('#export')
            event.value.save_as(out/'detour-observed-replay.json')
            report['status']='pass'
    except BaseException as e:report.update(status='failed',error=repr(e));raise
    finally:
        report['files']=[{'path':str(p.relative_to(out)),'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in sorted(out.rglob('*')) if p.is_file() and p.name!='manifest.json']
        write();print(report['status'],out/'manifest.json')


if __name__=='__main__':main()
