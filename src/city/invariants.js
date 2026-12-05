// SPDX-License-Identifier: Apache-2.0
export class InvariantError extends Error{
 constructor(id,message){super(id+': '+message);this.name='InvariantError';this.id=id;}
}
export function invariant(condition,id,message){if(!condition)throw new InvariantError(id,message);}
export const unitQuaternion=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<=1e-6;
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function assertState(before,s,{maxTick=36000,continued=false,inventoryCapacity=s.economy.xp>=100?4:3,magazineCapacity=6}={}){
 const v=s.vehicle,a=s.aircraft,e=s.economy,w=s.weapon;
 invariant(s.tick===before.tick+1&&s.tick<=maxTick,'INV-TIME-001','Accepted tick');
 invariant(['ground','street','air'].includes(s.mode)&&v.driver===(s.mode==='street'?s.player:null)&&a.pilot===(s.mode==='air'?s.player:null),'INV-STATE-001','Exclusive ownership');
 invariant(pair(s.position)&&pair(v.position)&&pair(a.position)&&[s.yaw,s.pitch,v.yaw,a.yaw,a.altitude,v.speed,a.speed].every(Number.isFinite),'INV-MATH-002','Finite pose');
 invariant((s.mode!=='street'||same(s.position,v.position))&&(s.mode!=='air'||same(s.position,a.position))&&(s.mode==='street'||v.speed===0)&&(s.mode==='air'||a.speed===0),'INV-STATE-002','Vehicle pose and parked speed');
 invariant([s.health,v.hull,a.hull].every(n=>count(n,100))&&count(s.annex.guardHP,3),'INV-STATE-003','Health bounds');
 invariant(count(e.earned,Number.MAX_SAFE_INTEGER)&&count(e.spent,e.earned)&&s.credits===e.earned-e.spent,'INV-STATE-004','Credit conservation');
 invariant(count(w.mag,magazineCapacity)&&count(w.reserve,s.playability?96:24)&&count(w.shots,Number.MAX_SAFE_INTEGER)&&w.mag+w.reserve+w.shots===(s.playability?s.playability.initialRounds+s.playability.ammoGranted:18)+e.ammoBought,'INV-STATE-005','Ammo conservation');
 invariant(s.inventory.length<=inventoryCapacity&&new Set(s.inventory).size===s.inventory.length,'INV-STATE-006','Inventory');
 invariant(Object.values(e.factions).every(n=>Number.isInteger(n)&&n>=-10&&n<=10)&&(!before.story.ending||s.story.ending===before.story.ending)&&(!s.story.connected||s.mode==='ground'),'INV-STATE-007','Faction and terminal');
 invariant(s.player===before.player&&v.id===before.vehicle.id&&a.id===before.aircraft.id,'INV-LIFE-001','Stable entity identity');
 invariant(['pending','resolved'].includes(s.finale)&&(s.finale!=='resolved'||Boolean(s.story.ending)&&(continued||s.phase==='complete'))&&before.phase==='running','INV-STATE-008','Campaign transition');
}
