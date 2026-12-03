// SPDX-License-Identifier: Apache-2.0
import {clamp} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {scene,world,GARAGE,PARK,DROP,DOOR,GUARD,DOOR_BOX,PAD,PAD_EXIT,HUB,CITY_BOUNDS,districtAt} from './scene.js';
import {shotHits,guardSees,guardHitDistance} from './combat.js';
import {initialAircraft,flightStep,canLaunch,canLand,landAircraft,AIR_RADIUS,airClear} from './flight.js';
import {initialEconomy,transact,advanceProgress,CAPACITY} from '../underworld/economy.js';
import {initialStory,discover,storyAction,leaveTerminal} from '../signal/story.js';
import {invariant,assertState} from './invariants.js';
import {initialGear,trade,identity,stats,weaponTick,aimAngles,fields} from '../armoury/equipment.js';
import {initialPatrols,advancePatrols,assertPatrols,validatePatrolLanes} from './patrols.js';
export const ARMOURY_RULES='seclusion.city-armoury.v1',PATROL_RULES='seclusion.city-patrol.v1';
export const RULES='seclusion.city-campaign.v1', CONTENT='northern-city.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
export const MAX_TICKS=36000, MAX_BYTES=2*1024*1024, REWARD=150;
export const CAR_RADIUS=2, FOOT_RADIUS=.3;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const yawWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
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
 const end=[p[0]+d[0],p[1]+d[1]];if(clear(p,end,FOOT_RADIUS,car,doorOpen,guardAlive,true))return end;
 const x=[end[0],p[1]];if(clear(p,x,FOOT_RADIUS,car,doorOpen,guardAlive,true))return x;
 const z=[p[0],end[1]];return clear(p,z,FOOT_RADIUS,car,doorOpen,guardAlive,true)?z:p;
}
function freeze(s){return Object.freeze({...s,position:Object.freeze([...s.position]),inventory:Object.freeze([...s.inventory]),vehicle:Object.freeze({...s.vehicle,position:Object.freeze([...s.vehicle.position])}),mission:Object.freeze({...s.mission}),annex:Object.freeze({...s.annex}),weapon:Object.freeze({...s.weapon}),aircraft:Object.freeze({...s.aircraft,position:Object.freeze([...s.aircraft.position])}),economy:Object.freeze({...s.economy,factions:Object.freeze({...s.economy.factions}),salvage:Object.freeze({...s.economy.salvage})}),story:Object.freeze({...s.story})});}
export function admitCityCommand(c){
 if(!Array.isArray(c)||Object.getPrototypeOf(c)!==Array.prototype||c.length!==10||Reflect.ownKeys(c).length!==11)throw TypeError('Expected ten tick inputs');
 const row=[];for(let i=0;i<10;i++){const n=Object.getOwnPropertyDescriptor(c,i)?.value,max=i===9?14:i===2||i===3?127:1;if(!Number.isInteger(n)||n<((i>=4&&i<8)||i===9?0:-max)||n>max)throw RangeError('Invalid tick input');row.push(n===0?0:n);}return row;
}
const reach=(a,b,r,doorOpen=true)=>distance(a,b)<=r&&clear(a,b,FOOT_RADIUS,null,doorOpen);
function exitPose(v,doorOpen,guardAlive){
 const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
 // Cardinal candidates keep the conservative square and foot disjoint even at diagonal yaw.
 const candidates=Math.abs(c)>=Math.abs(s)?[[Math.sign(c)*2.6,0],[-Math.sign(c)*2.6,0]]:[[0,-Math.sign(s)*2.6],[0,Math.sign(s)*2.6]];
 for(const [dx,dz] of candidates){const p=[v.position[0]+dx,v.position[1]+dz];
  if(clear(v.position,p,FOOT_RADIUS,null,doorOpen,guardAlive,true)&&clear(p,p,FOOT_RADIUS,v.position,doorOpen,guardAlive,true))return p;
 }return null;
}
export class Seclusion {
 #state;#commands=[];#seed;#fault=null;#edition;#anchor=null;#transactions=0;
 constructor(seed=2096,edition=RULES){
  if(![RULES,ARMOURY_RULES,PATROL_RULES].includes(edition))throw Error('Unknown city edition');this.#edition=edition;
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError('Invalid seed');
  if(edition===PATROL_RULES)validatePatrolLanes();this.#seed=seed;const rng=(Math.imul(seed,1664525)+1013904223)>>>0;
  this.#state=freeze({tick:0,mode:'ground',district:'district-09',player:'courier-01',position:scene.spawn,yaw:0,pitch:0,health:100,credits:0,inventory:[],rng,vehicle:{id:'courier-car-01',position:PARK,yaw:0,speed:0,hull:100,driver:null},mission:{id:'dispatch-09',status:'available',reward:0},annex:{doorOpen:false,guardHP:3,guardCooldown:0,status:'locked'},weapon:{mag:6,reserve:12,cooldown:0,shots:0},aircraft:initialAircraft(),economy:initialEconomy(),story:initialStory(),finale:'pending',phase:'running',notice:'garage',...(edition!==RULES?{gear:initialGear()}:{}),...(edition===PATROL_RULES?{patrols:initialPatrols()}: {})});
 }
 static continueLegacy(legacy){
  if(!(legacy instanceof Seclusion)||legacy.#edition!==RULES||legacy.fault)throw Error('Expected verified legacy city');
  const run=new Seclusion(legacy.#seed,ARMOURY_RULES);
  run.#anchor=legacy.exportRun();run.#state=freeze({...legacy.state,gear:initialGear()});return run;
 }
 static continuePatrol(legacy){
  if(!(legacy instanceof Seclusion)||legacy.#edition!==ARMOURY_RULES||legacy.fault)throw Error('Expected verified Armoury campaign');
  const run=new Seclusion(legacy.#seed,PATROL_RULES);
  run.#anchor=legacy.exportRun();run.#state=freeze({...legacy.state,patrols:initialPatrols()});return run;
 }
 get edition(){return this.#edition;}
 equipment(op,raw){
  if(this.#fault)throw this.#fault;
  if(this.#edition===RULES)throw Error('Historical city rules');
  const s=this.#state;
  if(this.#transactions>=1024)return {ok:false,reason:'Equipment transaction budget reached.'};
  const near=reach(s.position,GARAGE,2,s.annex.doorOpen)||reach(s.position,PAD_EXIT,2,s.annex.doorOpen);
  const result=trade(s,op,raw,near);if(!result.ok)return result;
  const next=freeze({...s,gear:result.gear,credits:s.credits-result.fee,economy:{...s.economy,spent:s.economy.spent+result.fee},notice:op==='equip'?'equipped':'purchased'});
  try{
   invariant(next.credits>=0&&next.credits===next.economy.earned-next.economy.spent&&next.weapon.mag===s.weapon.mag&&next.weapon.reserve===s.weapon.reserve,'INV-STATE-009','Equipment conservation');
   const keys=next.gear.owned.map(identity);invariant(new Set(keys).size===keys.length&&keys.includes(identity(next.gear.equipped)),'INV-DATA-201','Equipment ownership');
  }catch(error){this.#fault=error;throw error;}
  this.#commands.push({op,loadout:result.loadout});this.#transactions++;this.#state=next;return {ok:true,reason:op==='equip'?'Equipped.':'Purchased.'};
 }
 get state(){return this.#state;}
 get fault(){return this.#fault;}
 get world(){return world;}
 step(input){
  const s=this.#state;if(this.#fault)throw this.#fault;if(s.phase!=='running')throw Error('Run ended');
  const c=admitCityCommand(input),[side,forward,turn,look,use,brake,fire,reload,lift,action]=c;
  let {mode,position,yaw,pitch,vehicle,inventory,mission,credits,health,annex,weapon,aircraft,economy,story,finale}=s,notice='none';
  let gear=s.gear,patrols=s.patrols,patrolShot=null;
  annex={...annex,guardCooldown:Math.max(0,annex.guardCooldown-1)};
  weapon={...weapon,cooldown:Math.max(0,weapon.cooldown-1)};
  // Interaction is resolved before movement and consumes the tick on a handoff.
  const terminalReach=(p,car,door,guard)=>distance(p,PAD_EXIT)<=2&&clear(p,PAD_EXIT,FOOT_RADIUS,car.position,door,guard,true);
  if(action>=8){
   const result=storyAction(s,action,terminalReach(position,vehicle,annex.doorOpen,annex.guardHP>0));
   ({story,economy,credits,notice}=result);
  }else if(action){
   const result=transact({...s,weapon,annex},action,(a,b,r)=>reach(a,b,r,annex.doorOpen));
   ({vehicle,aircraft,inventory,credits,health,weapon,economy,notice}=result);
  }else if(use){
   if(mode==='air'){
    if(!canLand(aircraft,vehicle.position)||!clear(PAD_EXIT,PAD_EXIT,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0,true)||!clear(PAD,PAD_EXIT,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0))notice='landing-rejected';
    else{aircraft=landAircraft(aircraft);mode='ground';position=PAD_EXIT;yaw=0;pitch=0;notice=aircraft.mission==='complete'?'survey-complete':'landed';}
   }else if(mode==='ground'){
    if(reach(position,HUB,1.55,annex.doorOpen)){
     if(story.ending&&annex.status==='returned'&&aircraft.mission==='complete'){finale='resolved';notice='city-complete';}
     else notice='authorization-locked';
    }else if(annex.status==='returned'&&reach(position,PAD,2.8,annex.doorOpen)){
     if(!canLaunch(aircraft,vehicle.position)||!clear(position,PAD,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0))notice='launch-rejected';
     else{aircraft={...aircraft,pilot:s.player};mode='air';position=aircraft.position;yaw=aircraft.yaw;pitch=0;notice='launched';}
    }else if(mission.status==='available'&&reach(position,GARAGE,1.55)){
     inventory=['dispatch-token'];mission={...mission,status:'carrying'};notice='accepted';
    }else if(mission.status==='delivered'&&!annex.doorOpen&&reach(position,DOOR,1.55)){
     annex.doorOpen=true;annex.status='breach';notice='door-open';
    }else if(annex.status==='breach'&&annex.guardHP===0&&reach(position,GUARD,1.55,annex.doorOpen)){
     inventory=[...inventory,'relay-core'];annex.status='recovered';notice='core-recovered';
    }else if(reach(position,vehicle.position,3.2,annex.doorOpen)){
     if(vehicle.hull===0)notice='disabled';
     else{mode='street';position=vehicle.position;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,speed:0,driver:s.player};notice='entered';if(annex.status==='recovered'){annex.status='returned';notice='annex-complete';}}
    }else notice='out-of-reach';
   }else if(vehicle.speed!==0)notice='stop-first';
   else if(mission.status==='carrying'&&reach(vehicle.position,DROP,4.5,annex.doorOpen)){
    inventory=[];mission={...mission,status:'delivered',reward:REWARD};credits+=REWARD;notice='delivered';
   }else{
    const exit=exitPose(vehicle,annex.doorOpen,annex.guardHP>0);
    if(!exit)notice='blocked-exit';
    else{mode='ground';position=exit;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,driver:null,speed:0};notice='exited';}
   }
  }else if(mode==='air'){
   const result=flightStep(aircraft,{forward,steer:clamp(side-turn/8,-1,1),lift,brake},vehicle.position);
   aircraft=result.aircraft;notice=result.notice;position=aircraft.position;yaw=aircraft.yaw;pitch=clamp(pitch+look*.004,-1.35,1.35);
  }else if(mode==='ground'){
   yaw=turn?yawWrap(yaw+turn*.004):yaw;pitch=clamp(pitch+look*.004,-1.35,1.35);
   if(side||forward){const d=4.5/60/Math.hypot(side,forward),sn=Math.sin(yaw),cs=Math.cos(yaw);position=footMove(position,[(side*cs-forward*sn)*d,(-side*sn-forward*cs)*d],vehicle.position,annex.doorOpen,annex.guardHP>0);}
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
   if(!clear(position,next,CAR_RADIUS,null,annex.doorOpen,annex.guardHP>0,true)){if(Math.abs(speed)>=1)hull=Math.max(0,hull-Math.ceil(Math.abs(speed)*2));speed=0;notice='impact';}
   else position=next;
   vehicle={...vehicle,position,yaw,speed,hull};pitch=0;
  }
  // Ground-only combat; interaction consumes the tick before weapon actions.
  if(gear){
   const enabled=!action&&!use&&mode==='ground',spec=stats(gear.equipped);
   // Service transactions can add reserve during this tick; weaponTick owns the cooldown decrement.
   const result=weaponTick({...weapon,cooldown:s.weapon.cooldown},gear,{fire:enabled&&fire,reload:enabled&&reload},spec);
   gear=result.gear;weapon=result.weapon;
   if(result.notice!=='none'&&notice==='none')notice=result.notice;
   if(result.notice==='shot'){
    const [y,p]=aimAngles(yaw,pitch,this.#seed,weapon.shots,spec.spread);
    if(patrols)patrolShot={yaw:y,pitch:p,damage:spec.damage,guardDistance:annex.guardHP>0?guardHitDistance(position,y,p,annex.doorOpen,vehicle.position):Infinity};
    else if(annex.guardHP>0&&shotHits(position,y,p,annex.doorOpen,vehicle.position)){annex.guardHP=Math.max(0,annex.guardHP-spec.damage);notice=annex.guardHP?'guard-hit':'guard-down';}
   }
  }else if(!action&&!use&&mode==='ground'){
   if(reload){const amount=Math.min(6-weapon.mag,weapon.reserve);weapon.mag+=amount;weapon.reserve-=amount;if(amount)notice='reloaded';}
   else if(fire&&weapon.cooldown===0){if(weapon.mag===0)notice='empty';else{weapon.mag--;weapon.shots++;weapon.cooldown=12;notice='shot';if(annex.guardHP>0&&shotHits(position,yaw,pitch,annex.doorOpen,vehicle.position)){annex.guardHP--;notice=annex.guardHP?'guard-hit':'guard-down';}}}
  }
  if(patrols){
   const result=advancePatrols(patrols,{tick:s.tick+1,mode,position,door:annex.doorOpen,car:vehicle.position,complete:finale==='resolved',...patrolShot});
   patrols=result.patrols;health=Math.max(0,health-result.hurt);
   if(patrolShot&&result.hit<0&&patrolShot.guardDistance!==Infinity){annex.guardHP=Math.max(0,annex.guardHP-patrolShot.damage);notice=annex.guardHP?'guard-hit':'guard-down';}
   else if(result.notice!=='none'&&(notice==='none'||notice==='shot'))notice=result.notice;
  }
  if(mode==='ground'&&annex.guardHP>0&&annex.doorOpen&&position[1]<-27.4&&annex.guardCooldown===0&&guardSees(position,vehicle.position)){
   health=Math.max(0,health-8);annex.guardCooldown=90;if(notice==='none')notice='guard-attack';
  }
  economy=advanceProgress(s,{mission,annex,aircraft,economy});
  story=discover(story,{mission,annex,aircraft});
  if(mode!=='ground'||!terminalReach(position,vehicle,annex.doorOpen,annex.guardHP>0))story=leaveTerminal(story);

  const tick=s.tick+1,phase=health===0?'dead':aircraft.hull===0?'crashed':finale==='resolved'?'complete':tick===MAX_TICKS?'timeout':'running';
  const next=freeze({...s,tick,mode,district:districtAt(position),position,yaw,pitch,vehicle,inventory,mission,credits,health,annex,weapon,aircraft,economy,story,finale,notice,phase,...(gear?{gear}:{}),...(patrols?{patrols}:{})});
  try{
   assertState(s,next);if(patrols)assertPatrols(s.patrols,patrols);
   if(gear)invariant(Number.isInteger(gear.heat)&&gear.heat>=0&&gear.heat<=100&&Number.isInteger(gear.reloadLeft)&&gear.reloadLeft>=0&&gear.reloadLeft<=32,'INV-TIME-204','Equipment timer');
   invariant(clear(vehicle.position,vehicle.position,CAR_RADIUS,null,annex.doorOpen,annex.guardHP>0,true),'INV-SPACE-001','Car pose');
   if(mode==='ground')invariant(clear(position,position,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0,true),'INV-SPACE-002','Courier pose');
   if(mode==='air')invariant(airClear([position[0],aircraft.altitude,position[1]],[position[0],aircraft.altitude,position[1]],vehicle.position),'INV-SPACE-003','Aircraft pose');
  }catch(error){this.#fault=error;throw error;}
  this.#commands.push(c);this.#state=next;return next;
 }
 exportRun(){if(this.#edition!==RULES)return JSON.stringify({rules:this.#edition,engine:ENGINE,content:CONTENT,seed:this.#seed,anchor:this.#anchor?JSON.parse(this.#anchor):null,commands:this.#commands,result:this.#state});return JSON.stringify({rules:RULES,engine:ENGINE,content:CONTENT,seed:this.#seed,commands:this.#commands,result:this.#state});}
}
export function restoreRun(text){
 if(typeof text!=='string'||text.length>MAX_BYTES||new TextEncoder().encode(text).length>MAX_BYTES)throw RangeError('Replay byte limit');
 const r=JSON.parse(text);
 if([ARMOURY_RULES,PATROL_RULES].includes(r?.rules)){
  if(!fields(r,['rules','engine','content','seed','anchor','commands','result'])||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS+1024||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff)throw Error('Invalid armoury replay');
  const prior=r.rules===PATROL_RULES?ARMOURY_RULES:RULES;
  if(r.anchor!==null&&(r.anchor?.rules!==prior||r.anchor.seed!==r.seed))throw Error('Invalid historical anchor');
  const run=r.anchor?(r.rules===PATROL_RULES?Seclusion.continuePatrol(restoreRun(JSON.stringify(r.anchor))):Seclusion.continueLegacy(restoreRun(JSON.stringify(r.anchor)))):new Seclusion(r.seed,r.rules);
  for(const c of r.commands){if(Array.isArray(c))run.step(c);else if(!fields(c,['op','loadout'])||!run.equipment(c.op,c.loadout).ok)throw Error('Rejected equipment history');}
  if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Armoury replay state mismatch');return run;
 }
 const keys=['rules','engine','content','seed','commands','result'];
 if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||r.rules!==RULES||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS)throw TypeError('Unsupported city replay');
 const run=new Seclusion(r.seed);for(const c of r.commands)run.step(c);
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Replay state mismatch');return run;
}
export function verifyCity(text){return restoreRun(text).state;}
