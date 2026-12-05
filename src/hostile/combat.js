// SPDX-License-Identifier: Apache-2.0
// Original finite opponent policy. Rendering never activates or updates actors.
import {CLASSES,freeze,queriesForCatalogue} from './catalogue.js';
import {hostileBody} from './geometry.js';
import {actorBodies,playerBody,staticBodies,sweepClear,overlaps} from '../playability/actors.js';
import {hitDistance} from '../city/combat.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {MOUNTED_PROFILES} from './equipment.js';
import {invariant} from '../city/invariants.js';
const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
const region=(a,b,half=[0,0,0])=>[a.map((n,i)=>Math.min(n,b[i])-half[i]),a.map((n,i)=>Math.max(n,b[i])+half[i])];
export function hostileLineClear(world,s,a,b,ignore=''){
 const n=distance(a,b);if(n<1e-9)return true;
 const ray=b.map((v,i)=>(v-a[i])/n),boxes=staticBodies(world,s,region(a,b));
 return !boxes.some(box=>box.id!==ignore&&hitDistance(a,ray,box.min,box.max,n-1e-6)!==Infinity);
}
function safeMove(world,s,a,to,actors){
 const spec=CLASSES[a.classId];
 if(spec.mode==='air'&&(to[1]<12||to[1]>60))return false;
 if(!world.queries.clear(a.position,to,spec.half))return false;
 const dynamic=[...staticBodies(world,s,region(a.position,to,spec.half)).filter(b=>!b.id.startsWith('static-')),playerBody(s),...actorBodies({...s,hostile:{...s.hostile,actors}})];
 return sweepClear(a.position,to,spec.half,dynamic,a.id);
}
// Replan at most every 45 ticks. Each plan expands at most 192 nodes in a finite
// 48m pedestrian or 96m road square, with at most 24 retained waypoints. Only actual swept-clear edges
// are admitted. This city-specific policy is not a second navigation engine.
function pathAround(world,s,actor,target,actors,home){
 const spec=CLASSES[actor.classId],step=spec.mode==='road'?4:2,start=actor.position,origin=[math.scalar(start[0]),math.scalar(start[2])],key=(x,z)=>x+','+z;
 const open=[{x:0,z:0,g:0,f:distance(start,target),p:start}],nodes=new Map([[key(0,0),open[0]]]),closed=new Set();let best=open[0],expanded=0;
 while(open.length&&expanded++<192){
  open.sort((a,b)=>a.f-b.f||a.g-b.g||a.x-b.x||a.z-b.z);const node=open.shift(),id=key(node.x,node.z);if(closed.has(id))continue;closed.add(id);
  if(distance(node.p,target)<distance(best.p,target))best=node;
  if(distance(node.p,target)<step*1.5){best=node;break;}
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const x=node.x+dx,z=node.z+dz,k=key(x,z);if(Math.abs(x)>12||Math.abs(z)>12||closed.has(k))continue;
   const p=[math.scalar(origin[0]+x*step),start[1],math.scalar(origin[1]+z*step)];
   if(distance(p,home)>spec.leash||spec.mode==='road'&&!world.queries.onRoad([p[0],p[2]])||!safeMove(world,s,{...actor,position:node.p},p,actors))continue;
   const g=node.g+Math.hypot(dx,dz)*step,prior=nodes.get(k);if(prior&&prior.g<=g)continue;
   const next={x,z,g,f:g+distance(p,target),p,parent:node};nodes.set(k,next);open.push(next);
  }
 }
 const route=[];for(let n=best;n.parent;n=n.parent)route.unshift(n.p);return route.slice(0,24);
}
export function stepHostiles(s,world,catalogue,hit=null){
 let h=s.hostile,actors=h.actors.map(a=>({...a,route:a.route.map(p=>[...p])})),health=s.health,vehicle=s.vehicle,aircraft=s.aircraft,kills=h.kills,notice='none';
 if(hit){const a=actors[hit.index];if(a?.hp){a.hp=Math.max(0,a.hp-hit.damage);a.alertTicks=240;a.cooldown=Math.max(a.cooldown,12);notice=a.hp?'hostile-hit':'hostile-down';if(!a.hp){a.status='disabled';a.cooldown=0;a.route=[];kills++;}}}
 const player=playerBody(s),target=player.position;
 for(let i=0;i<actors.length;i++){
  const a=actors[i],record=catalogue[i],spec=CLASSES[a.classId];if(!a.hp)continue;
  a.cooldown=Math.max(0,a.cooldown-1);a.alertTicks=Math.max(0,a.alertTicks-1);a.searchTicks=Math.max(0,a.searchTicks-1);
  const d=distance(a.position,target),activation=spec.perception+35,homeDistance=distance(a.position,record.home);
  if(d>activation&&homeDistance<.15){a.status='dormant';a.route=[];continue;}
  const compatible=spec.mode==='air'?s.mode==='air':s.mode!=='air'||Math.abs(target[1]-a.position[1])<=spec.range;
  const visible=compatible&&d<=spec.perception&&hostileLineClear(world,s,a.position,target,s.mode==='street'?'parked-road':s.mode==='air'?'parked-air':'');
  if(visible){a.alertTicks=240;a.searchTicks=180;}
  const homeTarget=distance(target,record.home)>spec.leash;
  let aim=null;
  if(homeTarget){a.status=homeDistance>.25?'return':'guard';aim=record.home;}
  else if(!visible&&!a.alertTicks){
   if(['drone','patrol','road-interceptor'].includes(a.classId)){
    aim=[record.home[0]+(a.waypoint%2?-5:5),record.home[1],record.home[2]];
    if(distance(a.position,aim)<.15){a.waypoint=(a.waypoint+1)%2;aim=[record.home[0]+(a.waypoint?-5:5),record.home[1],record.home[2]];}a.status='patrol';
   }else{a.status=homeDistance>.25?'return':'guard';aim=record.home;}
  }
  else if(visible&&d<=spec.range&&d>=spec.minRange){
   a.status='engage';a.route=[];
   if(!a.cooldown){
    if(s.mode==='ground')health=Math.max(0,health-spec.damage);
    else if(s.mode==='street'){vehicle={...vehicle,hull:Math.max(0,vehicle.hull-spec.damage)};if(!vehicle.hull)vehicle.speed=0;}
    else aircraft={...aircraft,hull:Math.max(0,aircraft.hull-spec.damage)};
    a.cooldown=spec.interval;if(notice==='none')notice='hostile-attack';
   }
  }else if(visible&&d<spec.minRange){a.status='reposition';aim=a.position.map((n,j)=>n+(n-target[j])/(d||1)*(spec.minRange-d+1));}
  else if(a.alertTicks){a.status=visible?'pursue':'investigate';aim=target;}
  else{a.status='patrol';const side=(Math.floor((s.tick+i*60)/300)%2)*2-1;aim=[record.home[0]+side*5,record.home[1],record.home[2]];}
  if(!aim)continue;
  aim=aim.map((n,j)=>j===1?(spec.mode==='air'?Math.max(20,Math.min(54,n)):record.home[1]):n);
  if(distance(aim,record.home)>spec.leash)aim=record.home;
  const n=distance(a.position,aim);if(n<.1)continue;
  let destination=aim;
  if(!safeMove(world,s,a,aim,actors)){
   if(s.tick>=a.navTick){a.route=pathAround(world,s,a,aim,actors,record.home);a.navTick=s.tick+45;}
   while(a.route.length&&distance(a.position,a.route[0])<.15)a.route.shift();destination=a.route[0];
  }else a.route=[];
  if(!destination)continue;
  const length=distance(a.position,destination),step=Math.min(length,spec.speed/60),to=a.position.map((n,j)=>math.scalar(n+(destination[j]-n)*step/length));
  if(distance(to,record.home)<=spec.leash+.000001&&(spec.mode!=='road'||world.queries.onRoad([to[0],to[2]]))&&safeMove(world,s,a,to,actors))a.position=to;
  else a.route=[];
 }
 return {...s,health,vehicle,aircraft,hostile:freeze({...h,actors,kills}),notice:notice==='none'?s.notice:notice};
}
export function hostileDrops(s,catalogue,world=null){
 return s.hostile.actors.flatMap((a,i)=>{
  if(a.hp||s.hostile.collected.includes(a.id))return [];
  const spec=CLASSES[a.classId],record=catalogue[i];let position=[...a.position];
  if(spec.mode==='air'){position=[...record.dropPosition];
  }else{position[1]=record.home[1]-spec.height+.35;const q=world?.queries??queriesForCatalogue(catalogue),p=[position[0],position[2]];if(!q||!q.clearGround(p,p,.3,position[1]-.35))position=[...record.dropPosition];}
  return [{id:a.id,kind:spec.drop,amount:spec.amount,position,owner:spec.drop==='mounted'?'road':null,layer:spec.mode==='air'?'surface':record.layer,label:spec.label+' supply cache'}];
 });
}
export function collectHostileDrop(s,world,catalogue){
 if(s.mode!=='ground')return null;
 for(const drop of hostileDrops(s,catalogue,world)){
  const p=[drop.position[0],drop.position[2]];
  if(Math.abs(drop.position[1]-.35-s.genesis.elevation)>.01||Math.hypot(s.position[0]-p[0],s.position[1]-p[1])>1.6||!world.queries.clearGround(s.position,p,0,s.genesis.elevation))continue;
  let patch={},ledger={},amount=0;
  if(drop.kind==='ammo'){amount=Math.min(drop.amount,96-s.weapon.reserve);if(amount){patch.weapon={...s.weapon,reserve:s.weapon.reserve+amount};ledger.ammoGranted=s.playability.ammoGranted+amount;}}
  if(drop.kind==='medical'){amount=Math.min(drop.amount,100-s.health);if(amount){patch.health=s.health+amount;ledger.medicalGranted=s.playability.medicalGranted+amount;}}
  if(drop.kind==='repair'){const key=Math.hypot(s.position[0]-s.vehicle.position[0],s.position[1]-s.vehicle.position[1])<=5?'vehicle':Math.hypot(s.position[0]-s.aircraft.position[0],s.position[1]-s.aircraft.position[1])<=5?'aircraft':null;if(key&&world.queries.clearGround(s.position,s[key].position,0,s.genesis.elevation)){amount=Math.min(40,100-s[key].hull);if(amount){patch[key]={...s[key],hull:s[key].hull+amount};ledger.repairGranted=s.playability.repairGranted+amount;}}}
  if(drop.kind==='mounted'){const w=s.playability.mounted.road;if(Math.hypot(s.position[0]-s.vehicle.position[0],s.position[1]-s.vehicle.position[1])<=8&&world.queries.clearGround(s.position,s.vehicle.position,0,s.genesis.elevation)){amount=Math.min(drop.amount,96-w.reserve);if(amount)ledger.mounted={...s.playability.mounted,road:{...w,reserve:w.reserve+amount,granted:w.granted+amount}};}}
  if(drop.kind==='salvage'){amount=drop.amount;patch.credits=s.credits+amount;patch.economy={...s.economy,earned:s.economy.earned+amount};}
  if(amount)return {...s,...patch,playability:freeze({...s.playability,...ledger}),hostile:freeze({...s.hostile,collected:[...s.hostile.collected,drop.id]}),notice:'Recovered '+drop.kind+' from disabled '+CLASSES[s.hostile.actors.find(a=>a.id===drop.id).classId].label+'.'};
 }return null;
}
export function assertHostiles(before,s,world,catalogue){
 const h=s.hostile,b=before.hostile;
 invariant(Number.isSafeInteger(h.nextSequence)&&h.nextSequence>=b.nextSequence&&h.nextSequence<=32768&&new Set(h.ownedRigs).size===h.ownedRigs.length&&h.ownedRigs.every(id=>MOUNTED_PROFILES.some(p=>p.id===id))&&b.ownedRigs.every(id=>h.ownedRigs.includes(id))&&Number.isSafeInteger(h.recoveries)&&h.recoveries>=b.recoveries,'INV-HOSTILE-008','Bounded transactions and owned equipment');
 for(const kind of ['road','air']){const spec=MOUNTED_PROFILES.find(p=>p.id===h.rigs[kind]&&p.kind===kind),w=s.playability.mounted[kind];invariant(spec&&h.ownedRigs.includes(spec.id)&&w.mag<=spec.capacity&&w.reloadLeft<=spec.reload&&w.cooldown<=28,'INV-HOSTILE-009','Compatible owned mounted profile');}
 invariant(s.credits===s.economy.earned-s.economy.spent&&s.credits>=0,'INV-HOSTILE-010','One credit ledger');
 invariant(h.rules==='seclusion.hostile-state.v1'&&h.actors.length===catalogue.length&&h.actors.length<=35,'INV-HOSTILE-001','Bounded declared opposition');
 invariant(h.kills===h.actors.filter(a=>!a.hp).length&&h.kills>=b.kills,'INV-HOSTILE-002','Monotonic defeat lifecycle');
 invariant(new Set(h.collected).size===h.collected.length&&b.collected.every(id=>h.collected.includes(id))&&h.collected.every(id=>h.actors.some(a=>a.id===id&&!a.hp)),'INV-HOSTILE-003','Unique local defeat rewards');
 for(let i=0;i<h.actors.length;i++){
  const a=h.actors[i],prior=b.actors[i],d=catalogue[i],spec=CLASSES[d.classId];
  invariant(a.id===d.id&&a.classId===d.classId&&Array.isArray(a.position)&&a.position.length===3&&a.position.every(Number.isFinite)&&Number.isInteger(a.hp)&&a.hp>=0&&a.hp<=prior.hp&&a.hp<=spec.hp,'INV-HOSTILE-004','Identity, pose and health');
  invariant(['dormant','guard','patrol','investigate','pursue','engage','reposition','retreat','return','disabled'].includes(a.status)&&(!a.hp?a.status==='disabled'&&a.cooldown===0:a.status!=='disabled')&&[a.cooldown,a.alertTicks,a.searchTicks,a.navTick,a.waypoint].every(n=>Number.isSafeInteger(n)&&n>=0),'INV-HOSTILE-005','Finite lifecycle and timers');
  invariant(a.route.length<=24&&a.route.every(p=>p.length===3&&p.every(Number.isFinite))&&distance(a.position,d.home)<=spec.leash+.000001,'INV-HOSTILE-006','Bounded navigation and pursuit');
  if(a.hp)invariant(world.queries.clear(a.position,a.position,spec.half),'INV-HOSTILE-007','Living opponent never enters static geometry');
 }
}
