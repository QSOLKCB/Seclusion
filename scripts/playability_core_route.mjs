// SPDX-License-Identifier: Apache-2.0
// New-rules public-command stress route. Historical route drivers stay frozen.
import {mkdirSync,writeFileSync} from 'node:fs';
import {Seclusion,restoreRun} from '../src/city/state.js';
import {completedCampaign,prepareCity,completeContract,service,walkTo,visit,accept,kill,boardCar,interact,job} from '../src/lab/free-city-fixtures.js';
import {C} from '../src/lab/fixture.js';
import {FREE_CITY_SITES} from '../src/free-city/world.js';
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n)),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const run=Seclusion.continuePlayability(completedCampaign());
const observations=[];
function until(command,predicate,limit,label){for(let n=0;n<limit&&!predicate(run.state);n++)run.step(typeof command==='function'?command(run.state):command);if(!predicate(run.state))throw Error(label+' '+JSON.stringify({position:run.state.position,mode:run.state.mode,notice:run.state.notice}));}
function drive(target,maximum=3){
 until(C.brake,s=>s.vehicle.speed===0,100,'stop');
 const start=run.state.tick;
 for(let part=0;part<12&&distance(run.state.position,target)>.5;part++){
  for(let n=0;n<600;n++){
   const s=run.state,delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw);
   if(Math.abs(delta)<.018)break;
   run.step([-Math.sign(delta),1,0,0,0,0,0,0,0,0]);run.step(C.brake);
  }
  until(s=>{
   const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw),n=distance(s.position,target);
   const brake=n<s.vehicle.speed*s.vehicle.speed/60+.3||Math.abs(delta)>.2;
   return [Math.abs(delta)>.02?-Math.sign(delta):0,Number(!brake&&s.vehicle.speed<maximum),0,0,0,Number(brake),0,0,0,0];
  },s=>distance(s.position,target)<.5||s.vehicle.speed===0&&distance(s.position,target)<1,2500,'drive '+target);
  until(C.brake,s=>s.vehicle.speed===0,100,'brake');
 }
 if(distance(run.state.position,target)>1)throw Error('Road arrival '+target);
 observations.push({mode:'road',target,ticks:run.state.tick-start});
}
function fly(target){
 const start=run.state.tick;
 until(s=>{
  const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.aircraft.yaw),n=distance(s.position,target);
  const brake=n<s.aircraft.speed*s.aircraft.speed/120+.3||Math.abs(delta)>.15;
  return [Math.abs(delta)>.018?-Math.sign(delta):0,Number(!brake&&s.aircraft.speed<6),0,0,0,Number(brake),0,0,0,0];
 },s=>distance(s.position,target)<.65&&s.aircraft.speed===0,4000,'fly '+target);
 observations.push({mode:'air',target,ticks:run.state.tick-start});
}
walkTo(run,[0,24]);until(s=>{const delta=wrap(Math.atan2(s.position[0],s.position[1]-14.6)-s.yaw);return [0,0,Math.max(-127,Math.min(127,Math.round(delta/.004))),0,0,0,Number(s.weapon.mag>0),Number(s.weapon.mag===0),0,0];},s=>s.sorties.road.hp===0,300,'clear physical road jammer');
prepareCity(run);
for(const id of ['courier','emergency','salvage','recovery','investigation','interception']){
 const start=run.state.tick;completeContract(run,id);observations.push({contract:id,ticks:run.state.tick-start,health:run.state.health});
 if(id==='investigation')service(run,'east-market');
}
accept(run,'escort');walkTo(run,[-18,44]);kill(run,'escort-raider');boardCar(run);
for(const target of [[0,38],[0,44],[-6,44],[-22,44],[-44,44]])drive(target,2.7);
until(C.idle,s=>s.encounters.find(n=>n.id==='escort-hauler').status==='arrived',500,'escort arrival');run.step(C.use);
visit(run,'guild-office');interact(run,'guild-office');if(job(run,'escort').status!=='COMPLETED')throw Error('Escort debrief');
accept(run,'recon');visit(run,'west-works');interact(run,'west-works');walkTo(run,[2.6,-23.4]);run.step(C.use);if(run.state.mode==='ground')run.step(C.use);
if(run.state.mode!=='air')throw Error('Air departure');until(C.up,s=>s.aircraft.altitude>=24,300,'climb');fly(FREE_CITY_SITES['recon-air'].position);interact(run,'recon-air');fly([5,-23.4]);until(C.down,s=>s.aircraft.altitude<=1.3,300,'descend');run.step(C.use);if(run.state.mode!=='ground')throw Error('Land');visit(run,'vtol-market');interact(run,'vtol-market');
if(!run.state.freeCity.contracts.every(c=>c.status==='COMPLETED'))throw Error('All jobs must finish');
const replay=run.exportRun();if(restoreRun(replay).exportRun()!==replay)throw Error('Replay mismatch');
const out=process.env.SECLUSION_PLAYABILITY_OUT;if(out){mkdirSync(out,{recursive:true});writeFileSync(out+'/route.json',JSON.stringify({runtime:'Bun '+Bun.version,ticks:run.state.tick,observations,state:run.state},null,2));writeFileSync(out+'/replay.json',replay);}
console.log(JSON.stringify({runtime:'Bun '+Bun.version,ticks:run.state.tick,observations,contracts:run.state.freeCity.contracts.map(c=>({template:c.template,status:c.status}))},null,2));
