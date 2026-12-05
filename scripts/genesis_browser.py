"""Packaged Genesis traversal through the public controls, with no pose injection."""
import argparse, hashlib, importlib.metadata, json, math, time
from pathlib import Path
from city_browser import campaign_browser, ROOT
from evidence_identity import source_identity

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--package',type=Path,required=True);parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    manifest=json.loads((args.package/'PACKAGE-MANIFEST.json').read_text())
    runtime=[f for f in manifest['files'] if f['path'].startswith(('src/','vendor/')) or f['path'] in ('index.html','style.css')]
    report={'format':'seclusion.genesis-browser.v1','status':'running','source':source_identity(),'runtimeFiles':runtime,
        'servedMatchesSourceAtStart':all(sha((ROOT/f['path']).read_bytes())==f['sha256'] for f in runtime),
        'packageManifestSha256':sha((args.package/'PACKAGE-MANIFEST.json').read_bytes()),'playwright':importlib.metadata.version('playwright'),
        'driverSha256':sha(Path(__file__).read_bytes()),'viewport':{'width':960,'height':800},
        'route':[],'limitations':['Native keyboard route, not a human playthrough.','SwiftShader observations do not establish owner hardware performance.']}
    assert all(sha((args.package/f['path']).read_bytes())==f['sha256'] for f in manifest['files'])
    start=time.monotonic();held=set();travel={'ground':0.0,'street':0.0,'air':0.0};last=None
    def write():(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    write()
    try:
        with campaign_browser(args.package,viewport=report['viewport'],accept_downloads=True,record_video_dir=str(out/'video'),record_video_size=report['viewport']) as (p,base):
            report['chromium']=p.context.browser.version;p.set_default_timeout(20000)
            p.add_init_script("""window.genesisFrames=[];window.genesisSets=[];let prior=0;function collect(t){if(document.querySelector('#state')?.textContent.startsWith('Live')){if(prior&&genesisFrames.length<24000)genesisFrames.push(t-prior);prior=t;const raw=document.querySelector('#view')?.dataset.workingSet;if(raw&&genesisSets.length<24000)genesisSets.push(JSON.parse(raw));}else prior=0;requestAnimationFrame(collect)}requestAnimationFrame(collect);""")
            p.goto(base);p.wait_for_function("!document.querySelector('#play').disabled")
            report['initialLoad']=p.evaluate("()=>({navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),readyMs:performance.now(),heapBytes:performance.memory?.usedJSHeapSize??null})")
            def state():
                nonlocal last
                d=p.locator('#state').evaluate('e=>({...e.dataset})');q=[float(d['x']),float(d['z'])]
                if last and last[0]==d['mode']:travel[d['mode']]+=math.dist(q,last[1])
                speeds=report.setdefault('observedMaxSpeed',{'street':0.0,'air':0.0})
                if d['mode'] in speeds:speeds[d['mode']]=max(speeds[d['mode']],abs(float(d['speed'])))
                last=(d['mode'],q);report['lastState']=d;return d
            def keys(desired=()):
                nonlocal held
                desired=set(desired)
                for k in held-desired:p.keyboard.up(k)
                for k in desired-held:p.keyboard.down(k)
                held=desired
            def wait():p.wait_for_timeout(45)
            def mark(event,**extra):report['route'].append({'action':event,'state':state(),'wallSeconds':time.monotonic()-start,'travelMetres':dict(travel),**extra});write()
            def press(k):
                keys();before=state();started=time.monotonic();p.keyboard.press(k);dispatched=state()
                if k=='Escape':p.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
                else:
                    # Sampling after dispatch prevents an unrelated tick between
                    # the first HUD read and keydown from satisfying this wait.
                    try:p.wait_for_function("tick=>Number(document.querySelector('#state').dataset.tick)>tick",arg=int(dispatched['tick']),timeout=10000)
                    except Exception:controller_failure('No authoritative tick after native '+k,before=before)
                after=state();report.setdefault('interactionTicks',[]).append({'key':k,'beforeTick':int(before['tick']),'dispatchTick':int(dispatched['tick']),'afterTick':int(after['tick']),'beforeMode':before['mode'],'afterMode':after['mode'],'position':pos(after),'notice':after['notice'],'wallMs':(time.monotonic()-started)*1000})
            def check(d):
                if d['phase']!='running':raise AssertionError('Run stopped '+json.dumps(d))
            def controller_failure(label,**extra):
                keys();mark('Controller failure',label=label,**extra)
                p.locator('#game').screenshot(path=out/'controller-failure.png')
                if p.locator('#state').inner_text().startswith('Live'):p.keyboard.press('Escape')
                p.locator('#vault').evaluate('e=>e.open=true')
                with p.expect_download() as dl:p.click('#export')
                dl.value.save_as(out/'failure-replay.json')
                raise AssertionError(label+' '+json.dumps(state()))
            def until(predicate,controller,seconds,label):
                end=time.monotonic()+seconds
                try:
                    while time.monotonic()<end:
                        d=state();check(d)
                        if predicate(d):return
                        keys(controller(d));wait()
                    controller_failure(label+' timed out')
                finally:keys()
            def pos(d):return [float(d['x']),float(d['z'])]
            def wrap(v):return math.atan2(math.sin(v),math.cos(v))
            def walk(target):
                def control(d):
                    dx,dz=target[0]-float(d['x']),target[1]-float(d['z']);yaw=float(d['yaw'])
                    f=-math.sin(yaw)*dx-math.cos(yaw)*dz;side=math.cos(yaw)*dx-math.sin(yaw)*dz
                    return (['w' if f>0 else 's'] if abs(f)>.25 else [])+(['d' if side>0 else 'a'] if abs(side)>.25 else [])
                until(lambda d:math.dist(pos(d),target)<.55,control,90,'walk '+str(target))
            def stop():until(lambda d:abs(float(d['speed']))<.001,lambda d:['Space'],12,'brake')
            def road(target):
                stop()
                def bearing(d):return wrap(math.atan2(float(d['x'])-target[0],float(d['z'])-target[1])-float(d['carYaw']))
                # Bounded low-speed steering uses the same W/A/D/Space controls.
                turns=[]
                for attempt in range(400):
                    d=state();delta=bearing(d)
                    if abs(delta)<.045:break
                    duration=60 if abs(delta)>.2 else 22
                    keys(['w','a' if delta>0 else 'd']);p.wait_for_timeout(duration);keys(['Space']);p.wait_for_timeout(65)
                    turns.append({'attempt':attempt,'delta':delta,'holdMs':duration,'pose':pos(d),'yaw':float(d['carYaw'])})
                else:controller_failure('Road heading did not settle '+str(target),attempts=turns)
                report.setdefault('roadHeading',[]).append({'target':target,'attempts':len(turns),'error':bearing(state())})
                def drive(d):
                    delta=bearing(d);distance=math.dist(pos(d),target);speed=float(d['speed'])
                    if abs(delta)>.22:
                        # If frame batching overshoots a correction, brake then
                        # reacquire the bearing at walking speed. Remaining
                        # stopped forever cannot satisfy the real destination.
                        return ['Space'] if abs(speed)>.5 else ['w','a' if delta>0 else 'd']
                    if distance<speed*speed/45+1.0:return ['Space']
                    return (['w'] if speed<8 else [])+(['a' if delta>0 else 'd'] if abs(delta)>.04 else [])
                until(lambda d:math.dist(pos(d),target)<1.7,drive,150,'road '+str(target));stop();mark('Road destination',target=target)
            def fly(target,altitude=48):
                until(lambda d:abs(float(d['altitude'])-altitude)<.5,lambda d:['q' if float(d['altitude'])<altitude else 'z','Space'],45,'altitude')
                def pilot(d):
                    delta=wrap(math.atan2(float(d['x'])-target[0],float(d['z'])-target[1])-float(d['airYaw']));distance=math.dist(pos(d),target);speed=float(d['speed'])
                    braking=distance<speed*speed/90+.15 or abs(delta)>.18
                    return (['Space'] if braking else ['w'] if speed<min(17,max(1,distance*2)) else [])+(['a' if delta>0 else 'd'] if abs(delta)>.025 else [])
                until(lambda d:math.dist(pos(d),target)<.65,pilot,180,'flight '+str(target));stop();mark('Air destination',target=target)
            def snapshot(name):p.locator('#game').screenshot(path=out/name)
            assert p.evaluate('localStorage.length')==0
            p.click('#new-game');press('Escape');p.locator('#play').press('Enter')
            assert state()['edition']=='seclusion.genesis.v1';assert state()['mag']=='6' and state()['reserve']=='48'
            generated=p.evaluate("async()=>{const g=await import('./src/genesis/generator.js'),start=performance.now(),world=g.generateCity({seed:2096});return {world,generationMs:performance.now()-start}}")
            world=generated['world'];assert state()['world']==world['contentId']
            report['generatedWorld']={'bounds':world['bounds'],'districts':world['districts'],'boxes':len(world['boxes']),'sites':len(world['sites']),'interiors':len(world['interiors']),'generationMs':generated['generationMs'],'generationScope':'Separate warmed generator call in the actual browser; initial application load is recorded independently.'}
            mark('Fresh generated city');snapshot('start.png')
            walk([3,23]);walk([2.6,19]);press('e');assert state()['mode']=='street'
            for target in [[0,54],[0,80],[0,128],[84,128],[84,172]]:road(target)
            assert state()['genesisStage']=='1';snapshot('district-road.png');press('e');assert state()['mode']=='ground'
            exit_state=state();around=float(exit_state['carZ'])+4;walk([float(exit_state['x']),around]);walk([88,around]);walk([88,128])
            site=next(s for s in world['sites'] if s['id']=='district-3-building-0-room-0-objective')
            interior=next(i for i in world['interiors'] if i['id']==site['building']);room=interior['rooms'][0]
            for point in [interior['approach']]+room['route']:walk([point[0],point[2]])
            press('e');assert state()['genesisStage']=='2';snapshot('interior.png');mark('Recovered supply case inside connected room')
            lift=next(l for l in world['lifts'] if l['district']==site['district']);walk([lift['upper']['position'][0],lift['upper']['position'][2]]);press('e')
            assert float(state()['elevation'])==-4.8
            for point in lift['rooms'][0]['route']:walk([point[0],point[2]])
            snapshot('underground.png');mark('Traversed underground maintenance room')
            for point in reversed(lift['rooms'][0]['route']):walk([point[0],point[2]])
            press('e');assert float(state()['elevation'])==0
            for point in list(reversed(room['route']))+[interior['approach']]:walk([point[0],point[2]])
            walk([88,128]);walk([88,172]);d=state();walk([float(d['carX'])+2.6,float(d['carZ'])]);mark('Aligned beside parked vehicle');press('e');assert state()['mode']=='street',json.dumps(state())
            for target in [[84,128],[128,128],[128,384],[-128,384],[-128,128],[0,128],[0,80],[0,44]]:road(target)
            snapshot('district-crossing.png');p.click('#world-map-open')
            p.wait_for_function("document.querySelector('#world-map').open");p.screenshot(path=out/'city-map.png')
            p.click('#world-map-close');p.locator('#play').press('Enter');press('e');assert state()['mode']=='ground'
            for target in [[3.2,44],[3.2,28],[3.2,24]]:walk(target)
            press('e');assert state()['genesisOperation']=='1';mark('Completed district delivery without resetting resources')
            # The retained gate admits a pedestrian at x=1.5 between the live
            # centre-lane jammer and the static wall; x=3.2 meets that wall.
            for target in [[1.5,24],[1.5,6],[1.5,-20],[2.6,-23.4]]:walk(target)
            press('e')
            try:p.wait_for_function("document.querySelector('#state').dataset.mode==='air'",timeout=10000)
            except Exception:controller_failure('Aircraft boarding rejected after native E')
            mark('Entered the same campaign aircraft')
            # Two separated regions, a high observation pass and an admitted apron.
            for i,target in enumerate([[-256,-256],[256,-256]],1):
                fly(target);assert int(state()['genesisStage'])==i
            snapshot('district-flight.png')
            pad=next(s for s in world['sites'] if s['id']=='district-1-pad');fly(pad['position'])
            until(lambda d:float(d['altitude'])<=1.3,lambda d:['z','Space'],45,'land descent')
            # E requires the actual apron centre, not a permissive remote landing.
            if math.dist(pos(state()),pad['position'])>1:fly(pad['position'],1.2)
            press('e');assert state()['mode']=='ground';mark('Landed and disembarked in another district')
            press('Escape')
            frames=p.evaluate('genesisFrames');working=p.evaluate('genesisSets');ordered=sorted(frames)
            (out/'frame-intervals.json').write_text(json.dumps(frames)+'\n');(out/'working-sets.json').write_text(json.dumps(working)+'\n')
            report['frameIntervals']={'samples':len(frames),'medianMs':ordered[len(ordered)//2],'p95Ms':ordered[math.ceil(len(ordered)*.95)-1],'worstMs':max(ordered),'scope':'Active RAF intervals including native input automation and screenshots.'}
            report['workingSets']={key:{'minimum':min(row[key] for row in working),'maximum':max(row[key] for row in working)} for key in working[0]}
            report['memoryBeforeReload']=p.evaluate('performance.memory?.usedJSHeapSize??null');write()
            p.locator('#vault').evaluate('e=>e.open=true')
            with p.expect_download() as dl:p.click('#export')
            before=Path(dl.value.path()).read_bytes();(out/'before-save.json').write_bytes(before)
            storage_start=time.monotonic();p.click('#save-local',timeout=120000)
            p.wait_for_function("document.querySelector('#status').textContent.includes('saved')",timeout=120000)
            report['saveWallSeconds']=time.monotonic()-storage_start
            p.reload();p.wait_for_function("!document.querySelector('#play').disabled");storage_start=time.monotonic();p.click('#continue-game',timeout=120000)
            p.wait_for_function("document.querySelector('#status').textContent.includes('Saved campaign loaded')",timeout=120000)
            report['restoreWallSeconds']=time.monotonic()-storage_start
            p.locator('#vault').evaluate('e=>e.open=true')
            with p.expect_download() as dl:p.click('#export')
            after=Path(dl.value.path()).read_bytes();(out/'after-load.json').write_bytes(after);assert before==after
            mark('Save/Continue retains world, resources, operation and assets',replayBytes=len(before),sha256=sha(before))
            report['environment']=p.locator('#view').evaluate("c=>{const g=c.getContext('webgl'),e=g.getExtension('WEBGL_debug_renderer_info');return {width:c.width,height:c.height,dpr:devicePixelRatio,renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),heap:performance.memory?.usedJSHeapSize??null}}")
            # Frame samples precede reload and are persisted from each checkpoint.
            report['travelMetres']=travel;report['travelScope']='Sampled planar path lengths; excludes vertical lift/climb and vehicle handoff displacement.';report['wallSeconds']=time.monotonic()-start;report['simulatedSeconds']=int(state()['tick'])/60;report['status']='pass'
    except Exception as error:report['status']='fail';report['error']=str(error);raise
    finally:
        report['files']=[{'path':str(f.relative_to(out)),'bytes':f.stat().st_size,'sha256':sha(f.read_bytes())} for f in sorted(out.rglob('*')) if f.is_file() and f.name!='manifest.json'];write()
    print(json.dumps({'status':report['status'],'out':str(out),'travelMetres':travel,'wallSeconds':report['wallSeconds']}))
if __name__=='__main__':main()
