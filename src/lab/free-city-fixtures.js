// SPDX-License-Identifier: Apache-2.0
// Public-command acceptance routes. All poses, damage, cargo, faction standing
// and rewards below come from Seclusion commands, never state injection.
import {Seclusion,PATROL_RULES,FREE_CITY_RULES} from '../city/state.js';
import {createSpatial} from '../city/spatial.js';
import {HUB,PAD} from '../city/scene.js';
import {patrolCenter} from '../city/patrols.js';
import {FREE_CITY_SITES,FREE_CITY_WORLD} from '../free-city/world.js';
import {CITY_ACTION_FORMAT,CONTRACTS} from '../free-city/domain.js';
import {route,C,check} from './fixture.js';

export const FREE_CITY_WORKLOAD='sec-205-public-gameplay.v1';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const command=patch=>Object.assign(Array(10).fill(0),patch);
const bound=(n,min,max)=>Math.max(min,Math.min(max,n));
export const job=(run,template)=>run.state.freeCity.contracts.find(c=>c.template===template);
export function cityAction(run,fields){
 const result=run.cityAction({format:CITY_ACTION_FORMAT,seq:run.state.freeCity.nextSequence,...fields});
 check(result.ok,'City action '+fields.op+': '+result.reason);return result;
}
function until(run,input,predicate,max=3000,label='public route'){
 for(let i=0;i<max&&!predicate(run.state);i++){
  check(run.state.phase==='running',label+' stopped: '+run.state.phase);
  run.step(typeof input==='function'?input(run.state):input);
 }
 check(predicate(run.state),'Bounded '+label+' failed at '+JSON.stringify({position:run.state.position,mode:run.state.mode,notice:run.state.notice,health:run.state.health}));
}
let originalCommands;
export function completedCampaign(faction='guild'){
 check(['guild','circuit'].includes(faction),'fixture faction');
 originalCommands??=JSON.parse(route().run.exportRun()).commands;
 const run=new Seclusion(2096,PATROL_RULES);
 for(const row of originalCommands){const c=[...row];if(faction==='circuit'&&c[9]===13)c[9]=14;run.step(c);}
 until(run,C.back,s=>s.position[1]>=52);until(run,C.brake,s=>s.vehicle.speed===0);
 run.step(C.use);run.step(C.use);check(run.state.phase==='complete'&&run.state.story.ending===faction,'Original campaign completion');
 return Seclusion.continueFreeCity(run);
}

// Bounded grid search calls the same swept collision predicate as movement,
// including the actual parked car, guard, annex door and aircraft. The 0.4 m
// planning radius leaves 0.1 m for the discrete walking controller's tolerance.
function groundRoute(run,target){
 const s=run.state,{clear}=createSpatial(run.world),free=(a,b)=>clear(a,b,.4,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true);
 if(free(s.position,target))return [target];
 const nodes=new Map(),open=[],key=p=>p.join(','),goal=p=>distance(p,target)<=1.5&&free(p,target);
 for(let x=Math.floor(s.position[0])-1;x<=Math.ceil(s.position[0])+1;x++)for(let z=Math.floor(s.position[1])-1;z<=Math.ceil(s.position[1])+1;z++){
  const p=[x,z];if(distance(p,s.position)>1.5||!free(s.position,p))continue;
  const n={p,g:distance(p,s.position),f:distance(p,s.position)+distance(p,target),prev:null,done:false};nodes.set(key(p),n);open.push(n);
 }
 const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];let end=null;
 for(let visited=0;open.length&&visited<10000;visited++){
  let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;
  const n=open.splice(best,1)[0];if(n.done)continue;n.done=true;
  if(goal(n.p)){end=n;break;}
  for(const [dx,dz] of directions){
   const p=[n.p[0]+dx,n.p[1]+dz],id=key(p),old=nodes.get(id);if(old?.done||!free(n.p,p))continue;
   const g=n.g+Math.hypot(dx,dz);if(old&&old.g<=g)continue;
   const next={p,g,f:g+distance(p,target),prev:n,done:false};nodes.set(id,next);open.push(next);
  }
 }
 check(Boolean(end),'No admitted walking route to '+target);
 const path=[target];for(let n=end;n;n=n.prev)path.unshift(n.p);
 const result=[];let at=s.position,index=0;
 while(index<path.length){let last=index;for(let i=index;i<path.length&&free(at,path[i]);i++)last=i;result.push(path[last]);at=path[last];index=last+1;}
 return result;
}
export function walkTo(run,target){
 check(run.state.mode==='ground','Walking requires on-foot ownership');
 for(const p of groundRoute(run,target))until(run,s=>{
  const delta=wrap(Math.atan2(s.position[0]-p[0],s.position[1]-p[1])-s.yaw),turn=bound(Math.round(delta/.004),-127,127);
  return command({1:Math.abs(delta)<.08?1:0,2:turn,3:bound(Math.round(-s.pitch/.004),-127,127)});
 },s=>distance(s.position,p)<.09,5000,'walk to '+p);
 return run.state;
}
export const visit=(run,id)=>walkTo(run,FREE_CITY_SITES[id].position);
export function fundedGarage(faction='guild'){
 const run=completedCampaign(faction);visit(run,'garage09');return run;
}
export function interact(run,id){
 check(run.cityContext.canReach(run.state,id),'Contact out of reach: '+id);run.step(C.use);return run.state;
}
export function accept(run,template){
 const d=CONTRACTS.find(d=>d.template===template);visit(run,d.issuer);
 cityAction(run,{op:'accept',contractId:job(run,template).id});check(job(run,template).status==='ACCEPTED','Accepted '+template);
 interact(run,d.issuer);check(job(run,template).status==='ACTIVE','Activated '+template);return job(run,template);
}
export function kill(run,id,{patrol=false}={}){
 const index=patrol?run.state.patrols.findIndex(n=>n.id===id):run.state.encounters.findIndex(n=>n.id===id);
 check(index>=0,'Known combat target');
 until(run,s=>{
  const p=patrol?patrolCenter(index,s.tick+1):[s.encounters[index].position[0],1.59,s.encounters[index].position[1]],delta=wrap(Math.atan2(s.position[0]-p[0],s.position[1]-p[2])-s.yaw);
  check(s.weapon.mag+s.weapon.reserve>0,'Combat fixture ammunition');
  return command({2:bound(Math.round(delta/.004),-127,127),3:bound(Math.round(-s.pitch/.004),-127,127),6:Number(Math.abs(delta)<=.508&&s.weapon.mag>0),7:Number(s.weapon.mag===0)});
 },s=>(patrol?s.patrols[index]:s.encounters[index]).hp===0,500,'defeat '+id);
}
export function service(run,id='garage09'){
 visit(run,id);
 while(run.state.health<100)cityAction(run,{op:'service',siteId:id,service:'medical',expectedTotal:20});
 while(run.state.weapon.reserve<=18)cityAction(run,{op:'service',siteId:id,service:'ammo',expectedTotal:24});
}
export function prepareCity(run){
 visit(run,'garage09');
 const configuration={format:'seclusion.loadout.v1',frame:'service',mods:['open','stock','boost','balanced']};
 check(run.equipment('purchase',configuration).ok,'Purchase combat configuration');check(run.equipment('equip',configuration).ok,'Equip combat configuration');
 walkTo(run,[0,24]);kill(run,'garage-watch',{patrol:true});
 walkTo(run,[0,3]);kill(run,'street-watch',{patrol:true});
 walkTo(run,[0,45]);kill(run,'exchange-watch',{patrol:true});
 walkTo(run,[-12,44]);kill(run,'west-works',{patrol:true});
 walkTo(run,[12,44]);kill(run,'east-works',{patrol:true});
 service(run);return run;
}
function alignCar(run,yaw){
 until(run,C.brake,s=>s.vehicle.speed===0);
 for(let i=0;i<600&&Math.abs(wrap(yaw-run.state.yaw))>.0125;i++){
  const delta=wrap(yaw-run.state.yaw);
  // A bounded low-speed steering manoeuvre; each pulse is an ordinary admitted
  // throttle/steer input followed by braking, preserving the car's swept pose.
  run.step(command({1:1,2:delta>0?127:-127}));run.step(C.brake);
 }
 check(Math.abs(wrap(yaw-run.state.yaw))<=.0125,'Car alignment');
}
export function driveTo(run,target,maxSpeed=4){
 check(run.state.mode==='street','Driving requires car ownership');
 for(let part=0;part<8&&distance(run.state.position,target)>.22;part++){
  const p=run.state.position;alignCar(run,Math.atan2(p[0]-target[0],p[1]-target[1]));
  until(run,s=>{
   const n=distance(s.position,target),delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.yaw);
   const brake=n<s.vehicle.speed*s.vehicle.speed/60+.22||Math.abs(delta)>.3;
   return command({1:Number(!brake&&s.vehicle.speed<maxSpeed),2:bound(Math.round(delta/.02*8),-127,127),5:Number(brake)});
  },s=>distance(s.position,target)<=.22||s.vehicle.speed===0&&distance(s.position,target)<.5,2500,'drive to '+target);
  until(run,C.brake,s=>s.vehicle.speed===0);
 }
 check(distance(run.state.position,target)<.5,'Car arrival');return run.state;
}
export function boardCar(run){
 const s=run.state,p=s.vehicle.position,{clear}=createSpatial(run.world);
 const at=[[-2.6,0],[2.6,0],[0,-2.6],[0,2.6]].map(([x,z])=>[p[0]+x,p[1]+z]).find(q=>distance(q,HUB)>1.55&&distance(q,PAD)>2.8&&clear(q,q,.4,p,s.annex.doorOpen,s.annex.guardHP>0,true)&&clear(q,p,.3,null,s.annex.doorOpen,s.annex.guardHP>0));
 check(Boolean(at),'Available vehicle access');walkTo(run,at);run.step(C.use);check(run.state.mode==='street','Board existing car');
}
function flyTo(run,target){
 until(run,s=>{
  const p=s.position,n=distance(p,target),delta=wrap(Math.atan2(p[0]-target[0],p[1]-target[1])-s.yaw);
  const brake=Math.abs(delta)>.1||n<s.aircraft.speed*s.aircraft.speed/120+.3;
  return command({1:Number(!brake&&s.aircraft.speed<6),2:bound(Math.round(delta/.035*8),-127,127),5:Number(brake)});
 },s=>distance(s.position,target)<.5&&s.aircraft.speed===0,4000,'flight to '+target);
}
function finish(run,template){
 const d=CONTRACTS.find(d=>d.template===template);visit(run,d.issuer);const credits=run.state.credits;
 interact(run,d.issuer);check(job(run,template).status==='COMPLETED','Completed '+template);check(run.state.credits===credits+d.reward,'Exact contract reward');
 const after=run.state.credits;run.step(C.use);check(run.state.credits===after,'No duplicate interaction reward');
}
export function completeContract(run,template){
 accept(run,template);
 if(template==='courier'){visit(run,'exchange-contact');interact(run,'exchange-contact');}
 else if(template==='salvage'){visit(run,'salvage-yard');interact(run,'salvage-yard');}
 else if(template==='emergency'){visit(run,'east-market');interact(run,'east-market');}
 else if(template==='recovery'){walkTo(run,[-10,50]);kill(run,'recovery-guard');visit(run,'recovery-locker');interact(run,'recovery-locker');}
 else if(template==='investigation'){
  walkTo(run,[-32,48]);kill(run,'works-sentry');visit(run,'west-terminal-a');interact(run,'west-terminal-a');visit(run,'west-terminal-b');interact(run,'west-terminal-b');
 }else if(template==='interception'){walkTo(run,[20,44]);kill(run,'intercept-unit');}
 else if(template==='escort'){
  walkTo(run,[-18,44]);kill(run,'escort-raider');boardCar(run);driveTo(run,[0,38]);driveTo(run,[0,44],2.7);driveTo(run,[-6,44],2.7);driveTo(run,[-22,44],2.7);driveTo(run,[-44,44],2.7);
  until(run,C.idle,s=>s.encounters.find(n=>n.id==='escort-hauler').status==='arrived',500,'escort arrival');run.step(C.use);check(run.state.mode==='ground','Park and exit escort vehicle');
 }else if(template==='recon'){
  visit(run,'west-works');interact(run,'west-works');walkTo(run,[2.6,-23.4]);run.step(C.use);check(run.state.mode==='air','Recon boarding');
  until(run,C.up,s=>s.aircraft.altitude>=24);flyTo(run,[32,44]);interact(run,'recon-air');check(job(run,template).stage===2,'Actual aerial scan');
  flyTo(run,[5,-23.4]);until(run,C.down,s=>s.aircraft.altitude<=1.3);run.step(C.use);check(run.state.mode==='ground','Recon landing');
 }
 finish(run,template);return run;
}
export function freeCityPlaythrough({faction='guild',onBoundary=()=>{}}={}){
 const run=prepareCity(completedCampaign(faction)),start=run.state.tick,observations=[];
 for(const template of ['courier','emergency','salvage','recovery','investigation','interception','escort','recon']){
  const began=run.state.tick;completeContract(run,template);const observation={template,ticks:run.state.tick-began,credits:run.state.credits,health:run.state.health};observations.push(observation);onBoundary(run,observation);
  if(template==='investigation')service(run,'east-market');
 }
 check(run.state.freeCity.contracts.every(c=>c.status==='COMPLETED'),'Every contract completed');
 return {run,workload:FREE_CITY_WORKLOAD,faction,ticks:run.state.tick-start,observations};
}
