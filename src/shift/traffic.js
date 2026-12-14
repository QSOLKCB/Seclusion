// SPDX-License-Identifier: Apache-2.0
import {KITS} from './fares.js';
import {sight,crossing} from './aim.js';
import {invariant} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';

// Each pair runs on perpendicular streets. Offsets in metres from spawn,
// travel sign, and (optionally) a neighbouring cross street.
const opening = [
  [-28,-1], [-61,1], [-83,-1], [-125,1], [-168,-1], [-220,1],
  [42,1], [85,-1], [126,1], [209,-1],
  [-44,1,-1], [70,-1,-1], [-140,1,-1], [76,-1,1], [-87,1,1]
];
const roles = ['traffic','traffic','gunner','traffic','traffic','ram',
  'ram','traffic','traffic','traffic','traffic','gunner'];
const health = {traffic:1, ram:3, gunner:4};
const kindAt = i => roles[i % roles.length];
export const POPULATION = opening.length * 2;
const distance = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);

function roll(s,n) {
  s.rng = (Math.imul(1664525,s.rng) + 1013904223) >>> 0;
  return Math.floor(s.rng / 4294967296 * n);
}

function spawn(s,world,i) {
  const axis = i % 2 ? 0 : 1, cross = 1-axis;
  const kind = kindAt(i), {position:p,yaw} = s.vehicle;
  const streets = world.axes;
  const street = streets.reduce((a,b) => Math.abs(a-p[cross]) < Math.abs(b-p[cross]) ? a : b);
  let [along,sign,side=0] = opening[Math.floor(i/2)];
  const centre = s.tick ? street : streets[8+side];
  const laneFor = sign => centre + (axis ? -5 : 5)*sign;
  const at = () => math.point(axis ? [laneFor(sign),along] : [along,laneFor(sign)]);
  let position = s.tick ? null : at();
  if (s.tick) {
    // Feed upcoming junctions as well as the boulevard in front of the cab.
    const heading = axis ? -Math.cos(yaw) : -Math.sin(yaw);
    let ahead = Math.abs(heading)>.5 && roll(s,4) ? Math.sign(heading) : roll(s,2) ? 1 : -1;
    if (Math.abs(p[axis]+370*ahead)>streets.at(-1)) ahead=-ahead;
    // Two lanes of sixteen sites, separated by at least 10 m. Each other
    // car's expanded 4 m half extents can exclude at most one site.
    const first=roll(s,32);
    for (let attempt=0; attempt<32; attempt++) {
      const site=(first+attempt)%32;
      along=p[axis]+(175+13*(site%16))*ahead;
      sign=site<16 ? 1 : -1;
      const candidate=at();
      if (!s.actors.some(a => a && touches(candidate,candidate,a.position))) {
        position=candidate;
        break;
      }
    }
  }
  invariant(position && world.clearGround(position,position,2),'SHIFT-SPAWN','No clear traffic lane');
  const speed = kind==='traffic' ? 12+roll(s,9) : kind==='ram' ? 30 : 25;
  return {id:++s.serial,kind,position,yaw:axis ? sign<0 ? 0 : Math.PI : -sign*Math.PI/2,
    hp:health[kind],axis,sign,lane:laneFor(sign),speed,nextFire:s.tick+90+roll(s,90)};
}

export function populate(s,world) {
  for (let i=0; i<POPULATION; i++) {
    const a = s.actors[i];
    if (!a || distance(a.position,s.vehicle.position)>420) s.actors[i] = spawn(s,world,i);
  }
}

// One vehicle moves at a time. Sweep its centre against the other vehicle
// expanded by both 2 m half extents, including grazing corner contacts.
function touches(a,b,p) {
  let near=0, far=1;
  for (let k=0; k<2; k++) {
    const lo=p[k]-4, hi=p[k]+4, d=b[k]-a[k];
    if (a[k]<lo && b[k]<lo || a[k]>hi && b[k]>hi) return false;
    if (!d) continue;
    const u=(lo-a[k])/d, v=(hi-a[k])/d;
    near=Math.max(near,Math.min(u,v));
    far=Math.min(far,Math.max(u,v));
  }
  return near<=far;
}

function remove(s,i) {
  const a=s.actors[i];
  if (a.kind!=='traffic') s.kills++;
  s.effects.push({kind:'blast',position:a.position,tick:s.tick,
    ...(s.offers?{model:a.kind,variant:a.kind==='traffic'?i%4:0,yaw:a.yaw,speed:a.speed}:{})});
  s.actors[i]=null;
}

function damage(s,amount){
  const loss=s.parts?.includes('armor')?Math.ceil(amount/2):amount;
  s.vehicle.hull=Math.max(0,s.vehicle.hull-loss);
  return loss;
}

function crash(s,i) {
  const a=s.actors[i], v=s.vehicle;
  if (s.tick>=s.vulnerable){
    const loss=a.kind==='ram'?8:3;
    damage(s,s.offers && s.hotUntil<=s.tick?(a.kind==='ram'?3:1):loss);
  }
  v.speed=math.scalar(v.speed*.63);
  s.effects.push({kind:'impact',position:v.position,tick:s.tick});
  // A civilian contact still slows the cab. Recycle the slot without
  // awarding a kill or playing the hostile breakup and explosion.
  if(s.afterglow && a.kind==='traffic')s.actors[i]=null;
  else remove(s,i);
}

function firePulse(s,world,aim) {
  const from=s.vehicle.position;
  const {target,dx,dz,range,hold}=sight(s,world,aim);
  if(hold)return;
  const end = d => math.point([from[0]+dx*d,from[1]+dz*d]);
  let position;
  if (target>=0) position=s.actors[target].position;
  else {
    // Stop a missed beam at the first wall as well.
    let clear=0,blocked=range;
    if (world.clearGround(from,end(range),0)) clear=range;
    else while (blocked-clear>.1) {
      const mid=(blocked+clear)/2;
      if (world.clearGround(from,end(mid),0)) clear=mid;
      else blocked=mid;
    }
    position=end(clear);
  }
  s.shots++;
  const kit=KITS[s.weapon??'pulse'];
  s.effects.push({kind:'shot',position,from,tick:s.tick,...(s.weapon?{weapon:s.weapon}:{})});
  s.nextPulse=s.tick+kit.delay;
  if(s.offers)s.hotUntil=s.tick+240;
  if (target<0) return;
  s.hits++;
  // One trigger, charge and hit receipt. Both locks are resolved
  // against the same snapshot, before any removals or replacements.
  if(s.weapon==='comet'){
    const second=sight(s,world,aim,target).target;
    if(second>=0){
      const other=s.actors[second].position;
      s.effects.push({kind:'trail',from,position:other,tick:s.tick,weapon:'comet'});
      remove(s,second);
    }
  }
  s.effects.push({kind:'hit',position,tick:s.tick});
  const a=s.actors[target];
  if (a.hp<=kit.damage) remove(s,target);
  else s.actors[target]={...a,hp:a.hp-kit.damage};
}

function advance(s,world,i) {
  const a=s.actors[i], p=a.position, car=s.vehicle.position;
  const d=distance(p,car);
  // In a low profile cab only close encounters become pursuits. Firing
  // alerts nearby interceptors. Classic recordings always use full range.
  const alert=!s.offers || s.hotUntil>s.tick;
  const hunt=a.kind!=='traffic' && s.vulnerable!==null &&
    (alert?d<107:a.kind==='ram' && d<16) && world.clearGround(p,car,2);
  let dx,dz,speed=a.speed,sign=a.sign,nextFire=a.nextFire;
  if (hunt) {
    dx=car[0]-p[0]; dz=car[1]-p[1];
    if (a.kind==='gunner') {
      if (d<31) speed=0;
      if (d<78 && s.tick>=s.vulnerable && s.tick>=nextFire && (!s.afterglow || !crossing(s,p,car))) {
        nextFire=s.tick+150;
        const loss=damage(s,4);
        s.effects.push({kind:'incoming',from:p,position:car,tick:s.tick,...(s.offers?{loss}:{})});
      }
    }
  } else {
    if (p[a.axis]*sign>=world.axes.at(-1)) sign=-sign;
    // Move toward the outside of the existing lane near an alert.
    // Keep the same speed, collision sweeps and actor budget.
    const yieldLane=s.afterglow && a.kind==='traffic' && alert && d<115;
    const shoulder=yieldLane?(a.axis?-1:1)*a.sign*4:0;
    const drift=a.lane+shoulder-p[1-a.axis];
    dx=a.axis ? drift : sign*12;
    dz=a.axis ? sign*12 : drift;
  }
  const yaw=math.angle(Math.atan2(-dx,-dz)), scale=speed/(60*Math.hypot(dx,dz));
  const q=math.point([p[0]+dx*scale,p[1]+dz*scale]);
  let position=p;
  if (speed && world.clearGround(p,q,2)) {
    if (touches(p,q,car)) {
      if (s.vulnerable!==null && !(s.afterglow && a.kind==='traffic')) return crash(s,i);
    } else if (!s.actors.some((b,j)=>b && i!==j && touches(p,q,b.position))) {
      position=q;
    }
  } else if (speed) sign=-sign;
  s.actors[i]={...a,position,yaw,sign,nextFire};
}

export function stepTraffic(s,world,from,fire,aim) {
  // Resolve every body swept by this one motion, even on a fatal pileup.
  for (let i=0; i<POPULATION; i++) {
    if (touches(from,s.vehicle.position,s.actors[i].position)) crash(s,i);
  }
  if (fire && s.vehicle.hull && s.tick>=s.nextPulse) firePulse(s,world,aim);
  for (let i=0; i<POPULATION && s.vehicle.hull; i++) {
    if (s.actors[i]) advance(s,world,i);
  }
  populate(s,world);
}

export function checkTraffic(s,previous) {
  invariant(s.actors.length===POPULATION && new Set(s.actors.map(a=>a.id)).size===POPULATION,
    'SHIFT-FLEET','Expected one live actor per traffic slot');
  for (let i=0; i<POPULATION; i++) {
    const a=s.actors[i], prior=previous?.actors[i];
    invariant(a.kind===kindAt(i) && Number.isInteger(a.hp) && a.hp>0 && a.hp<=health[a.kind] &&
      (!prior || (prior.id===a.id ? a.hp<=prior.hp : a.id>previous.serial)) &&
      Number.isFinite(a.yaw) && a.position.every(Number.isFinite) &&
      !touches(a.position,a.position,s.vehicle.position),'SHIFT-ACTOR','Invalid traffic identity or pose');
    Object.freeze(a);
  }
  Object.freeze(s.actors);
}
