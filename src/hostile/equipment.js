// SPDX-License-Identifier: Apache-2.0
// HOSTILE CITY's fictional shared pulse-cell balance. Earlier gear is unchanged.
import {stats,loadout,identity} from '../armoury/equipment.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
export const HOSTILE_EQUIPMENT='seclusion.hostile-equipment.v1';
const profiles=Object.freeze({
 service:{label:'AR-09 · Pulse Carbine',capacity:12,damage:2,handling:12,reload:36,heat:12,spread:1,range:55},
 pulse:{label:'HX-12 · Compact Array',capacity:24,damage:1,handling:4,reload:48,heat:8,spread:6,range:32},
 heavy:{label:'VX-7 · Energy Projector',capacity:4,damage:7,handling:28,reload:72,heat:35,spread:3,range:40},
 signal:{label:'SR-4 · Signal Instrument',capacity:6,damage:4,handling:22,reload:54,heat:24,spread:0,range:110}
});
export function hostileWeaponStats(raw){
 const l=loadout(raw),base=profiles[l.frame],old=stats(l),[optic,,power,grip]=l.mods;
 return Object.freeze({...base,cost:old.cost,damage:base.damage+Number(power==='boost'),heat:base.heat+(power==='boost'?8:0),
  spread:Math.max(0,base.spread-Number(optic==='lens')*2-Number(grip==='damped')),
  handling:base.handling+(grip==='damped'?2:grip==='light'?-2:0)});
}
export function hostileWeaponTick(previous,gear,{fire=false,reload=false}={}){
 const spec=hostileWeaponStats(gear.equipped);let weapon={...previous,cooldown:Math.max(0,previous.cooldown-1)},heat=Math.max(0,gear.heat-1),left=Math.max(0,gear.reloadLeft-1),duration=gear.reloadDuration,notice='none';
 if(gear.reloadLeft){if(!left){const n=Math.min(spec.capacity-weapon.mag,weapon.reserve);weapon.mag+=n;weapon.reserve-=n;notice='reloaded';}else if(fire)notice='reloading';}
 else if(reload){if(weapon.mag===spec.capacity)notice='magazine-full';else if(!weapon.reserve)notice='no-reserve';else{left=duration=spec.reload;notice='reload-start';}}
 else if(fire){if(weapon.cooldown)notice='cooling';else if(!weapon.mag)notice=weapon.reserve?'empty':'no-reserve';else if(heat+spec.heat>100)notice='cooling';else{weapon.mag--;weapon.shots++;weapon.cooldown=spec.handling;heat+=spec.heat;notice='shot';}}
 return {weapon,gear:Object.freeze({...gear,heat,reloadLeft:left,reloadDuration:duration}),notice};
}
export function reconfigureHandheld(state,gear){
 const overflow=Math.max(0,state.weapon.mag-hostileWeaponStats(gear.equipped).capacity);
 if(state.weapon.reserve+overflow>96)return {ok:false,reason:'Use or store pulse cells before fitting the smaller magazine.'};
 return {ok:true,weapon:{...state.weapon,mag:state.weapon.mag-overflow,reserve:state.weapon.reserve+overflow},gear};
}
export const MOUNTED_PROFILES=Object.freeze([
 {id:'road-pulse',kind:'road',label:'Vector Pulse Turret',capacity:12,damage:3,handling:9,reload:42,heat:11,spread:1,range:80,cost:0},
 {id:'road-projector',kind:'road',label:'Works Arc Projector',capacity:6,damage:8,handling:25,reload:60,heat:30,spread:2,range:65,cost:90},
 {id:'air-pulse',kind:'air',label:'Sky Pulse Pair',capacity:12,damage:3,handling:8,reload:42,heat:10,spread:2,range:135,cost:0},
 {id:'air-lance',kind:'air',label:'Signal Lance',capacity:6,damage:8,handling:24,reload:60,heat:28,spread:0,range:180,cost:115}
].map(Object.freeze));
export const mountedProfile=(s,kind)=>MOUNTED_PROFILES.find(p=>p.id===s.hostile.rigs[kind]);
export function hostileMountedTick(before,input,spec){
 const {fire,reload,turn=0,look=0}=input;let w={...before,cooldown:Math.max(0,before.cooldown-1),heat:Math.max(0,before.heat-1),reloadLeft:Math.max(0,before.reloadLeft-1),yaw:math.wrap(before.yaw+turn*.004),pitch:math.angle(Math.max(-1.35,Math.min(1.35,before.pitch+look*.004)))},notice='none';
 if(before.reloadLeft){if(!w.reloadLeft){const n=Math.min(spec.capacity-w.mag,w.reserve);w.mag+=n;w.reserve-=n;notice='reloaded';}else if(fire)notice='reloading';}
 else if(reload){if(w.mag===spec.capacity)notice='magazine-full';else if(!w.reserve)notice='no-reserve';else{w.reloadLeft=spec.reload;notice='reload-start';}}
 else if(fire){if(w.cooldown)notice='cooling';else if(!w.mag)notice=w.reserve?'empty':'no-reserve';else if(w.heat+spec.heat>100)notice='cooling';else{w.mag--;w.shots++;w.cooldown=spec.handling;w.heat+=spec.heat;notice='shot';}}
 return {weapon:Object.freeze(w),notice};
}
