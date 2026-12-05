// SPDX-License-Identifier: Apache-2.0
// Public command controllers for finite district traversal; never inject poses.
import {walkTo,boardCar} from './free-city-fixtures.js';
export {boardCar};
const zero=()=>Array(10).fill(0),c=patch=>Object.assign(zero(),patch),brake=c({5:1});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
export function genesisUntil(run,predicate,controller,limit=10000,label='traversal'){
 for(let n=0;n<limit&&!predicate(run.state);n++){
  if(run.state.phase!=='running')throw Error(label+' ended: '+run.state.phase);
  run.step(typeof controller==='function'?controller(run.state):controller);
 }
 if(!predicate(run.state))throw Error(label+' exhausted at '+JSON.stringify({position:run.state.position,mode:run.state.mode,notice:run.state.notice,hull:run.state.vehicle.hull,genesis:run.state.genesis}));
}
export function genesisDrive(run,target,maximum=8){
 genesisUntil(run,s=>s.vehicle.speed===0,brake,100,'road stop');
 for(let part=0;part<12&&distance(run.state.position,target)>.5;part++){
  for(let n=0;n<700;n++){
   const s=run.state,delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw);
   if(Math.abs(delta)<.018)break;
   run.step(c({0:-Math.sign(delta),1:1}));run.step(brake);
  }
  genesisUntil(run,s=>distance(s.position,target)<.5||s.vehicle.speed===0&&distance(s.position,target)<1,s=>{
   const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw),n=distance(s.position,target);
   const stop=n<s.vehicle.speed*s.vehicle.speed/60+.3||Math.abs(delta)>.2;
   return c({0:Math.abs(delta)>.02?-Math.sign(delta):0,1:Number(!stop&&s.vehicle.speed<maximum),5:Number(stop)});
  },10000,'road '+target);
  genesisUntil(run,s=>s.vehicle.speed===0,brake,100,'road brake');
 }
 if(distance(run.state.position,target)>1)throw Error('Road arrival '+target);
}
export function genesisWalk(run,target){
 if(run.state.genesis.elevation===0)return walkTo(run,target);
 genesisUntil(run,s=>distance(s.position,target)<.09,s=>{
  const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.yaw);
  return c({1:Math.abs(delta)<.08?1:0,2:Math.max(-127,Math.min(127,Math.round(delta/.004)))});
 },3000,'underground walk '+target);
}
export function genesisFly(run,target,altitude=48){
 genesisUntil(run,s=>Math.abs(s.aircraft.altitude-altitude)<.14,s=>c({8:Math.sign(altitude-s.aircraft.altitude)}),1000,'climb');
 genesisUntil(run,s=>distance(s.position,target)<.7&&s.aircraft.speed===0,s=>{
  const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.aircraft.yaw),n=distance(s.position,target);
  const stop=n<s.aircraft.speed*s.aircraft.speed/120+.3||Math.abs(delta)>.15;
  return c({0:Math.abs(delta)>.018?-Math.sign(delta):0,1:Number(!stop&&s.aircraft.speed<17),5:Number(stop)});
 },15000,'air '+target);
}
export function genesisRoom(run,site){
 const room=run.generatedWorld.interiors.find(i=>i.id===site.building);
 if(!room)throw Error('Missing interior route');
 for(const p of room.route)genesisWalk(run,[p[0],p[2]]);
 const target=room.rooms.find(r=>distance([r.position[0],r.position[2]],site.position)<.01);
 for(const p of target.route)genesisWalk(run,[p[0],p[2]]);
 return room;
}
