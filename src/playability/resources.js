// SPDX-License-Identifier: Apache-2.0
import {invariant} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {patrolCenter} from '../city/patrols.js';
import {stats} from '../armoury/equipment.js';
export const RESOURCE_RULES='seclusion.field-supplies.v1';
export const PICKUPS=Object.freeze([
 {id:'garage-ammo',kind:'ammo',position:[2.8,21.7],amount:18,label:'Ammunition · 18 rounds'},
 {id:'garage-medical',kind:'medical',position:[-2.8,21.7],amount:35,label:'Medical supplies'},
 {id:'garage-mounted',kind:'ammo',owner:'road',position:[4.5,17],amount:24,label:'Road pulse cells · 24 rounds'},
 {id:'pad-mounted',kind:'ammo',owner:'air',position:[2.6,-23.4],amount:24,label:'Air pulse cells · 24 rounds'},
 {id:'garage-repair',kind:'repair',position:[4.5,20.5],amount:35,label:'Vehicle repair kit'},
 {id:'exchange-ammo',kind:'ammo',position:[-2,46],amount:18,label:'Ammunition · 18 rounds'},
 {id:'works-medical',kind:'medical',position:[-20,44],amount:35,label:'Medical supplies'},
 {id:'east-ammo',kind:'ammo',position:[20,44],amount:18,label:'Ammunition · 18 rounds'}
].map(p=>Object.freeze({...p,position:Object.freeze(p.position)})));
export const RESUPPLY=Object.freeze({id:'garage-emergency',position:Object.freeze([0,25.5]),label:'Emergency resupply · E when empty'});
const mounted=()=>Object.freeze({mag:12,reserve:48,shots:0,cooldown:0,reloadLeft:0,heat:0,yaw:0,pitch:0,granted:60});
export function initialPlayability(tick=0){return Object.freeze({rules:RESOURCE_RULES,initialRounds:54,ammoGranted:0,medicalGranted:0,repairGranted:0,collected:Object.freeze([]),emergencyClaims:0,patrolPositions:Object.freeze(Array.from({length:5},(_,i)=>Object.freeze(patrolCenter(i,tick)))),mounted:Object.freeze({road:mounted(),air:mounted()})});}
export function weaponStatus(s){
 if(s.mode!=='ground'&&!(s.mode==='air'?s.aircraft:s.vehicle).hull)return 'Weapon unavailable';
 const own=s.playability?.mounted[s.mode==='air'?'air':'road'];
 const w=s.mode==='ground'?s.weapon:own??(s.sorties?s.weapon:null),g=s.mode==='ground'||!own?s.gear:w;
 if(!w)return 'Weapon unavailable';
 if(g?.reloadLeft)return 'Reloading';
 if(w.cooldown)return 'Cooling';
 const heatPerShot=s.mode!=='ground'&&own?12:s.gear?stats(s.gear.equipped).heat:14;
 // Both weapon kernels cool once before admitting the next fire command.
 if(Math.max(0,(g?.heat??0)-1)+heatPerShot>100)return 'Overheated';
 if(!w.mag)return w.reserve?'Empty magazine · R to reload':'No reserve ammunition · find supplies';
 return 'Ready';
}
export function collectSupply(s,canReach){
 if(s.mode!=='ground')return null;
 const p=s.playability;
 for(const item of PICKUPS){
  if(p.collected.includes(item.id)||!canReach(s.position,item.position,1.6))continue;
  let patch={},ledger={};
  if(item.kind==='ammo'&&item.owner){
   const asset=item.owner==='road'?s.vehicle:s.aircraft,w=p.mounted[item.owner];
   if(!canReach(s.position,asset.position,8))return {...s,notice:'supply-bring-machine'};
   if(w.reserve>96-item.amount)return {...s,notice:'supply-full'};
   ledger.mounted=Object.freeze({...p.mounted,[item.owner]:Object.freeze({...w,reserve:w.reserve+item.amount,granted:w.granted+item.amount})});
  }else if(item.kind==='ammo'){
   if(s.weapon.reserve>96-item.amount)return {...s,notice:'supply-full'};
   patch.weapon={...s.weapon,reserve:s.weapon.reserve+item.amount};ledger.ammoGranted=p.ammoGranted+item.amount;
  }else if(item.kind==='medical'){
   if(s.health===100)return {...s,notice:'medical-full'};
   const amount=Math.min(item.amount,100-s.health);patch.health=s.health+amount;ledger.medicalGranted=p.medicalGranted+amount;
  }else{
   if(Math.hypot(s.position[0]-s.vehicle.position[0],s.position[1]-s.vehicle.position[1])>6)return {...s,notice:'repair-bring-car'};
   if(s.vehicle.hull===100)return {...s,notice:'repair-full'};
   const amount=Math.min(item.amount,100-s.vehicle.hull);patch.vehicle={...s.vehicle,hull:s.vehicle.hull+amount};ledger.repairGranted=p.repairGranted+amount;
  }
  return {...s,...patch,playability:Object.freeze({...p,...ledger,collected:Object.freeze([...p.collected,item.id])}),notice:'pickup-'+item.kind};
 }
 if(canReach(s.position,RESUPPLY.position,1.5)){
  const empty=s.weapon.mag+s.weapon.reserve===0;
  const nearby=kind=>{const asset=kind==='road'?s.vehicle:s.aircraft;return asset.speed===0&&(kind==='road'?asset.driver:asset.pilot)===null&&canReach(s.position,asset.position,8);};
  const mountedEmpty=Object.entries(p.mounted).some(([kind,w])=>w.mag+w.reserve===0&&nearby(kind));
  if(!empty&&!mountedEmpty)return {...s,notice:'emergency-not-needed'};
  const mounts=Object.fromEntries(Object.entries(p.mounted).map(([kind,w])=>[kind,w.mag+w.reserve||!nearby(kind)? w:Object.freeze({...w,reserve:12,granted:w.granted+12})]));
  return {...s,weapon:empty?{...s.weapon,reserve:6}:s.weapon,playability:Object.freeze({...p,ammoGranted:p.ammoGranted+(empty?6:0),emergencyClaims:p.emergencyClaims+1,mounted:Object.freeze(mounts)}),notice:'emergency-supplied'};
 }
 return null;
}
export function mountedTick(before,{fire,reload,turn=0,look=0}){
 let w={...before,cooldown:Math.max(0,before.cooldown-1),heat:Math.max(0,before.heat-1),reloadLeft:Math.max(0,before.reloadLeft-1),yaw:math.wrap(before.yaw+turn*.004),pitch:math.angle(Math.max(-1.35,Math.min(1.35,before.pitch+look*.004)))},notice='none';
 if(before.reloadLeft){if(!w.reloadLeft){const n=Math.min(12-w.mag,w.reserve);w.mag+=n;w.reserve-=n;notice='reloaded';}else if(fire)notice='reloading';}
 else if(reload){if(w.mag===12)notice='magazine-full';else if(!w.reserve)notice='no-reserve';else{w.reloadLeft=36;notice='reload-start';}}
 else if(fire){if(w.cooldown)notice='cooling';else if(!w.mag)notice=w.reserve?'empty':'no-reserve';else if(w.heat+12>100)notice='cooling';else{w.mag--;w.shots++;w.cooldown=10;w.heat+=12;notice='shot';}}
 return {weapon:Object.freeze(w),notice};
}
export function assertPlayability(before,s){
 const p=s.playability;
 invariant(p.rules===RESOURCE_RULES&&new Set(p.collected).size===p.collected.length&&p.collected.every(id=>PICKUPS.some(q=>q.id===id))&&before.playability.collected.every(id=>p.collected.includes(id)),'INV-SUPPLY-001','Unique monotonic pickup custody');
 invariant(s.weapon.mag+s.weapon.reserve+s.weapon.shots===p.initialRounds+s.economy.ammoBought+p.ammoGranted,'INV-SUPPLY-002','Explicit issued and collected rounds');
 for(const w of Object.values(p.mounted))invariant([w.mag,w.reserve,w.shots,w.granted,w.cooldown,w.reloadLeft,w.heat].every(Number.isSafeInteger)&&w.mag>=0&&w.mag<=12&&w.reserve>=0&&w.reserve<=96&&w.mag+w.reserve+w.shots===w.granted&&w.cooldown>=0&&w.reloadLeft>=0&&w.heat>=0&&w.heat<=100&&Number.isFinite(w.yaw)&&Number.isFinite(w.pitch),'INV-MOUNTED-001','Owned mounted ammunition and bounded timers');
}
