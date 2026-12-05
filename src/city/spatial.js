// SPDX-License-Identifier: Apache-2.0
// One collision contract, selected by immutable content identity. Historical
// callers use the original world; new editions supply their compiled world.
import {world as historicalWorld,CITY_BOUNDS,DOOR_BOX,GUARD,PAD} from './scene.js';
import {AIR_RADIUS} from './flight.js';
export const CAR_RADIUS=2, FOOT_RADIUS=.3;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function createSpatial(world,math=null){
if(world.spatial)return world.spatial;
const solids=world.boxes.filter(b=>b.max[1]>0&&b.min[1]<1.8).map(b=>[b.min[0],b.min[2],b.max[0],b.max[2]]);
const bounds=CITY_BOUNDS;
const rect=(p,r)=>[p[0]-r,p[1]-r,p[0]+r,p[1]+r];
// Swept point against expanded axis-aligned rectangles; inclusive contact.
// The orientation-independent 4 m square conservatively encloses the car.
function intersects(a,b,r,pad){
 let lo=0,hi=1;
 for(let i=0;i<2;i++){const min=r[i]-pad,max=r[i+2]+pad,d=b[i]-a[i];
  if(d===0){if(a[i]<min||a[i]>max)return false;continue;}
  const t0=(min-a[i])/d,t1=(max-a[i])/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)return false;
 }return true;
}
function clear(a,b,r,parked=null,doorOpen=true,guardAlive=false,craftParked=false){
 const inside=p=>p.every((v,i)=>Number.isFinite(v)&&v>bounds[i]+r&&v<bounds[i+2]-r)&&(p[1]>=28||Math.abs(p[0])<16-r);
 return inside(a)&&inside(b)&&!solids.some(s=>intersects(a,b,s,r))&&(doorOpen||!intersects(a,b,DOOR_BOX,r))&&(!guardAlive||!intersects(a,b,rect(GUARD,.4),r))&&(!parked||!intersects(a,b,rect(parked,CAR_RADIUS),r))&&(!craftParked||!intersects(a,b,rect(PAD,AIR_RADIUS),r));
}
function footMove(p,d,car,doorOpen,guardAlive){
 const raw=[p[0]+d[0],p[1]+d[1]],end=math?math.point(raw):raw;if(clear(p,end,FOOT_RADIUS,car,doorOpen,guardAlive,true))return end;
 const x=[end[0],p[1]];if(clear(p,x,FOOT_RADIUS,car,doorOpen,guardAlive,true))return x;
 const z=[p[0],end[1]];return clear(p,z,FOOT_RADIUS,car,doorOpen,guardAlive,true)?z:p;
}
const reach=(a,b,r,doorOpen=true)=>distance(a,b)<=r&&clear(a,b,FOOT_RADIUS,null,doorOpen);
function exitPose(v,doorOpen,guardAlive){
 const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
 // Cardinal candidates keep the conservative square and foot disjoint even at diagonal yaw.
 const candidates=Math.abs(c)>=Math.abs(s)?[[Math.sign(c)*2.6,0],[-Math.sign(c)*2.6,0]]:[[0,-Math.sign(s)*2.6],[0,Math.sign(s)*2.6]];
 for(const [dx,dz] of candidates){const raw=[v.position[0]+dx,v.position[1]+dz],p=math?math.point(raw):raw;
  if(clear(v.position,p,FOOT_RADIUS,null,doorOpen,guardAlive,true)&&clear(p,p,FOOT_RADIUS,v.position,doorOpen,guardAlive,true))return p;
 }return null;
}

return Object.freeze({clear,reach,footMove,exitPose});
}
export const historicalSpatial=createSpatial(historicalWorld);
