// SPDX-License-Identifier: Apache-2.0
// These numbers describe fictional game balance in ticks and score units.
export const FORMAT='seclusion.loadout.v1';
const frames={
 service:['AR-09 · Service Carbine',1,0,12,18,14,0],
 pulse:['HX-12 · Pulse Array',1,4,7,14,19,55],
 heavy:['VX-7 · Heavy Disruptor',3,7,24,32,40,95],
 signal:['SR-4 · Signal Rifle',2,1,19,24,25,75]
};
export const FRAMES=Object.freeze(Object.keys(frames));
export const label=id=>frames[id][0];
export const SLOTS=Object.freeze(['optic','housing','power','handling']);
const modules={
 open:['optic',0],lens:['optic',12],stock:['housing',0],oxide:['housing',6],ivory:['housing',9],
 standard:['power',0],boost:['power',20],balanced:['handling',0],damped:['handling',12],light:['handling',10]
};
const fail=message=>{throw new TypeError(message);};
export function fields(o,names){
 return Boolean(o&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===names.length&&names.every(k=>Object.hasOwn(Object.getOwnPropertyDescriptor(o,k)??{},'value')));
}
export function available(frame,slot){
 return Object.keys(modules).filter(id=>modules[id][0]===slot&&!(id==='light'&&frame==='heavy')&&!(id==='boost'&&frame==='signal'));
}
export function loadout(raw){
 if(!fields(raw,['format','frame','mods'])||raw.format!==FORMAT||!FRAMES.includes(raw.frame))fail('Unknown equipment record');
 const a=raw.mods;
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length!==4||Reflect.ownKeys(a).length!==5)fail('Four distinct modification slots required');
 const slots={};
 for(let i=0;i<4;i++){
  const id=Object.getOwnPropertyDescriptor(a,i)?.value;
  if(typeof id!=='string'||!Object.hasOwn(modules,id))fail('Unknown modification');
  const slot=modules[id][0];
  if(slots[slot]||!available(raw.frame,slot).includes(id))fail('Conflicting or incompatible modification');
  slots[slot]=id;
 }
 return Object.freeze({format:FORMAT,frame:raw.frame,mods:Object.freeze(SLOTS.map(k=>slots[k]))});
}
export const standard=loadout({format:FORMAT,frame:'service',mods:['open','stock','standard','balanced']});
export const identity=l=>l.frame+'/'+l.mods.join('/');
export function readLoadout(text){
 if(typeof text!=='string'||text.length>2048||new TextEncoder().encode(text).length>2048)fail('Loadout exceeds 2048 bytes');
 const record=loadout(JSON.parse(text));
 // The admitted schema has exactly three keys and only identifier-string leaves.
 // Preserve duplicate-key evidence that JSON.parse would otherwise overwrite.
 const names=Array.from(text.matchAll(/("(?:\\.|[^"\\])*")\s*:/g),m=>JSON.parse(m[1]));
 if(names.length!==3||new Set(names).size!==3)fail('Duplicate loadout field');
 return record;
}
export function stats(l){
 const [,damage,spread,handling,reload,heat,base]=frames[l.frame], [optic,,power,grip]=l.mods;
 return {damage:damage+Number(power==='boost'),spread:Math.max(0,spread-Number(optic==='lens')*2-Number(grip==='damped')),
  handling:handling+(grip==='damped'?2:grip==='light'?-2:0),reload,heat:heat+(power==='boost'?9:0),cost:base+l.mods.reduce((n,id)=>n+modules[id][1],0)};
}
export function appearance(l){return {kind:l.frame,optic:l.mods[0],housing:l.mods[1],power:l.mods[2]};}
export const initialGear=()=>Object.freeze({owned:Object.freeze([standard]),equipped:standard,reloadLeft:0,reloadDuration:0,heat:0});
export function trade(s,op,raw,atService){
 const l=loadout(raw),id=identity(l),owned=s.gear.owned.some(item=>identity(item)===id);
 if(!['purchase','equip'].includes(op))fail('Unknown equipment transaction');
 const reject=reason=>({ok:false,reason});
 if(s.phase!=='running'||s.mode!=='ground'||!atService)return reject('Visit Garage 09 or the pad market on foot.');
 if(s.gear.reloadLeft)return reject('Finish the current reload first.');
 if(op==='purchase'){
  const fee=stats(l).cost;
  if(owned)return reject('Already owned.');
  if(s.gear.owned.length>=32)return reject('Equipment locker is full.');
  if(s.credits<fee)return reject('Insufficient credits.');
  return {ok:true,fee,loadout:l,gear:Object.freeze({...s.gear,owned:Object.freeze([...s.gear.owned,l])})};
 }
 if(!owned)return reject('Purchase this configuration first.');
 if(identity(s.gear.equipped)===id)return reject('Already equipped.');
 return {ok:true,fee:0,loadout:l,gear:Object.freeze({...s.gear,equipped:l})};
}
// Reserve and magazine belong to the courier. Equipping never refills either.
export function weaponTick(previous,gear,{fire=false,reload=false}={},spec=stats(gear.equipped)){
 let weapon={...previous,cooldown:Math.max(0,previous.cooldown-1)};
 let heat=Math.max(0,gear.heat-1),left=Math.max(0,gear.reloadLeft-1),duration=gear.reloadDuration,notice='none';
 if(gear.reloadLeft){
  if(!left){const moved=Math.min(6-weapon.mag,weapon.reserve);weapon.mag+=moved;weapon.reserve-=moved;notice='reloaded';}
 }else if(reload&&weapon.mag<6&&weapon.reserve){left=duration=spec.reload;notice='reload-start';}
 else if(fire&&!weapon.cooldown){
  if(!weapon.mag)notice='empty';
  else if(heat+spec.heat>100)notice='cooling';
  else{weapon.mag--;weapon.shots++;weapon.cooldown=spec.handling;heat+=spec.heat;notice='shot';}
 }
 return {weapon,gear:Object.freeze({...gear,heat,reloadLeft:left,reloadDuration:duration}),notice};
}
export function aimAngles(yaw,pitch,seed,shot,spread){
 const bits=(Math.imul(seed^Math.imul(shot,2654435761),1664525)+1013904223)>>>0;
 return [yaw+((bits&255)/127.5-1)*spread*.003,pitch+(((bits>>>8)&255)/127.5-1)*spread*.003];
}
