// SPDX-License-Identifier: Apache-2.0
import {world,GUARD,DOOR_BOX,PAD} from './scene.js';
// First intersection along a finite 3D segment; all coordinates match rendered boxes.
export function hitDistance(origin,dir,min,max,limit){
 let lo=0,hi=limit;
 for(let i=0;i<3;i++){
  if(Math.abs(dir[i])<1e-12){if(origin[i]<min[i]||origin[i]>max[i])return Infinity;continue;}
  const a=(min[i]-origin[i])/dir[i],b=(max[i]-origin[i])/dir[i];
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return Infinity;
 }return lo;
}
const guardMin=[GUARD[0]-.4,0,GUARD[1]-.4],guardMax=[GUARD[0]+.4,1.9,GUARD[1]+.4];
function blocked(o,d,limit,doorOpen,car,geometry){
 if(geometry.boxes.some(b=>hitDistance(o,d,b.min,b.max,limit)!==Infinity))return true;
 if(!doorOpen&&hitDistance(o,d,[DOOR_BOX[0],0,DOOR_BOX[1]],[DOOR_BOX[2],2.5,DOOR_BOX[3]],limit)!==Infinity)return true;
 return hitDistance(o,d,[car[0]-2,0,car[1]-2],[car[0]+2,1.47,car[1]+2],limit)!==Infinity||hitDistance(o,d,[PAD[0]-1.45,.65,PAD[1]-1.45],[PAD[0]+1.45,1.75,PAD[1]+1.45],limit)!==Infinity;
}
export function guardHitDistance(p,yaw,pitch,doorOpen,car,geometry=world){
 const o=[p[0],1.59,p[1]],d=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
 const hit=hitDistance(o,d,guardMin,guardMax,18);
 return hit!==Infinity&&!blocked(o,d,hit,doorOpen,car,geometry)?hit:Infinity;
}
export function shotHits(p,yaw,pitch,doorOpen,car,geometry=world){return guardHitDistance(p,yaw,pitch,doorOpen,car,geometry)!==Infinity;}
export function guardSees(p,car,geometry=world){
 const o=[GUARD[0],1.59,GUARD[1]],dx=p[0]-o[0],dz=p[1]-o[2],n=Math.hypot(dx,dz);
 return n>0&&n<=8&&!blocked(o,[dx/n,0,dz/n],n,true,car,geometry);
}
