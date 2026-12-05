// SPDX-License-Identifier: Apache-2.0
// Finite Seclusion world adapter. The pinned sweep remains collision authority.
import {FREE_CITY_WORLD} from '../free-city/world.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {DOOR_BOX,GUARD,PAD,SURVEY} from '../city/scene.js';
import {sweepClear} from '../playability/actors.js';
import {generateCity} from './generator.js';
import {createWorldQueries} from './world-admission.js';

const cache=new Map(),admittedWorlds=new WeakSet();
const box=(id,center,size,color,material)=>Object.freeze({id,center:Object.freeze([...center]),size:Object.freeze([...size]),color:Object.freeze([...color]),material,
 min:Object.freeze(center.map((n,i)=>n-size[i]/2)),max:Object.freeze(center.map((n,i)=>n+size[i]/2)),solid:true});
export function genesisWorld(spec){
 const generated=generateCity(spec),key=generated.contentId;
 if(cache.has(key))return cache.get(key);
 const coreBoxes=FREE_CITY_WORLD.boxes.flatMap((b,i)=>{
  if(b.center[0]===0&&b.center[1]===2&&b.center[2]===59.7&&b.size[0]===96)
   return [-1,1].map(sign=>box('core-gate-'+sign,[sign*28.5,2,59.7],[39,4,.5],b.color,b.material));
  return [Object.freeze({...b,id:'core-'+i,solid:true,min:Object.freeze([...b.min]),max:Object.freeze([...b.max]),center:Object.freeze([...b.center]),size:Object.freeze([...b.size]),color:Object.freeze([...b.color])})];
 });
 const queries=createWorldQueries(generated,coreBoxes);
 if(!queries.clearGround([0,56],[0,80],2))throw Error('Generated city has no physically clear road connection to Garage 09.');
 const world={...FREE_CITY_WORLD,generated,coreBoxes:Object.freeze(coreBoxes),boxes:Object.freeze([...coreBoxes,...generated.boxes.filter(b=>b.solid!==false)]),
  bounds:generated.bounds,queries,query:queries.query};
 admittedWorlds.add(world);world.spatial=createGenesisSpatial(world,()=>null);
 Object.freeze(world);if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(key,world);return world;
}
const obstacle=(id,p,r,bottom=0,top=1.8)=>({id,min:[p[0]-r,bottom,p[1]-r],max:[p[0]+r,top,p[1]+r]});
export function createGenesisSpatial(world,state){
 const q=world.queries,staticPoses=new Map(),admitted=admittedWorlds.has(world);let hits=0;
 const frozenPoint=p=>Array.isArray(p)&&Object.getPrototypeOf(p)===Array.prototype&&p.length===2&&Object.isFrozen(p)&&
  [0,1].every(k=>Number.isFinite(Object.getOwnPropertyDescriptor(p,String(k))?.value));
 function clear(a,b,r,parked=null,doorOpen=true,guardAlive=false,craftParked=false,elevation=null){
  const s=state(),height=r===2?.735:.9,e=elevation??(r===.3||r===0?s?.genesis?.elevation??0:0);
  // Only owned immutable geometry and frozen data points qualify. A cache key
  // contains every scalar of this static zero-displacement predicate; dynamic
  // blockers and malformed/foreign inputs always use the reference path.
  const memo=admitted&&parked===null&&doorOpen===true&&guardAlive===false&&craftParked===false&&
   frozenPoint(a)&&frozenPoint(b)&&a[0]===b[0]&&a[1]===b[1]&&Number.isFinite(r)&&r>=0&&r<=2&&(e===0||e===-4.8);
  const key=memo?a[0]+','+a[1]+','+r+','+e:null;
  if(key!==null&&staticPoses.has(key)){hits++;return staticPoses.get(key);}
  const open=q.clearGround(a,b,r,e);
  if(key!==null){if(staticPoses.size>=256)staticPoses.delete(staticPoses.keys().next().value);staticPoses.set(key,open);return open;}
  if(!open)return false;
  const dynamic=[];
  if(!doorOpen)dynamic.push({id:'door',min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]});
  if(guardAlive)dynamic.push(obstacle('guard',GUARD,.4));
  if(parked)dynamic.push(obstacle('parked-road',parked,2,0,1.47));
  const air=s?.aircraft;
  if(craftParked)dynamic.push(obstacle('parked-air',air?.position??PAD,1.45,(air?.altitude??1.2)-.55,(air?.altitude??1.2)+.55));
  return sweepClear([a[0],e+height,a[1]],[b[0],e+height,b[1]],[Math.max(1e-9,r),height,Math.max(1e-9,r)],dynamic);
 }
 const reach=(a,b,r,door=true)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=r&&clear(a,b,.3,null,door);
 const footMove=(p,d,car,door,guard)=>{
  const end=math.point([p[0]+d[0],p[1]+d[1]]);
  return [end,[end[0],p[1]],[p[0],end[1]]].find(to=>clear(p,to,.3,car,door,guard,true))??p;
 };
 const exitPose=(vehicle,door,guard)=>{
  for(const [x,z] of [[2.6,0],[-2.6,0],[0,2.6],[0,-2.6]]){
   const p=math.point([vehicle.position[0]+x,vehicle.position[1]+z]);
   if(clear(vehicle.position,p,.3,null,door,guard,true,0)&&clear(p,p,.3,vehicle.position,door,guard,true,0))return p;
  }return null;
 };
 return Object.freeze({clear,reach,footMove,exitPose,staticPoseStatistics:()=>Object.freeze({entries:staticPoses.size,hits})});
}
export const genesisPads=world=>[{id:'garage09-pad',position:PAD,elevation:1.2,layer:'surface'},...world.generated.sites.filter(s=>s.kind==='landing-pad')];
export function genesisAirLayout(world,s,pad=null){
 const current=pad??genesisPads(world).find(p=>Math.hypot(p.position[0]-s.aircraft.position[0],p.position[1]-s.aircraft.position[1])<=1)??{position:s.aircraft.position};
 return {pad:current.position,yaw:0,ceiling:64,survey:SURVEY,clearAir:(a,b,car)=>world.queries.clearAir(a,b)&&sweepClear(a,b,[1.45,.55,1.45],[obstacle('road',car,2,0,1.47)])};
}
export function genesisDistrict(world,p){
 if(p[0]>-48&&p[0]<48&&p[1]>-36&&p[1]<60)return 'district-09';
 return world.generated.districts.find(d=>p[0]>=d.bounds[0]&&p[0]<d.bounds[2]&&p[1]>=d.bounds[1]&&p[1]<d.bounds[3])?.id??'city-boundary';
}
