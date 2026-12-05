// SPDX-License-Identifier: Apache-2.0
import {hitDistance} from '../city/combat.js';
import {createSpatial} from '../city/spatial.js';
import {DOOR_BOX,PAD} from '../city/scene.js';
import {invariant} from '../city/invariants.js';
import {FREE_CITY_WORLD,ESCORT_ROUTE} from './world.js';
import {FREE_CITY_MATH,GRID_UNIT} from './math.js';

const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const ENCOUNTER_TICK_LIMIT=324000;
// Original mission actors. Hostile drones hover at eye level and are non-solid,
// matching the existing patrol convention. The neutral convoy has one pose and
// one hull record; neither the renderer nor the contract ledger advances it.
export const ENCOUNTERS=freeze([
 {id:'recovery-guard',kind:'sentinel',home:[-10,55],route:[[-12,55],[-8,55]],bounds:[-13,53,-7,57],hp:4,range:4,sense:8,damage:4,speed:1.8,base:'guard',radius:.46},
 {id:'works-sentry',kind:'sentinel',home:[-32,54],route:[[-38,54],[-26,54]],bounds:[-40,51,-24,55.5],hp:5,range:5,sense:8,damage:5,speed:2.1,base:'patrol',radius:.46},
 {id:'intercept-unit',kind:'interceptor',home:[32,44],route:[[22,44],[38,44]],bounds:[18,41,44,47],hp:5,range:6,sense:10,damage:6,speed:2.8,base:'patrol',radius:.46},
 {id:'escort-hauler',kind:'hauler',home:ESCORT_ROUTE[0],route:ESCORT_ROUTE,bounds:[-39,31,1,45],hp:30,range:0,sense:0,damage:0,speed:3,base:'escort',radius:1},
 {id:'escort-raider',kind:'raider',home:[-24,44],route:[[-18,44],[-34,44]],bounds:[-40,41,-14,47],hp:3,range:6,sense:9,damage:2,speed:2.4,base:'patrol',radius:.46}
]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const active=s=>s.status==='active'&&s.hp>0;
const lifecycleEdges=freeze({dormant:['dormant','active'],active:['active','defeated','retired','arrived'],defeated:['defeated'],retired:['retired'],arrived:['arrived']});
const inside=(p,d)=>p[0]>=d.bounds[0]&&p[0]<=d.bounds[2]&&p[1]>=d.bounds[1]&&p[1]<=d.bounds[3];
const clip=(p,d)=>FREE_CITY_MATH.point([Math.max(d.bounds[0],Math.min(d.bounds[2],p[0])),Math.max(d.bounds[1],Math.min(d.bounds[3],p[1]))]);
const spatialCache=new WeakMap();
const spatial=world=>{if(!spatialCache.has(world))spatialCache.set(world,createSpatial(world));return spatialCache.get(world);};
export const initialEncounters=()=>freeze(ENCOUNTERS.map(d=>({id:d.id,status:'dormant',position:FREE_CITY_MATH.point(d.home),hp:d.hp,cooldown:0,waypoint:0,behavior:'idle',lastSeen:FREE_CITY_MATH.point(d.home),alertTicks:0})));
export function reconcileEncounters(before,activeActors,world=FREE_CITY_WORLD){
 invariant(Array.isArray(activeActors)&&activeActors.length<=ENCOUNTERS.length&&new Set(activeActors).size===activeActors.length&&activeActors.every(id=>ENCOUNTERS.some(d=>d.id===id)),'INV-DATA-252','Mission actor selection');
 assertEncounters(before,before,world);
 const selected=new Set(activeActors),next=before.map(s=>{
  if(s.status==='dormant'&&selected.has(s.id))return {...s,status:'active'};
  if(s.status==='active'&&!selected.has(s.id))return {...s,status:'retired',behavior:'idle',cooldown:0,alertTicks:0};
  return s;
 });
 const result=freeze(next);assertEncounters(before,result,world);return result;
}

function blocked(o,d,limit,door,car,world){
 if(world.boxes.some(b=>hitDistance(o,d,b.min,b.max,limit)!==Infinity))return true;
 if(!door&&hitDistance(o,d,[DOOR_BOX[0],0,DOOR_BOX[1]],[DOOR_BOX[2],2.5,DOOR_BOX[3]],limit)!==Infinity)return true;
 return hitDistance(o,d,[car[0]-2,0,car[1]-2],[car[0]+2,1.47,car[1]+2],limit)!==Infinity||
 hitDistance(o,d,[PAD[0]-1.45,.65,PAD[1]-1.45],[PAD[0]+1.45,1.75,PAD[1]+1.45],limit)!==Infinity;
}
function visible(a,b,range,door,car,world){
 const n=distance(a,b);
 // Coincident non-solid actors have no admitted aim direction and do not deal
 // contact damage. Never normalize a zero vector or manufacture a direction.
 return n>1e-9&&n<=range&&!blocked([a[0],1.59,a[1]],[(b[0]-a[0])/n,0,(b[1]-a[1])/n],n,door,car,world);
}
export function encounterHitDistance(list,position,yaw,pitch,door,car,limit=18,world=FREE_CITY_WORLD){
 const o=[position[0],1.59,position[1]],d=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
 let index=-1,nearest=limit;
 for(let i=0;i<list.length;i++){
  const s=list[i];if(!active(s)||ENCOUNTERS[i].kind==='hauler')continue;
  const [x,z]=s.position,hit=hitDistance(o,d,[x-.43,1.24,z-.36],[x+.43,1.94,z+.36],nearest);
  if(hit<nearest&&!blocked(o,d,hit,door,car,world)){nearest=hit;index=i;}
 }
 return {index,distance:index<0?Infinity:nearest};
}
function move(position,target,d,clear,car,door,dynamicClear=null,navigate=null){
 target=FREE_CITY_MATH.point(navigate?navigate(position,target,d):target);
 const n=distance(position,target);if(n===0)return position;
 const amount=Math.min(n,d.speed/60),end=n<=amount?target:FREE_CITY_MATH.point([position[0]+(target[0]-position[0])*amount/n,position[1]+(target[1]-position[1])*amount/n]);
 // The quantized candidate is what collision admits and the state commits;
 // never test an unrounded pose then publish a different rounded pose.
 const allowed=p=>inside(p,d)&&clear(position,p,d.radius,car,door,false,true)&&(!dynamicClear||dynamicClear(position,p,d.radius,d.id));
 if(allowed(end))return end;
 const x=[end[0],position[1]];if(allowed(x))return x;
 const z=[position[0],end[1]];return allowed(z)?z:position;
}
export function stepEncounters(before,{tick,mode,position,door,car,activeActors=[],hit=-1,damage=0,world=FREE_CITY_WORLD,dynamicClear=null,navigate=null}){
 invariant(Number.isSafeInteger(tick)&&tick>=1&&tick<=ENCOUNTER_TICK_LIMIT,'INV-TIME-252','Encounter tick');
 invariant(['ground','street','air'].includes(mode)&&pair(position)&&pair(car)&&typeof door==='boolean'&&Number.isInteger(hit)&&hit>=-1&&hit<ENCOUNTERS.length&&Number.isSafeInteger(damage)&&damage>=0&&damage<=100,'INV-DATA-252','Encounter input');
 const admitted=reconcileEncounters(before,activeActors,world),clear=spatial(world).clear;
 // Apply a selected shot before any movement or attack; inactive actors cannot
 // be resurrected or damaged by a stale index.
 const next=admitted.map((s,i)=>{
  if(!active(s))return s;
  const hp=i===hit&&ENCOUNTERS[i].kind!=='hauler'?Math.max(0,s.hp-damage):s.hp;
  if(!hp)return {...s,hp:0,status:'defeated',behavior:'down',cooldown:0,alertTicks:0};
  return {...s,hp,cooldown:Math.max(0,s.cooldown-1),alertTicks:Math.max(0,s.alertTicks-1)};
 });
 let hurt=0,notice=hit>=0&&next[hit].hp<before[hit].hp?(next[hit].hp?'encounter-hit':'encounter-down'):'none';
 // Fixed catalogue order is authoritative. The convoy moves before its raider,
 // so an arriving convoy is terminal before that tick's hostile target pass.
 for(let i=0;i<next.length;i++){
  let s=next[i];if(!active(s))continue;const d=ENCOUNTERS[i];
  if(d.kind==='hauler'){
   let waypoint=s.waypoint,p=s.position;
   if(waypoint<d.route.length-1&&same(p,d.route[waypoint]))waypoint++;
   // Actual road control and proximity are required on every advancing tick.
   // A parked car in the lane blocks the same swept geometry as any other car.
   if(mode==='street'&&distance(position,p)<=8)p=move(p,d.route[waypoint],d,clear,car,door,dynamicClear?((...args)=>dynamicClear(...args,next)):null,navigate);
   const arrived=waypoint===d.route.length-1&&same(p,d.route[waypoint]);
   next[i]={...s,position:p,waypoint,status:arrived?'arrived':'active',behavior:arrived?'idle':'escort'};continue;
  }
  const convoy=next[3],raid=d.id==='escort-raider'&&active(convoy)&&visible(s.position,convoy.position,d.sense,door,car,world);
  const target=FREE_CITY_MATH.point(raid?convoy.position:position),seen=(raid||mode==='ground')&&visible(s.position,target,d.sense,door,car,world);
  let behavior=s.behavior,lastSeen=s.lastSeen,alertTicks=s.alertTicks,waypoint=s.waypoint,goal=s.position;
  if(seen){
   lastSeen=clip(target,d);alertTicks=180;
   if(s.hp<=Math.floor(d.hp/3)){behavior='retreat';goal=d.home;}
   else if(distance(s.position,target)>d.range*.75){behavior='pursue';goal=lastSeen;}
   else behavior='guard';
  }else if(alertTicks){behavior='investigate';goal=lastSeen;}
  else if(s.behavior==='pursue'||s.behavior==='investigate'||s.behavior==='retreat'||s.behavior==='return'){
   behavior=same(s.position,d.home)?d.base:'return';goal=d.home;
  }else if(d.base==='patrol'){
   behavior='patrol';if(same(s.position,d.route[waypoint]))waypoint=(waypoint+1)%d.route.length;goal=d.route[waypoint];
  }else{behavior='guard';goal=d.home;}
  const p=move(s.position,goal,d,clear,car,door,dynamicClear?((...args)=>dynamicClear(...args,next)):null,navigate);let cooldown=s.cooldown;
  if((raid||mode==='ground')&&!cooldown&&(!dynamicClear||distance(p,target)>=.8)&&visible(p,target,d.range,door,car,world)){
   cooldown=75;
   if(raid){const hp=Math.max(0,convoy.hp-d.damage);next[3]={...convoy,hp,status:hp?'active':'defeated',behavior:hp?convoy.behavior:'down',cooldown:0,alertTicks:0};}
   else hurt+=d.damage;
  }
  next[i]={...s,position:p,behavior,lastSeen,alertTicks,waypoint,cooldown};
 }
 const encounters=freeze(next);assertEncounters(before,encounters,world);
 return {encounters,hurt,notice:notice==='none'&&hurt?'encounter-attack':notice};
}
export function assertEncounters(before,after,world=FREE_CITY_WORLD){
 invariant(Array.isArray(before)&&Array.isArray(after)&&before.length===ENCOUNTERS.length&&after.length===ENCOUNTERS.length,'INV-LIFE-252','Bounded encounter catalogue');
 const clear=spatial(world).clear;
 for(let i=0;i<after.length;i++){
  const s=after[i],old=before[i],d=ENCOUNTERS[i];
  invariant(s&&old&&s.id===d.id&&old.id===d.id&&Number.isSafeInteger(s.hp)&&s.hp>=0&&s.hp<=d.hp&&s.hp<=old.hp,'INV-STATE-252','Encounter identity and hull');
  invariant(pair(s.position)&&pair(s.lastSeen)&&inside(s.position,d)&&inside(s.lastSeen,d)&&clear(s.position,s.position,d.radius),'INV-SPACE-252','Encounter pose '+d.id);
  invariant(same(s.position,FREE_CITY_MATH.point(s.position))&&same(s.lastSeen,FREE_CITY_MATH.point(s.lastSeen)),'INV-MATH-252','Canonical encounter grid');
  invariant(['dormant','active','defeated','arrived','retired'].includes(s.status)&&['idle','down','guard','patrol','investigate','pursue','retreat','return','escort'].includes(s.behavior)&&Number.isSafeInteger(s.cooldown)&&s.cooldown>=0&&s.cooldown<=75&&Number.isSafeInteger(s.alertTicks)&&s.alertTicks>=0&&s.alertTicks<=180&&Number.isSafeInteger(s.waypoint)&&s.waypoint>=0&&s.waypoint<d.route.length,'INV-TIME-252','Encounter bounded timers');
  invariant((s.hp===0)===(s.status==='defeated')&&(s.status!=='defeated'||s.behavior==='down'&&s.cooldown===0&&s.alertTicks===0)&&(!['dormant','retired'].includes(s.status)||s.behavior==='idle'&&s.cooldown===0&&s.alertTicks===0)&&(s.status!=='arrived'||d.kind==='hauler'&&s.waypoint===d.route.length-1&&same(s.position,d.route.at(-1))),'INV-LIFE-252','Encounter terminal state');
  invariant(lifecycleEdges[old.status]?.includes(s.status)&&(old.status!=='dormant'||s.hp===old.hp)&&(s.status!=='arrived'||old.status==='arrived'||old.status==='active'&&old.waypoint===d.route.length-1),'INV-LIFE-252','Encounter lifecycle edge');
  // Each of two axes rounds by at most half a grid unit. Their combined L1
  // budget is one unit, conservatively bounding the Euclidean rounding shift.
  invariant(distance(old.position,s.position)<=d.speed/60+GRID_UNIT&&(old.status!=='dormant'||s.status==='active'||same(old.position,s.position)),'INV-TIME-252','Bounded encounter displacement');
  invariant(!['defeated','arrived','retired'].includes(old.status)||JSON.stringify(old)===JSON.stringify(s),'INV-LIFE-252','Terminal actors remain inert');
 }
}
// Whole-route admission is separate from per-tick invariants. It proves every
// authored lane's conservative footprint, including doors and static fixtures.
export function validateEncounterRoutes(world=FREE_CITY_WORLD){
 const clear=spatial(world).clear;
 for(const d of ENCOUNTERS){
  invariant(clear(d.home,d.home,d.radius),'INV-SPACE-253','Encounter home '+d.id);
  for(let i=1;i<d.route.length;i++)invariant(inside(d.route[i-1],d)&&inside(d.route[i],d)&&clear(d.route[i-1],d.route[i],d.radius),'INV-SPACE-253','Encounter route '+d.id);
 }
}
