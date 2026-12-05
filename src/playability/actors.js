// SPDX-License-Identifier: Apache-2.0
// SEC-FIX-001: bounded original actor policy using the pinned engine's AABB sweep.
import {sweepAABB} from '../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js';
import {invariant} from '../city/invariants.js';
import {hitDistance} from '../city/combat.js';
import {patrolCenter,PATROLS} from '../city/patrols.js';
import {ENCOUNTERS} from '../free-city/encounters.js';
import {SORTIE_TARGETS} from '../machines/sorties.js';
import {DOOR_BOX,GUARD} from '../city/scene.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';

export const patrolPose=(s,i)=>s.playability?.patrolPositions[i]??patrolCenter(i,s.tick);
const body=(id,position,half,group,index)=>({id,position,half,group,index,min:position.map((n,i)=>n-half[i]),max:position.map((n,i)=>n+half[i])});
export function actorBodies(s){
 const out=[];
 for(const [i,p] of (s.patrols??[]).entries())if(p.hp)out.push(body(p.id,patrolPose(s,i),[.43,.35,.36],'patrol',i));
 for(const [i,p] of (s.encounters??[]).entries())if(p.hp&&p.status==='active'){
  const hauler=ENCOUNTERS[i].kind==='hauler';
  out.push(body(p.id,[p.position[0],hauler?.7:1.59,p.position[1]],hauler?[1,.7,1]:[.43,.35,.36],hauler?'neutral':'encounter',i));
 }
 if(s.annex?.guardHP>0)out.push(body('annex-guard',[GUARD[0],.96,GUARD[1]+.12],[.45,.9,.35],'guard',0));
 for(const kind of ['road','air'])if(s.sorties?.[kind]?.hp)out.push(body('sortie-'+kind,SORTIE_TARGETS[kind].position,[.6,.6,.6],'sortie',kind));
 return out;
}
export const playerBody=s=>body('courier',s.mode==='ground'?[s.position[0],.9,s.position[1]]:s.mode==='street'?[s.position[0],.735,s.position[1]]:[s.position[0],s.aircraft.altitude,s.position[1]],s.mode==='ground'?[.3,.9,.3]:s.mode==='street'?[2,.735,2]:[1.45,.55,1.45],'player',0);
export const overlaps=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-7&&a.max[i]>b.min[i]+1e-7);
export function sweepClear(from,to,half,bodies,ignore=''){
 const a=body('',from,half),b=body('',to,half),delta=to.map((n,i)=>n-from[i]);
 return !bodies.some(q=>q.id!==ignore&&(overlaps(a,q)||overlaps(b,q)||sweepAABB(from,delta,half,q)!==null));
}
export function groundClear(s,from,to,r,bodies=actorBodies(s)){
 const h=r===2?.735:.9;
 return sweepClear([from[0],h,from[1]],[to[0],h,to[1]],[r,h,r],bodies);
}
export function staticBodies(world,s){
 const out=world.boxes.map((b,i)=>({id:'static-'+i,min:b.min,max:b.max}));
 if(!s.annex.doorOpen)out.push({id:'door',min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]});
 const car=s.vehicle.position,a=s.aircraft;
 out.push({id:'parked-road',min:[car[0]-2,0,car[1]-2],max:[car[0]+2,1.47,car[1]+2]});
 out.push({id:'parked-air',min:[a.position[0]-1.45,a.altitude-.55,a.position[1]-1.45],max:[a.position[0]+1.45,a.altitude+.55,a.position[1]+1.45]});
 return out;
}
export function advanceSolidPatrols(s,world){
 const positions=s.playability.patrolPositions.map(p=>p.slice()),obstacles=[...staticBodies(world,s),playerBody(s),...actorBodies(s)];
 for(let i=0;i<PATROLS.length;i++){
  if(!s.patrols[i].hp)continue;
  const p=positions[i],target=patrolCenter(i,s.tick),length=Math.hypot(target[0]-p[0],target[2]-p[2]);
  if(!length)continue;
  const step=Math.min(length,.067),end=[math.scalar(p[0]+(target[0]-p[0])*step/length),1.59,math.scalar(p[2]+(target[2]-p[2])*step/length)];
  const candidates=[end,[end[0],p[1],p[2]],[p[0],p[1],end[2]]];
  const next=candidates.find(q=>sweepClear(p,q,[.43,.35,.36],obstacles,PATROLS[i].id));
  if(next){positions[i]=next;const b=obstacles.find(b=>b.id===PATROLS[i].id);Object.assign(b,body(b.id,next,b.half,b.group,b.index));}
 }
 return positions.map(p=>Object.freeze(p));
}
export function solidEncounterClear(s,world){
 return (from,to,r,id,encounters=s.encounters)=>{
  const bodies=[...actorBodies({...s,encounters}),playerBody(s)];
  const hauler=id==='escort-hauler',height=hauler?.7:1.59,half=hauler?[1,.7,1]:[.43,.35,.36];
  return sweepClear([from[0],height,from[1]],[to[0],height,to[1]],half,bodies,id);
 };
}
export function selectHostile(s,world,origin,yaw,pitch,range=36){
 const cos=Math.cos(pitch),ray=[-Math.sin(yaw)*cos,Math.sin(pitch),-Math.cos(yaw)*cos];
 let nearest=range,target=null;
 for(const b of staticBodies(world,s)){
  if((s.mode==='street'&&b.id==='parked-road')||(s.mode==='air'&&b.id==='parked-air'))continue;
  nearest=Math.min(nearest,hitDistance(origin,ray,b.min,b.max,range));
 }
 for(const b of actorBodies(s)){
  const d=hitDistance(origin,ray,b.min,b.max,nearest);
  if(d<nearest){nearest=d;target=b;}
 }
 return target?.group==='neutral'?null:target;
}

export function assertSolidActors(s){
 const bodies=actorBodies(s),player=playerBody(s);
 invariant(s.playability.patrolPositions.length===PATROLS.length&&s.playability.patrolPositions.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)),'INV-SOLID-001','Bounded canonical actor poses');
 invariant(bodies.every(b=>!overlaps(player,b)),'INV-SOLID-002','Player and active opponents remain separate');
 invariant(bodies.every((b,i)=>bodies.slice(i+1).every(a=>!overlaps(a,b))),'INV-SOLID-003','Active opponents remain separate');
}
