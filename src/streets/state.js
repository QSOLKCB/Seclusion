// SPDX-License-Identifier: Apache-2.0
import {clamp} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {scene,world,GARAGE,PARK,DROP} from './scene.js';
export const RULES='seclusion.streets.v1', CONTENT='district-09.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
export const MAX_TICKS=36000, MAX_BYTES=2*1024*1024, REWARD=150;
export const CAR_RADIUS=2, FOOT_RADIUS=.3;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const yawWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const solids=world.boxes.filter(b=>b.max[1]>0&&b.min[1]<1.8).map(b=>[b.min[0],b.min[2],b.max[0],b.max[2]]);
const bounds=[-16,-36,16,28];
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
function clear(a,b,r,parked=null){
 const inside=p=>p.every((v,i)=>Number.isFinite(v)&&v>bounds[i]+r&&v<bounds[i+2]-r);
 return inside(a)&&inside(b)&&!solids.some(s=>intersects(a,b,s,r))&&(!parked||!intersects(a,b,rect(parked,CAR_RADIUS),r));
}
function footMove(p,d,car){
 const end=[p[0]+d[0],p[1]+d[1]];if(clear(p,end,FOOT_RADIUS,car))return end;
 const x=[end[0],p[1]];if(clear(p,x,FOOT_RADIUS,car))return x;
 const z=[p[0],end[1]];return clear(p,z,FOOT_RADIUS,car)?z:p;
}
function freeze(s){return Object.freeze({...s,position:Object.freeze([...s.position]),inventory:Object.freeze([...s.inventory]),vehicle:Object.freeze({...s.vehicle,position:Object.freeze([...s.vehicle.position])}),mission:Object.freeze({...s.mission})});}
function command(c){
 if(!Array.isArray(c)||c.length!==6||Reflect.ownKeys(c).length!==7)throw TypeError('Expected six tick inputs');
 const row=[];for(let i=0;i<6;i++){const n=Object.getOwnPropertyDescriptor(c,i)?.value,max=i===2||i===3?127:1;if(!Number.isInteger(n)||n<(i>=4?0:-max)||n>max)throw RangeError('Invalid tick input');row.push(n===0?0:n);}return row;
}
const reach=(a,b,r)=>distance(a,b)<=r&&clear(a,b,FOOT_RADIUS);
function exitPose(v){
 const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
 // Cardinal candidates keep the conservative square and foot disjoint even at diagonal yaw.
 const candidates=Math.abs(c)>=Math.abs(s)?[[Math.sign(c)*2.6,0],[-Math.sign(c)*2.6,0]]:[[0,-Math.sign(s)*2.6],[0,Math.sign(s)*2.6]];
 for(const [dx,dz] of candidates){const p=[v.position[0]+dx,v.position[1]+dz];
  if(clear(v.position,p,FOOT_RADIUS)&&clear(p,p,FOOT_RADIUS,v.position))return p;
 }return null;
}
export class Streets {
 #state;#commands=[];#seed;
 constructor(seed=2096){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError('Invalid seed');
  this.#seed=seed;const rng=(Math.imul(seed,1664525)+1013904223)>>>0;
  this.#state=freeze({tick:0,mode:'ground',district:'district-09',player:'courier-01',position:scene.spawn,yaw:0,pitch:0,health:100,credits:0,inventory:[],rng,vehicle:{id:'courier-car-01',position:PARK,yaw:0,speed:0,hull:100,driver:null},mission:{id:'dispatch-09',status:'available',reward:0},phase:'running',notice:'garage'});
 }
 get state(){return this.#state;}
 get world(){return world;}
 step(input){
  const s=this.#state;if(s.phase!=='running')throw Error('Run ended');
  const c=command(input),[side,forward,turn,look,use,brake]=c;
  let {mode,position,yaw,pitch,vehicle,inventory,mission,credits}=s,notice='none';
  // Interaction is resolved before movement and consumes the tick on a handoff.
  if(use){
   if(mode==='ground'){
    if(mission.status==='available'&&reach(position,GARAGE,1.55)){
     inventory=['dispatch-token'];mission={...mission,status:'carrying'};notice='accepted';
    }else if(reach(position,vehicle.position,3.2)){
     if(vehicle.hull===0)notice='disabled';
     else{mode='street';position=vehicle.position;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,speed:0,driver:s.player};notice='entered';}
    }else notice='out-of-reach';
   }else if(vehicle.speed!==0)notice='stop-first';
   else if(mission.status==='carrying'&&reach(vehicle.position,DROP,4.5)){
    inventory=[];mission={...mission,status:'delivered',reward:REWARD};credits+=REWARD;notice='delivered';
   }else{
    const exit=exitPose(vehicle);
    if(!exit)notice='blocked-exit';
    else{mode='ground';position=exit;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,driver:null,speed:0};notice='exited';}
   }
  }else if(mode==='ground'){
   yaw=turn?yawWrap(yaw+turn*.004):yaw;pitch=clamp(pitch+look*.004,-1.35,1.35);
   if(side||forward){const d=4.5/60/Math.hypot(side,forward),sn=Math.sin(yaw),cs=Math.cos(yaw);position=footMove(position,[(side*cs-forward*sn)*d,(-side*sn-forward*cs)*d],vehicle.position);}
  }else{
   const old=vehicle.speed;let speed=old;
   if(vehicle.hull===0)speed=0;
   else if(brake)speed=Math.sign(old)*Math.max(0,Math.abs(old)-.5);
   else if(forward)speed=clamp(old+forward*.12,-3,9);
   else speed=Math.sign(old)*Math.max(0,Math.abs(old)-.06);
   const steer=clamp(side-turn/8,-1,1);
   yaw=speed===0?vehicle.yaw:yawWrap(vehicle.yaw-steer*Math.sign(speed)*(.012+.018*Math.min(1,Math.abs(speed)/9)));
   const next=[position[0]-Math.sin(yaw)*speed/60,position[1]-Math.cos(yaw)*speed/60];
   let hull=vehicle.hull;
   if(!clear(position,next,CAR_RADIUS)){if(Math.abs(speed)>=1)hull=Math.max(0,hull-Math.ceil(Math.abs(speed)*2));speed=0;notice='impact';}
   else position=next;
   vehicle={...vehicle,position,yaw,speed,hull};pitch=0;
  }
  const tick=s.tick+1,phase=tick===MAX_TICKS?'timeout':'running';
  const next=freeze({...s,tick,mode,position,yaw,pitch,vehicle,inventory,mission,credits,notice,phase});this.#commands.push(c);this.#state=next;return next;
 }
 exportRun(){return JSON.stringify({rules:RULES,engine:ENGINE,content:CONTENT,seed:this.#seed,commands:this.#commands,result:this.#state});}
}
export function verifyStreets(text){
 if(typeof text!=='string'||text.length>MAX_BYTES||new TextEncoder().encode(text).length>MAX_BYTES)throw RangeError('Replay byte limit');
 const r=JSON.parse(text),keys=['rules','engine','content','seed','commands','result'];
 if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||r.rules!==RULES||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS)throw TypeError('Unsupported street replay');
 const run=new Streets(r.seed);for(const c of r.commands)run.step(c);
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Replay state mismatch');return run.state;
}
