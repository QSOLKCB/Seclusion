// SPDX-License-Identifier: Apache-2.0
import {world,DOOR_BOX,PAD} from './scene.js';
import {hitDistance} from './combat.js';
import {invariant} from './invariants.js';
// Original fictional hovering security units. Non-solid to ground vehicles and
// couriers; the bounded patrol lanes do not cross the main campaign route.
const definitions=[
 ['garage-watch',[-4.65,22.1],[-4.65,25],2,3.35,4],
 ['street-watch',[-4.65,1],[-4.65,5],2,3.35,4],
 ['west-works',[-18,44],[-34,44],3,6,6],
 ['east-works',[18,44],[34,44],3,6,6],
 ['exchange-watch',[4.8,43],[4.8,47],2,3.35,4]
];
export const PATROLS=Object.freeze(definitions.map(([id,a,b,hp,range,damage])=>Object.freeze({id,a:Object.freeze(a),b:Object.freeze(b),hp,range,damage})));
export const initialPatrols=()=>Object.freeze(PATROLS.map(d=>Object.freeze({id:d.id,hp:d.hp,cooldown:0})));
export function patrolCenter(index,tick){
 const d=PATROLS[index],phase=(tick+index*37)%480,k=phase<=240?phase/240:(480-phase)/240;
 return [d.a[0]+(d.b[0]-d.a[0])*k,1.59,d.a[1]+(d.b[1]-d.a[1])*k];
}
const bounds=p=>[[p[0]-.43,p[1]-.35,p[2]-.36],[p[0]+.43,p[1]+.35,p[2]+.36]];
function blocked(o,d,limit,doorOpen,car,geometry){
 if(geometry.boxes.some(b=>hitDistance(o,d,b.min,b.max,limit)!==Infinity))return true;
 if(!doorOpen&&hitDistance(o,d,[DOOR_BOX[0],0,DOOR_BOX[1]],[DOOR_BOX[2],2.5,DOOR_BOX[3]],limit)!==Infinity)return true;
 return hitDistance(o,d,[car[0]-2,0,car[1]-2],[car[0]+2,1.47,car[1]+2],limit)!==Infinity||
 hitDistance(o,d,[PAD[0]-1.45,.65,PAD[1]-1.45],[PAD[0]+1.45,1.75,PAD[1]+1.45],limit)!==Infinity;
}
export function patrolTarget(list,tick,p,yaw,pitch,door,car,limit=18,geometry=world){
 const o=[p[0],1.59,p[1]],d=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
 let nearest=limit,index=-1;
 for(let i=0;i<list.length;i++){
  if(!list[i].hp)continue;
  const [min,max]=bounds(patrolCenter(i,tick)),hit=hitDistance(o,d,min,max,nearest);
  if(hit<nearest&&!blocked(o,d,hit,door,car,geometry)){nearest=hit;index=i;}
 }
 return {index,distance:index<0?Infinity:nearest};
}
export function patrolHit(list,tick,p,yaw,pitch,door,car,limit=18,geometry=world){return patrolTarget(list,tick,p,yaw,pitch,door,car,limit,geometry).index;}
// The committed tick is the only animation clock. Deactivated units are inert.
export function advancePatrols(before,{tick,mode,position,yaw,pitch,door,car,damage=0,guardDistance=Infinity,complete=false,geometry=world,positions=null}){
 const hit=damage&&mode==='ground'?patrolHit(before,tick,position,yaw,pitch,door,car,Math.min(18,guardDistance),geometry):-1;
 let hurt=0,notice='none';
 const next=before.map((s,i)=>{
  if(!s.hp)return s;
  const hp=i===hit?Math.max(0,s.hp-damage):s.hp;
  if(i===hit)notice=hp?'patrol-hit':'patrol-down';
  if(!hp)return Object.freeze({...s,hp,cooldown:0});
  let cooldown=Math.max(0,s.cooldown-1);
  if(mode==='ground'&&!complete&&!cooldown){
   const o=positions?.[i]??patrolCenter(i,tick),dx=position[0]-o[0],dz=position[1]-o[2],n=Math.hypot(dx,dz),spec=PATROLS[i];
   if(n>0&&(!positions||n>=.8)&&n<=spec.range&&!blocked(o,[dx/n,0,dz/n],n,door,car,geometry)){
    hurt+=spec.damage;cooldown=75;
   }
  }
  return hp===s.hp&&cooldown===s.cooldown?s:Object.freeze({...s,hp,cooldown});
 });
 return {patrols:Object.freeze(next),hit,hurt,notice:notice==='none'&&hurt?'patrol-attack':notice};
}
export function assertPatrols(before,after){
 invariant(after.length===PATROLS.length&&after.every((s,i)=>s.id===PATROLS[i].id&&s.id===before[i].id&&Number.isInteger(s.hp)&&s.hp>=0&&s.hp<=before[i].hp&&Number.isInteger(s.cooldown)&&s.cooldown>=0&&s.cooldown<=75&&(!s.hp?s.cooldown===0:true)),'INV-STATE-205','Patrol identity, integrity and lifecycle');
}
// Verify the entire swept lane conservatively against static boxes at admission.
export function validatePatrolLanes(geometry=world){
 for(const p of PATROLS){
  const [x,z]=p.a,[u,v]=p.b;
  const min=[Math.min(x,u)-.43,1.24,Math.min(z,v)-.36],max=[Math.max(x,u)+.43,1.94,Math.max(z,v)+.36];
  invariant(min[0]>-48&&max[0]<48&&min[2]>-36&&max[2]<60&&!geometry.boxes.some(b=>min.every((n,i)=>n<=b.max[i]&&max[i]>=b.min[i])),'INV-SPACE-205','Patrol lane '+p.id);
 }
}
