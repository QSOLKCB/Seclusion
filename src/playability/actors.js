// SPDX-License-Identifier: Apache-2.0
// SEC-FIX-001: bounded original actor policy using the pinned engine's AABB sweep.
import {sweepAABB} from '../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js';
import {invariant} from '../city/invariants.js';
import {hitDistance} from '../city/combat.js';
import {hostileBodies} from '../hostile/geometry.js';
import {patrolCenter,PATROLS} from '../city/patrols.js';
import {ENCOUNTERS} from '../free-city/encounters.js';
import {SORTIE_TARGETS} from '../machines/sorties.js';
import {DOOR_BOX,GUARD,PAD} from '../city/scene.js';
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
 return s.hostile?[...out,...hostileBodies(s)]:out;
}
export const playerBody=s=>body('courier',s.mode==='ground'?[s.position[0],(s.genesis?.elevation??0)+.9,s.position[1]]:s.mode==='street'?[s.position[0],.735,s.position[1]]:[s.position[0],s.aircraft.altitude,s.position[1]],s.mode==='ground'?[.3,.9,.3]:s.mode==='street'?[2,.735,2]:[1.45,.55,1.45],'player',0);
export const overlaps=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-7&&a.max[i]>b.min[i]+1e-7);
export function sweepClear(from,to,half,bodies,ignore=''){
 const a=body('',from,half),b=body('',to,half),delta=to.map((n,i)=>n-from[i]);
 return !bodies.some(q=>q.id!==ignore&&(overlaps(a,q)||overlaps(b,q)||sweepAABB(from,delta,half,q)!==null));
}
export function groundClear(s,from,to,r,bodies=actorBodies(s)){
 const h=r===2?.735:.9,e=r===2?0:s.genesis?.elevation??0;
 return sweepClear([from[0],e+h,from[1]],[to[0],e+h,to[1]],[r,h,r],bodies);
}
export function staticBodies(world,s,region=null){
 const boxes=world.query&&region?world.query(region[0],region[1]).filter(b=>b.solid!==false):world.coreBoxes??world.boxes;
 const out=boxes.map((b,i)=>({id:'static-'+i,min:b.min,max:b.max}));
 return [...out,...ownedObstacles(s)];
}
function ownedObstacles(s){
 const out=[];
 if(!s.annex.doorOpen)out.push({id:'door',min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]});
 const car=s.vehicle.position,a=s.aircraft;
 out.push({id:'parked-road',min:[car[0]-2,0,car[1]-2],max:[car[0]+2,1.47,car[1]+2]});
 out.push({id:'parked-air',min:[a.position[0]-1.45,a.altitude-.55,a.position[1]-1.45],max:[a.position[0]+1.45,a.altitude+.55,a.position[1]+1.45]});
 return out;
}
export function advanceSolidPatrols(s,world){
 const indexed=Boolean(s.genesis&&world.query),half=[.43,.35,.36];
 const positions=s.playability.patrolPositions.map(p=>p.slice()),obstacles=[...(indexed?ownedObstacles(s):staticBodies(world,s)),playerBody(s),...actorBodies(s)];
 for(let i=0;i<PATROLS.length;i++){
  if(!s.patrols[i].hp)continue;
  const p=positions[i],target=patrolCenter(i,s.tick),length=Math.hypot(target[0]-p[0],target[2]-p[2]);
  if(!length)continue;
  const step=Math.min(length,.067),end=[math.scalar(p[0]+(target[0]-p[0])*step/length),1.59,math.scalar(p[2]+(target[2]-p[2])*step/length)];
  const candidates=[end,[end[0],p[1],p[2]],[p[0],p[1],end[2]]];
  const next=candidates.find(q=>{
   if(!indexed)return sweepClear(p,q,half,obstacles,PATROLS[i].id);
   // A box outside the complete swept AABB cannot overlap either endpoint or
   // intersect this translation. Inclusive query bounds retain contact cases.
   // Dynamic bodies and narrow-phase order retain the reference contract.
   const min=p.map((v,j)=>Math.min(v,q[j])-half[j]),max=p.map((v,j)=>Math.max(v,q[j])+half[j]);
   const fixed=world.query(min,max).filter(b=>b.solid!==false);
   return sweepClear(p,q,half,[...fixed,...obstacles],PATROLS[i].id);
  });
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
 const end=origin.map((v,i)=>v+ray[i]*range),region=[origin.map((v,i)=>Math.min(v,end[i])),origin.map((v,i)=>Math.max(v,end[i]))];
 for(const b of staticBodies(world,s,region)){
  if((s.mode==='street'&&b.id==='parked-road')||(s.mode==='air'&&b.id==='parked-air'))continue;
  nearest=Math.min(nearest,hitDistance(origin,ray,b.min,b.max,range));
 }
 for(const b of actorBodies(s)){
  const d=hitDistance(origin,ray,b.min,b.max,nearest);
  if(d<nearest){nearest=d;target=b;}
 }
 return target?.group==='neutral'?null:target;
}

export function solidConflict(s){
 const bodies=actorBodies(s),v=s.vehicle,a=s.aircraft;
 const occupants=[playerBody(s),body('owned-road',[v.position[0],.735,v.position[1]],[2,.735,2]),body('owned-air',[a.position[0],a.altitude,a.position[1]],[1.45,.55,1.45])];
 for(let i=0;i<bodies.length;i++)if(occupants.some(p=>overlaps(p,bodies[i]))||bodies.slice(i+1).some(b=>overlaps(b,bodies[i])))return bodies[i].id;
 return null;
}
export function assertSolidActors(s){
 const bodies=actorBodies(s),player=playerBody(s);
 invariant(s.playability.patrolPositions.length===PATROLS.length&&s.playability.patrolPositions.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)),'INV-SOLID-001','Bounded canonical actor poses');
 invariant(bodies.every(b=>!overlaps(player,b)),'INV-SOLID-002','Player and active opponents remain separate');
 invariant(solidConflict(s)===null,'INV-SOLID-003','Active opponents and owned machines remain separate');
}

// A finite original encounter policy, not a general navigation engine: when a
// segment meets one rectangular obstruction, qualify both corners of each edge.
// At most eight intersected obstacles and sixteen routes per obstacle are tried.
export function encounterNavigation(s,world,clear){
 const rects=(world.coreBoxes??world.boxes).filter(b=>b.max[1]>0&&b.min[1]<1.8).map(b=>[b.min[0],b.min[2],b.max[0],b.max[2]]);
 if(!s.annex.doorOpen)rects.push(DOOR_BOX);
 const car=s.vehicle.position;rects.push([car[0]-2,car[1]-2,car[0]+2,car[1]+2],[PAD[0]-1.45,PAD[1]-1.45,PAD[0]+1.45,PAD[1]+1.45]);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 return (from,target,d)=>{
  const open=(a,b)=>clear(a,b,d.radius,car,s.annex.doorOpen,false,true);
  if(open(from,target))return target;
  const inside=p=>p[0]>=d.bounds[0]&&p[0]<=d.bounds[2]&&p[1]>=d.bounds[1]&&p[1]<=d.bounds[3];
  let best=null,cost=Infinity,tried=0;
  for(const r of rects){
   if(!sweepAABB([from[0],.9,from[1]],[target[0]-from[0],0,target[1]-from[1]],[d.radius,.9,d.radius],{min:[r[0],0,r[1]],max:[r[2],1.8,r[3]]}))continue;
   if(++tried>8)break;
   const margin=d.radius+.000002,corners=[[r[0]-margin,r[1]-margin],[r[2]+margin,r[1]-margin],[r[2]+margin,r[3]+margin],[r[0]-margin,r[3]+margin]].map(math.point);
   for(const a of corners)for(const b of corners){
    if(!inside(a)||!inside(b)||!open(from,a)||!open(a,b)||!open(b,target))continue;
    const length=distance(from,a)+distance(a,b)+distance(b,target);
    if(length<cost){best=[a,b,target].find(p=>distance(from,p)>.000001)??target;cost=length;}
   }
  }
  return best??target;
 };
}
