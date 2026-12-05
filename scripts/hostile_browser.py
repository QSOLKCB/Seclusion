"""Packaged Hostile City operation through the public controls, with no pose injection."""
import argparse, hashlib, importlib.metadata, json, math, time
from pathlib import Path
# The public keyboard commands are 8 yaw / 6 pitch units per tick. The
# public look stick supplies finer units, including under batched RAF ticks.
def aim_stick_fraction(error, scale):
    # GroundClock receives at most 0.1 s (six 60 Hz ticks) per frame.
    units = max(1, min(4, math.floor(abs(error) / (.004 * 6))))
    return -math.copysign(.2 + .8 * units / scale, error)


def observed_aim_pulse(page, axis, before, begin, end):
    """Hold a native input until the public HUD observes angular movement."""
    begin()
    try:
        page.wait_for_function(
            """([axis,before])=>Number(document.querySelector('#state').dataset[axis])!==before""",
            arg=[axis, before], timeout=10000)
    finally:
        end()
    # Sample a tick after release so the next correction uses the resulting pose,
    # including any additional ticks admitted during the release round-trip.
    tick = int(page.locator('#state').get_attribute('data-tick'))
    page.wait_for_function(
        "tick=>Number(document.querySelector('#state').dataset.tick)>tick",
        arg=tick, timeout=10000)


def dispatch_combat(state, target_list, engage):
    """Empty target sets cannot require a combat input transition."""
    targets = target_list(state)
    if not targets:
        return False
    engage(state, targets)
    return True


class WalkProgress:
    """Bound active movement by simulated ticks and observable progress."""
    def __init__(self, distance, tick):
        self.budget = math.ceil(distance * 60 / 4.5 * 2) + 600
        self.used = 0
        self.last_tick = tick
        self.best = distance
        self.last_progress = 0

    def observe(self, distance, tick):
        self.used += max(0, tick - self.last_tick)
        self.last_tick = tick
        if distance < self.best - .25:
            self.best = distance
            self.last_progress = self.used
        return self.used <= self.budget and self.used - self.last_progress <= 240

    def resume(self, tick):
        # Combat is separately bounded; do not charge its ticks to walking.
        self.last_tick = tick


def rayhit(origin,direction,body,limit):
    lo,hi=0.0,limit
    for j in range(3):
        if abs(direction[j])<1e-12:
            if origin[j]<body['min'][j] or origin[j]>body['max'][j]:return math.inf
        else:
            a=(body['min'][j]-origin[j])/direction[j];b=(body['max'][j]-origin[j])/direction[j]
            lo=max(lo,min(a,b));hi=min(hi,max(a,b))
            if lo>hi:return math.inf
    return lo

def clear_target_ray(origin, direction, body, obstacles, bodies, limit):
    """A target is shootable only if it is the first finite intersection.

    Match selectHostile's strict nearest-hit admission: an obstacle at the
    same distance also blocks a shot. Keep physical bodies unchanged.
    """
    hit = rayhit(origin, direction, body, limit)
    if not hit < limit:
        return False
    if any(rayhit(origin, direction, box, hit) <= hit for box in obstacles):
        return False
    return not any(other['id'] != body['id'] and
                   rayhit(origin, direction, other, hit) <= hit
                   for other in bodies)


def direction_for(yaw, pitch):
    cos = math.cos(pitch)
    return [-math.sin(yaw)*cos, math.sin(pitch), -math.cos(yaw)*cos]


def next_shot_ray(d):
    # The native route starts with the standard service/road-pulse/air-pulse
    # loadouts and never reconfigures them. Mirror aimAngles for those profiles
    # (seed 2096), including unsigned 32-bit JS multiplication/wrap.
    mode = d['mode']
    shot = int(d['shots'] if mode == 'ground' else d['mountedShots']) + 1
    spread, limit = {'ground': (1, 55), 'street': (1, 80), 'air': (2, 135)}[mode]
    bits = ((2096 ^ ((shot * 2654435761) & 0xffffffff)) * 1664525 + 1013904223) & 0xffffffff
    yaw = float(d['yaw']) + ((bits & 255) / 127.5 - 1) * spread * .003
    pitch = float(d['pitch']) + (((bits >> 8) & 255) / 127.5 - 1) * spread * .003
    return direction_for(yaw, pitch), limit


def main():
    from city_browser import campaign_browser, ROOT
    from evidence_identity import source_identity
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--package',type=Path,required=True);parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--branch',choices=['guild','circuit'],default='guild')
    args=parser.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    manifest=json.loads((args.package/'PACKAGE-MANIFEST.json').read_text())
    runtime=[f for f in manifest['files'] if f['path'].startswith(('src/','vendor/')) or f['path'] in ('index.html','style.css')]
    report={'format':'seclusion.hostile-browser.v1','status':'running','source':source_identity(),'runtimeFiles':runtime,
        'servedMatchesSourceAtStart':all(sha((ROOT/f['path']).read_bytes())==f['sha256'] for f in runtime),
        'packageManifestSha256':sha((args.package/'PACKAGE-MANIFEST.json').read_bytes()),'playwright':importlib.metadata.version('playwright'),
        'driverSha256':sha(Path(__file__).read_bytes()),'viewport':{'width':960,'height':800},
        'branch':args.branch,'route':[],'limitations':['Native keyboard movement/fire and coarse aim; public look-stick fine aim via native pointer, not a human playthrough.','SwiftShader observations do not establish owner hardware performance.']}
    assert all(sha((args.package/f['path']).read_bytes())==f['sha256'] for f in manifest['files'])
    start=time.monotonic();held=set();fighting=False;travel={'ground':0.0,'street':0.0,'air':0.0};last=None
    def write():(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    write()
    try:
        with campaign_browser(args.package,viewport=report['viewport'],accept_downloads=True,record_video_dir=str(out/'video'),record_video_size=report['viewport']) as (p,base):
            report['chromium']=p.context.browser.version;p.set_default_timeout(20000)
            p.add_init_script("""window.genesisFrames=[];window.genesisSets=[];let prior=0;function collect(t){if(document.querySelector('#state')?.textContent.startsWith('Live')){if(prior&&genesisFrames.length<60000)genesisFrames.push(t-prior);prior=t;const raw=document.querySelector('#view')?.dataset.workingSet;if(raw&&genesisSets.length<60000)genesisSets.push(JSON.parse(raw));}else prior=0;requestAnimationFrame(collect)}requestAnimationFrame(collect);""")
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
                elif not p.locator('#hostile-choice').evaluate('e=>e.open'):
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
                        if not fighting and fight(d):d=state();check(d)
                        if predicate(d):return
                        keys(controller(d));wait()
                    controller_failure(label+' timed out')
                finally:keys()
            def pos(d):return [float(d['x']),float(d['z'])]
            def wrap(v):return math.atan2(math.sin(v),math.cos(v))
            def walk_direct(target):
                d=state();distance=math.dist(pos(d),target)
                progress=WalkProgress(distance,int(d['tick']))
                # A long waypoint is not equivalent to a short one. Keep an
                # independent wall watchdog for a frozen or very slow browser.
                deadline=time.monotonic()+max(90,30+4*distance/4.5)
                try:
                    while time.monotonic()<deadline:
                        d=state();check(d);distance=math.dist(pos(d),target)
                        if distance<.55:return True
                        if not progress.observe(distance,int(d['tick'])):
                            mark('Walk progress stalled or tick budget exhausted',target=target,remainingMetres=distance,movementTicks=progress.used)
                            return False
                        if fight(d):
                            d=state();check(d);progress.resume(int(d['tick']))
                            if math.dist(pos(d),target)<.55:return True
                        dx,dz=target[0]-float(d['x']),target[1]-float(d['z']);yaw=float(d['yaw'])
                        f=-math.sin(yaw)*dx-math.cos(yaw)*dz;side=math.cos(yaw)*dx-math.sin(yaw)*dz
                        # Use the nearest of eight public movement directions.
                        # A tiny lateral residual must not halve forward progress.
                        threshold=max(.12,max(abs(f),abs(side))*(math.sqrt(2)-1))
                        keys((['w' if f>0 else 's'] if abs(f)>threshold else [])+(['d' if side>0 else 'a'] if abs(side)>threshold else []))
                        wait()
                    mark('Walk wall watchdog exhausted',target=target,remainingMetres=math.dist(pos(state()),target),movementTicks=progress.used)
                    return False
                finally:keys()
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
            def contacts():return p.locator('#map').evaluate("e=>JSON.parse(e.dataset.contacts||'[]')")
            def aim_origin(d):
                return [float(d['x']),float(d['altitude']) if d['mode']=='air' else float(d['elevation'])+1.59,float(d['z'])]
            def shot_obstacles(d):
                obstacles=list(info['boxes'])
                for mode,x,z,y,half in [('street',float(d['carX']),float(d['carZ']),.735,[2,.735,2]),('air',float(d['airX']),float(d['airZ']),float(d['altitude']),[1.45,.55,1.45])]:
                    if d['mode']!=mode:obstacles.append({'min':[x-half[0],y-half[1],z-half[2]],'max':[x+half[0],y+half[1],z+half[2]]})
                if d['annex']=='locked':obstacles.append(info['door'])
                return obstacles
            def target_list(d):
                origin=aim_origin(d)
                classes={a['id']:a['classId'] for a in json.loads(d['hostileActors'])};bodies=contacts();result=[]
                obstacles=shot_obstacles(d)
                for body in bodies:
                    if body['group']=='neutral' or d['mode']!='air' and classes.get(body['id'])=='air-interceptor':continue
                    delta=[body['position'][j]-origin[j] for j in range(3)];distance=math.sqrt(sum(v*v for v in delta))
                    # Keyboard aiming has fixed angular increments. Engage the
                    # real targets at useful close range; never enlarge hit boxes.
                    reach=45 if classes.get(body['id'])=='air-interceptor' else 28 if body['group']=='hostile' else 17
                    if distance>reach or distance<.01:continue
                    direction=[v/distance for v in delta];pitch=math.asin(direction[1])
                    if abs(pitch)>1.3:continue
                    if not clear_target_ray(origin,direction,body,obstacles,bodies,distance+1):continue
                    result.append((distance,body,math.atan2(-delta[0],-delta[2]),pitch))
                return sorted(result,key=lambda row:row[0])
            def aim_target(identifier):
                trace=[]
                for attempt in range(100):
                    d=state();bodies=contacts();body=next((b for b in bodies if b['id']==identifier),None)
                    if body is None:return False
                    origin=aim_origin(d)
                    delta=[body['position'][i]-origin[i] for i in range(3)];length=math.sqrt(sum(n*n for n in delta))
                    if length<.01:return False
                    yaw=math.atan2(-delta[0],-delta[2]);pitch=math.asin(delta[1]/length)
                    direction,limit=next_shot_ray(d);obstacles=shot_obstacles(d)
                    # The actual spread-adjusted ray must reach the target
                    # before any wall or other actor, not merely intersect it.
                    if clear_target_ray(origin,direction,body,obstacles,bodies,limit):return True
                    if not clear_target_ray(origin,direction_for(yaw,pitch),body,obstacles,bodies,limit):return False
                    dy=wrap(yaw-float(d['yaw']));dp=pitch-float(d['pitch'])
                    yaw_axis=abs(dy)/.032>=abs(dp)/.024
                    axis='yaw' if yaw_axis else 'pitch'
                    error=dy if yaw_axis else dp
                    before=float(d[axis])
                    keys()
                    if abs(error)>.24:
                        code=('ArrowLeft' if dy>0 else 'ArrowRight') if yaw_axis else ('i' if dp>0 else 'k')
                        begin=lambda:p.keyboard.down(code)
                        end=lambda:p.keyboard.up(code)
                        control='keyboard'
                    else:
                        # A full digital pulse can span several simulation ticks
                        # in SwiftShader. Use the real public analog look stick
                        # for the residual, never a pose/command injection.
                        stick=p.locator('[data-stick="look"]')
                        stick.scroll_into_view_if_needed()
                        box=stick.bounding_box()
                        if box is None:controller_failure('Public look stick unavailable',target=identifier,attempts=trace)
                        fraction=aim_stick_fraction(error,32 if yaw_axis else 24)
                        x=box['x']+box['width']/2*(1+(fraction if yaw_axis else 0))
                        y=box['y']+box['height']/2*(1+(0 if yaw_axis else fraction))
                        def begin():
                            p.mouse.move(x,y)
                            p.mouse.down()
                        end=p.mouse.up
                        control='look-stick'
                    try:
                        observed_aim_pulse(p,axis,before,begin,end)
                    except Exception as exc:
                        controller_failure('Native combat aim input not observed',target=identifier,attempts=trace,axis=axis,control=control,error=str(exc))
                    after=state()
                    trace.append({'tick':int(after['tick']),'yawError':dy,'pitchError':dp,'control':control,'axis':axis,'before':before,'after':float(after[axis])})
                controller_failure('Native combat aim failed',target=identifier,attempts=trace)
            def fight(d=None):
                if fighting:return False
                d=state() if d is None else d
                check(d)
                return dispatch_combat(d,target_list,engage)

            def engage(d,targets):
                nonlocal fighting
                fighting=True
                try:
                    for volley in range(180):
                        if volley:
                            d=state();check(d);targets=target_list(d)
                            if not targets:return
                        keys()
                        if d['mode']!='ground':stop()
                        identifier=targets[0][1]['id'];before=d
                        if not aim_target(identifier):return
                        d=state();mag=int(d['mag'] if d['mode']=='ground' else d['mountedMag']);reserve=int(d['reserve'] if d['mode']=='ground' else d['mountedReserve'])
                        if not mag:
                            if not reserve:controller_failure('Combat resources depleted',target=identifier)
                            press('r');p.wait_for_function("()=>{const d=document.querySelector('#state').dataset;return +(d.mode==='ground'?d.mag:d.mountedMag)>0}",timeout=10000);continue
                        # Revalidate immediately before firing: aiming can take
                        # multiple frames and live contacts may have moved.
                        bodies=contacts();body=next((b for b in bodies if b['id']==identifier),None)
                        direction,limit=next_shot_ray(d)
                        if body is None or not clear_target_ray(aim_origin(d),direction,body,shot_obstacles(d),bodies,limit):continue
                        counter='shots' if d['mode']=='ground' else 'mountedShots'
                        before_shots=int(d[counter]);keys(['f'])
                        try:
                            p.wait_for_function("([counter,shots])=>Number(document.querySelector('#state').dataset[counter])>shots",arg=[counter,before_shots],timeout=10000)
                        finally:keys()
                        after=state();report.setdefault('combat',[]).append({'target':identifier,'tick':int(after['tick']),'mode':after['mode'],'health':after['health'],'mag':after['mag'],'mountedMag':after['mountedMag'],'kills':after['hostileKills'],'shotsSpent':int(after[counter])-before_shots,'targetRemains':any(b['id']==identifier for b in contacts())});write()
                    controller_failure('Combat volley budget exhausted')
                finally:keys();fighting=False
            def foot_path(target):
                return p.evaluate("""async target=>{
                  const {genesisWorld}=await import('./src/genesis/integration.js'),{sweepClear}=await import('./src/playability/actors.js');
                  const world=genesisWorld({seed:2096}),d=document.querySelector('#state').dataset,from=[+d.x,+d.z],e=+d.elevation;
                  const body=(id,x,y,z,half)=>({id,min:[x-half[0],y-half[1],z-half[2]],max:[x+half[0],y+half[1],z+half[2]]});
                  const bodies=JSON.parse(document.querySelector('#map').dataset.contacts),extra=[body('road',+d.carX,.735,+d.carZ,[2,.735,2]),body('air',+d.airX,+d.altitude,+d.airZ,[1.45,.55,1.45])];
                  if(d.annex==='locked'){const {DOOR_BOX}=await import('./src/city/scene.js');extra.push({id:'door',min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]});}
                  const legal=(a,b)=>world.queries.clearGround(a,b,.35,e)&&sweepClear([a[0],e+.9,a[1]],[b[0],e+.9,b[1]],[.35,.9,.35],[...bodies,...extra]),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
                  if(legal(from,target))return [target];
                  const open=[],known=new Map(),key=p=>p.join(',');
                  for(let x=Math.floor(from[0])-1;x<=Math.ceil(from[0])+1;x++)for(let z=Math.floor(from[1])-1;z<=Math.ceil(from[1])+1;z++){
                    const p=[x,z];if(distance(from,p)>1.5||!legal(from,p))continue;const n={p,g:distance(from,p),f:distance(from,p)+distance(p,target),previous:null};open.push(n);known.set(key(p),n);
                  }
                  let end=null;
                  for(let count=0;open.length&&count<20000;count++){
                    let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const n=open.splice(best,1)[0];if(n.done)continue;n.done=true;
                    if(distance(n.p,target)<=1.5&&legal(n.p,target)){end=n;break;}
                    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
                      const p=[n.p[0]+dx,n.p[1]+dz],old=known.get(key(p)),g=n.g+Math.hypot(dx,dz);if(old?.done||old&&old.g<=g||!legal(n.p,p))continue;
                      const next={p,g,f:g+distance(p,target),previous:n};known.set(key(p),next);open.push(next);
                    }
                  }
                  if(!end)throw Error('No bounded read-only foot route to '+target);
                  const path=[target];for(let n=end;n;n=n.previous)path.unshift(n.p);
                  const compact=[];let at=from,index=0;while(index<path.length){let last=index;for(let i=index;i<path.length&&legal(at,path[i]);i++)last=i;compact.push(path[last]);at=path[last];index=last+1;}return compact;
                }""",target)
            def walk(target):
                fight()
                # The original route is read-only and can become stale when a
                # live opponent moves. Replan from the actual current pose only
                # on bounded failure; never skip a waypoint or teleport.
                for attempt in range(4):
                    path=foot_path(target)
                    if all(walk_direct(point) for point in path):return
                    mark('Replan foot route',target=target,attempt=attempt+1)
                controller_failure('Walk route exhausted '+str(target))
            def road_path(target,foot=False):
                d=state();position=pos(d) if foot else [float(d['carX']),float(d['carZ'])]
                return p.evaluate("async({position,target})=>{const {genesisWorld}=await import('./src/genesis/integration.js'),{genesisRoadPath}=await import('./src/lab/genesis-route.js');const world=genesisWorld({seed:2096});return genesisRoadPath({state:{vehicle:{position}},world,generatedWorld:world.generated},target)}",{'position':position,'target':target})
            def drive(target):
                for point in road_path(target):road(point)
            def walk_road(target):
                for point in road_path(target,True):walk(point)
            def room_for(site):return next(i for i in world['interiors'] if i['id']==site.get('building') or any(math.dist([r['position'][0],r['position'][2]],site['position'])<.01 for r in i['rooms']))
            def enter_room(site,use_roads=True):
                room=room_for(site)
                if use_roads:walk_road([room['approach'][0],room['approach'][2]])
                target=next(r for r in room['rooms'] if math.dist([r['position'][0],r['position'][2]],site['position'])<.01)
                for point in room['route']+target['route'][3:]:walk([point[0],point[2]])
                return room,target
            def leave_room(room,target):
                for point in list(reversed(target['route']))+[room['approach']]:walk([point[0],point[2]])
            def board_car():
                d=state();walk([float(d['carX'])+2.6,float(d['carZ'])]);press('e')
                if state()['mode']!='street':controller_failure('Road boarding rejected')
            def board_air():
                d=state();target=[float(d['airX'])-2.4,float(d['airZ'])]
                if math.dist(pos(d),target)>80:walk_road(target)
                else:walk(target)
                press('e')
                try:p.wait_for_function("document.querySelector('#state').dataset.mode==='air'",timeout=10000)
                except Exception:controller_failure('Aircraft boarding rejected')
            def land():
                until(lambda d:float(d['altitude'])<=1.3,lambda d:['z','Space'],45,'land descent');press('e')
                if state()['mode']!='ground':controller_failure('Remote landing rejected')
            def objective():return objectives[int(state()['hostileStage'])]
            def site_for(target):return next(s for s in world['sites'] if s['id']==target['siteId'])
            assert p.evaluate('localStorage.length')==0
            # Enable the documented public look stick using its settings UI.
            # This also avoids acquiring pointer lock when New Game is clicked.
            p.locator('#settings > summary').click()
            p.check('#touch-enabled')
            p.locator('#settings > summary').click()
            assert p.locator('[data-stick="look"]').is_visible()
            p.click('#new-game');press('Escape');p.locator('#play').press('Enter')
            assert state()['edition']=='seclusion.hostile-city.v1';assert state()['mag']=='12' and state()['reserve']=='48'
            info=p.evaluate("async branch=>{const {genesisWorld}=await import('./src/genesis/integration.js'),{hostileObjectives}=await import('./src/hostile/missions.js'),{DOOR_BOX}=await import('./src/city/scene.js');const world=genesisWorld({seed:2096});return {world:world.generated,boxes:world.boxes.map(b=>({min:b.min,max:b.max})),objectives:hostileObjectives(world,branch),door:{min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]}}}",args.branch)
            world=info['world'];objectives=info['objectives'];assert state()['world']==world['contentId']
            mark('Fresh Hostile City twelve loaded and forty-eight reserve');snapshot('start.png')
            walk([3.2,24]);press('e');p.wait_for_function("document.querySelector('#hostile-choice').open");p.click('#hostile-'+args.branch)
            assert state()['hostileBranch']==args.branch;mark('Chose faction at physical Garage terminal')
            board_car();drive(objective()['position']);snapshot('road-combat.png');press('e');assert state()['mode']=='ground'
            goal=site_for(objective());room,target=enter_room(goal,False);press('e');assert state()['hostileStage']=='3';snapshot('guardian.png');mark('Defeated guardian and recovered breaker key')
            # The defeated guardian leaves a finite physical ammunition cache.
            actor=next(a for a in json.loads(state()['hostileActors']) if a['id']=='breaker-guardian');walk([actor['position'][0],actor['position'][2]]);press('e');assert 'breaker-guardian' in state()['hostileCollected'];mark('Collected physical guardian supply')
            leave_room(room,target);board_car()
            if state()['hostileStage']=='3':drive(objective()['position'])
            assert state()['hostileStage']=='4';drive([0,24]);press('e');walk([3.2,24]);press('e');assert state()['hostileStage']=='5';mark('Road interception complete and key delivered')
            for target in [[2.6,17],[1.5,13],[0,8]]:walk(target)
            board_air();target=objective();fly(target['position'],target['elevation']);fight()
            if state()['hostileStage']=='5':p.wait_for_timeout(100)
            assert state()['hostileStage']=='6';snapshot('air-combat.png');mark('Defeated airborne interceptor')
            pad=site_for(objective());fly(pad['position'],48);land();assert state()['hostileStage']=='7';mark('Landed in remote district with the same resources')
            goal=site_for(objective());room,target=enter_room(goal);press('e');assert state()['hostileStage']=='8';snapshot('remote-recovery.png');leave_room(room,target)
            goal=site_for(objective());lift=next(l for l in world['lifts'] if l['district']==goal['district']);entry=next(s for s in world['sites'] if s.get('lift')==lift['id'] and s['kind']=='underground-access');room,target=enter_room(entry);press('e');assert state()['elevation']=='-4.8'
            for point in lift['rooms'][0]['route']:walk([point[0],point[2]])
            press('e');assert state()['hostileStage']=='9';snapshot('underground-cipher.png');mark('Recovered underground cipher')
            for point in reversed(lift['rooms'][0]['route']):walk([point[0],point[2]])
            press('e');leave_room(room,target);board_air();fly([5,-23.4],48);land()
            for target in [[0,8],[1.5,13],[2.6,17],[3.2,24]]:walk(target)
            press('e');assert state()['hostileStage']=='10';mark('Completed faction operation and received its reward');snapshot('operation-complete.png')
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
        report['wallSeconds']=time.monotonic()-start
        report['travelMetres']=travel
        report['files']=[{'path':str(f.relative_to(out)),'bytes':f.stat().st_size,'sha256':sha(f.read_bytes())} for f in sorted(out.rglob('*')) if f.is_file() and f.name!='manifest.json'];write()
    print(json.dumps({'status':report['status'],'out':str(out),'travelMetres':travel,'wallSeconds':report['wallSeconds']}))
if __name__=='__main__':main()
