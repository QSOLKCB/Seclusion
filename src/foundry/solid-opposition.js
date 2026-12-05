// SPDX-License-Identifier: Apache-2.0
import {sweepClear,overlaps} from '../playability/actors.js';
import {invariant} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {bounds,opponentBody,courierBody,OPPONENT_HALF} from './opponent-bodies.js';

function parkedBodies(s){
 return ['road','air'].map(kind=>{
  const v=s[kind],half=kind==='road'?[2,.735,2]:[1.45,.55,1.45];
  return bounds('machine-'+kind,[v.position[0],kind==='air'?v.altitude:half[1],v.position[1]],half);
 });
}
function clearActor(s,compiled,from,to,half){
 const r=Math.max(half[0],half[2]);
 const within=p=>p[0]>r&&p[2]>r&&p[0]<compiled.geometry.bounds[2]-r&&p[2]<compiled.geometry.bounds[3]-r;
 // Excluded district access and static geometry are both admission inputs.
 const access=from[1]>2?compiled.geometry.clearAir(from,to):compiled.geometry.clearGround([from[0],from[2]],[to[0],to[2]],r);
 return within(from)&&within(to)&&access&&sweepClear(from,to,half,[...compiled.world.boxes,...parkedBodies(s),courierBody(s)]);
}
export function admitOpponentSpawn(actor,s,compiled){
 if(!actor)return null;
 const half=OPPONENT_HALF[actor.kind],origin=actor.position;
 // A newly activated objective may coincide with the courier's previous route.
 // Admit the authored pose first, then a finite 4 m ring; never publish overlap.
 const offsets=[[0,0]];
 for(let radius=1;radius<=4;radius++)for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const scale=radius/Math.hypot(x,z);offsets.push([scale*x,scale*z]);
 }
 for(const [x,z] of offsets){
  const position=[origin[0]+x,origin[1],origin[2]+z].map(math.scalar);
  if(clearActor(s,compiled,position,position,half))return Object.freeze({...actor,position:Object.freeze(position)});
 }
 throw Error('Encounter spawn has no clear position within its four-metre recovery boundary.');
}
export function solidOpponentPosition(actor,target,s,compiled){
 const from=actor.position,half=OPPONENT_HALF[actor.kind],delta=target.map((v,i)=>v-from[i]),length=Math.hypot(...delta);
 if(!length)return from;
 const distance=Math.min(length,.05),next=from.map((v,i)=>math.scalar(v+delta[i]*distance/length));
 const candidates=[next,[next[0],from[1],from[2]],[from[0],from[1],next[2]]];
 const admitted=candidates.find(to=>clearActor(s,compiled,from,to,half));
 return admitted?Object.freeze(admitted):from;
}
export function solidChapterGeometry(compiled,s){
 const base=compiled.geometry,actor=s.actor;
 if(!actor?.hp)return base;
 const bodies=[opponentBody(actor)];
 return {...base,
  clearGround:(a,b,r,parked=[])=>base.clearGround(a,b,r,parked)&&sweepClear([a[0],r===2?.735:.9,a[1]],[b[0],r===2?.735:.9,b[1]],[r,r===2?.735:.9,r],bodies),
  clearAir:(a,b,parked=null)=>base.clearAir(a,b,parked)&&sweepClear(a,b,[1.45,.55,1.45],bodies)};
}
export function assertSolidChapter(s){
 if(!s.actor?.hp)return;
 invariant(!overlaps(opponentBody(s.actor),courierBody(s)),'INV-SOLID-CHAPTER-001','Active opponent and courier are physically separate');
}
