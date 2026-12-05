import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,PLAYABILITY_RULES,PATROL_RULES,MACHINE_RULES,restoreRun} from '../src/city/state.js';
import {PICKUPS,RESUPPLY,weaponStatus,collectSupply,mountedTick} from '../src/playability/resources.js';
import {actorBodies,playerBody,overlaps,sweepClear,patrolPose,selectHostile,solidEncounterClear,encounterNavigation} from '../src/playability/actors.js';
import {initialEncounters,stepEncounters} from '../src/free-city/encounters.js';
import {createSpatial} from '../src/city/spatial.js';
import {FREE_CITY_MATH} from '../src/free-city/math.js';
import {FREE_CITY_WORLD} from '../src/free-city/world.js';
import {FRAMES,available,loadout,initialGear,stats,weaponTick} from '../src/armoury/equipment.js';
import {C} from '../src/lab/fixture.js';
import {walkTo,boardCar,completedCampaign,visit,cityAction,driveTo,job} from '../src/lab/free-city-fixtures.js';
const idle=C.idle, fire=C.fire;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
function aim(s,target){const yaw=Math.atan2(s.position[0]-target[0],s.position[1]-target[2]);return [0,0,Math.max(-127,Math.min(127,Math.round(wrap(yaw-s.yaw)/.004))),Math.max(-127,Math.min(127,Math.round(-s.pitch/.004))),0,0,0,0,0,0];}
function face(run,target){for(let i=0;i<16;i++){const c=aim(run.state,target);if(!c[2]&&!c[3])break;run.step(c);}}

test('readiness follows each actual handheld heat profile and the mounted firing boundary',()=>{
 let observedHeatBlock=false;
 for(const frame of FRAMES){
  const power=available(frame,'power').includes('boost')?'boost':'standard';
  const equipped=loadout({format:'seclusion.loadout.v1',frame,mods:['open','stock',power,'balanced']});
  let gear={...initialGear(),equipped},weapon={mag:6,reserve:12,shots:0,cooldown:0};
  for(let i=0;i<400&&weapon.mag;i++){
   const status=weaponStatus({mode:'ground',gear,weapon});
   const next=weaponTick(weapon,gear,{fire:true},stats(equipped));
   if(status==='Ready')assert.equal(next.notice,'shot',frame+' ready means the next fire command is admitted');
   if(status==='Overheated'){assert.equal(next.notice,'cooling');observedHeatBlock=true;}
   ({gear,weapon}=next);
  }
 }
 assert.ok(observedHeatBlock,'the boosted heavy instrument exercises the former false-ready condition');
 const s=new Seclusion(2096,PLAYABILITY_RULES).state;
 for(const [heat,expected] of [[89,'Ready'],[90,'Overheated']]){
  const w={...s.playability.mounted.road,mag:3,cooldown:0,heat};
  const mounted={...s,mode:'street',playability:{...s.playability,mounted:{...s.playability.mounted,road:w}}};
  assert.equal(weaponStatus(mounted),expected);
  assert.equal(mountedTick(w,{fire:true}).notice,expected==='Ready'?'shot':'cooling');
 }
});

test('new rules issue capacity-valid ready carbine, finite field pickup and preserve their verified replay',()=>{
 const r=new Seclusion(2096,PLAYABILITY_RULES);assert.equal(r.state.weapon.mag,6);assert.equal(r.state.weapon.reserve,48);assert.equal(weaponStatus(r.state),'Ready');
 r.step(fire);assert.equal(r.state.weapon.mag,5);r.step([0,0,0,0,0,0,0,1,0,0]);assert.equal(weaponStatus(r.state),'Reloading');
 for(let i=0;i<20;i++)r.step(idle);assert.equal(r.state.weapon.mag,6);assert.equal(r.state.weapon.reserve,47);
 walkTo(r,[2.8,21.7]);r.step(C.use);assert.ok(r.state.playability.collected.includes('garage-ammo'));assert.equal(r.state.weapon.reserve,65);
 const saved=r.exportRun(),copy=restoreRun(saved);copy.step(C.use);assert.equal(copy.state.weapon.reserve,65);assert.deepEqual(copy.state.playability.collected,['garage-ammo']);assert.equal(restoreRun(saved).exportRun(),saved);
 const before=r.state;const forged=JSON.parse(saved);forged.result.weapon.reserve++;assert.throws(()=>restoreRun(JSON.stringify(forged)),/mismatch/);assert.equal(r.state,before);
});
test('empty verified historical ammo survives explicit continuation and emergency station is local and depletion-gated',()=>{
 const old=new Seclusion(2096,PATROL_RULES);
 for(let mag=0;mag<3;mag++){for(let i=0;i<200;i++)old.step(fire);old.step([0,0,0,0,0,0,0,1,0,0]);for(let i=0;i<20;i++)old.step(idle);}
 assert.equal(old.state.weapon.mag+old.state.weapon.reserve,0);const historical=old.exportRun();
 const r=Seclusion.continuePlayability(old);assert.equal(r.state.weapon.mag+r.state.weapon.reserve,0);r.step(C.use);assert.equal(r.state.playability.ammoGranted,0);
 walkTo(r,RESUPPLY.position);r.step(C.use);assert.equal(r.state.weapon.reserve,6);assert.equal(r.state.playability.emergencyClaims,1);r.step(C.use);assert.equal(r.state.weapon.reserve,6);
 r.step([0,0,0,0,0,0,0,1,0,0]);for(let i=0;i<20;i++)r.step(idle);assert.equal(r.state.weapon.mag,6);assert.equal(restoreRun(r.exportRun()).exportRun(),r.exportRun());assert.equal(restoreRun(historical).exportRun(),historical);
});
test('reciprocal player, vehicle, airborne and active enemy sweeps retain physical separation',()=>{
 const r=new Seclusion(2096,PLAYABILITY_RULES);walkTo(r,[-2.4,23]);face(r,patrolPose(r.state,0));
 for(let i=0;i<90;i++){
  r.step([0,1,0,0,0,0,0,0,0,0]);
  assert.ok(actorBodies(r.state).every(b=>!overlaps(playerBody(r.state),b)));
 }
 const target=actorBodies(r.state).find(b=>b.id==='garage-watch');assert.ok(Math.hypot(r.state.position[0]-target.position[0],r.state.position[1]-target.position[2])>.6);
 for(let i=0;i<40&&r.state.patrols[0].hp;i++){face(r,patrolPose(r.state,0));r.step(fire);for(let n=0;n<12;n++)r.step(idle);}
 assert.equal(r.state.patrols[0].hp,0);assert.ok(!actorBodies(r.state).some(b=>b.id==='garage-watch'));
 const box={id:'fast-target',min:[-.5,1,-.5],max:[.5,2,.5]};
 assert.equal(sweepClear([-10,.9,0],[10,.9,0],[.3,.9,.3],[box]),false);
 assert.equal(sweepClear([-10,.735,0],[10,.735,0],[2,.735,2],[box]),false);
 assert.equal(sweepClear([-10,8,0],[10,8,0],[1.45,.55,1.45],[box]),true);
 assert.equal(sweepClear([-10,1.7,0],[10,1.7,0],[1.45,.55,1.45],[box]),false);
});
test('mounted mouse aim fires at ordinary patrols using exclusively mounted ammo and survives exit/re-entry',()=>{
 const r=new Seclusion(2096,PLAYABILITY_RULES);boardCar(r);const handheld={...r.state.weapon},mount=r.state.playability.mounted.road;
 face(r,patrolPose(r.state,0));const chassis=r.state.vehicle.yaw;assert.notEqual(r.state.yaw,chassis);
 for(let i=0;i<60&&r.state.patrols[0].hp;i++){face(r,patrolPose(r.state,0));r.step(fire);}
 assert.equal(r.state.patrols[0].hp,0);assert.equal(r.state.weapon.mag,handheld.mag);assert.equal(r.state.weapon.reserve,handheld.reserve);assert.equal(r.state.weapon.shots,handheld.shots);assert.ok(r.state.playability.mounted.road.shots>mount.shots);
 const ammo=r.state.playability.mounted.road.mag;r.step(C.use);assert.equal(r.state.mode,'ground');r.step(C.use);assert.equal(r.state.mode,'street');assert.equal(r.state.playability.mounted.road.mag,ammo);assert.equal(restoreRun(r.exportRun()).exportRun(),r.exportRun());
});
test('1000 mounted reload and finite pickup lifecycles conserve explicit owners and reject remote collection',()=>{
 let w={mag:12,reserve:48,shots:0,granted:60,cooldown:0,reloadLeft:0,heat:0,yaw:0,pitch:0};
 for(let i=0;i<1000;i++){const result=mountedTick(w,{fire:true,reload:w.mag===0});w=result.weapon;assert.equal(w.mag+w.reserve+w.shots,60);assert.ok(w.mag<=12&&w.reserve>=0);}
 const run=new Seclusion(2096,PLAYABILITY_RULES),s=run.state;assert.equal(collectSupply(s,()=>false),null);
 for(let i=0;i<1000;i++){const collected=collectSupply(s,(a,b)=>b===PICKUPS[0].position);assert.equal(collected.weapon.reserve,66);assert.equal(collectSupply(collected,(a,b)=>b===PICKUPS[0].position),null);assert.equal(s.weapon.reserve,48);}
});

test('mounted field cells and emergency issues require the parked owned machine within physical reach',()=>{
 const r=new Seclusion(2096,PLAYABILITY_RULES);walkTo(r,[4.5,17]);r.step(C.use);assert.equal(r.state.playability.mounted.road.reserve,72);assert.equal(r.state.weapon.reserve,48);assert.deepEqual(r.state.playability.collected,['garage-mounted']);
 assert.equal(restoreRun(r.exportRun()).exportRun(),r.exportRun());
 const base=new Seclusion(2096,PLAYABILITY_RULES).state;
 const depleted=w=>Object.freeze({...w,mag:0,reserve:0,shots:w.granted});
 const p={...base.playability,mounted:{road:depleted(base.playability.mounted.road),air:depleted(base.playability.mounted.air)}};
 const s={...base,position:RESUPPLY.position,playability:p};
 const reach=(a,b,r)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=r;
 const result=collectSupply(s,reach);assert.equal(result.playability.mounted.road.reserve,12);assert.equal(result.playability.mounted.air.reserve,0,'remote aircraft cannot receive supplies');
 assert.equal(collectSupply(result,reach).playability.mounted.road.reserve,12,'an unspent pool cannot refill again');
});

test('paid current-edition resupply respects the new reserve capacity and never changes historical rules',()=>{
 const run=Seclusion.continuePlayability(completedCampaign());visit(run,'garage09');
 while(run.state.weapon.reserve<=90){const before=run.state.weapon.reserve;cityAction(run,{op:'service',siteId:'garage09',service:'ammo',expectedTotal:24});assert.equal(run.state.weapon.reserve,before+6);}
 const before=run.exportRun();const result=run.cityAction({format:'seclusion.city-action.v1',seq:run.state.freeCity.nextSequence,op:'service',siteId:'garage09',service:'ammo',expectedTotal:24});assert.equal(result.ok,false);assert.equal(run.exportRun(),before);assert.ok(run.state.weapon.reserve<=96);assert.equal(restoreRun(before).exportRun(),before);
});

test('overlapping legacy parked machines reject continuation before exposing a faulted current run',()=>{
 const old=new Seclusion(1,MACHINE_RULES);boardCar(old);driveTo(old,[-2.8,23.5],2);old.step(C.use);
 const previous=old.exportRun();assert.throws(()=>Seclusion.continuePlayability(old),/parked machines/);assert.equal(old.exportRun(),previous);assert.equal(old.fault,null);assert.equal(restoreRun(previous).exportRun(),previous);
});
test('a parked car at the convoy spawn rejects dispatch without a partial actor or contract activation',()=>{
 const old=completedCampaign();boardCar(old);driveTo(old,[0,32],2);old.step(C.use);
 const run=Seclusion.continuePlayability(old);visit(run,'guild-office');cityAction(run,{op:'accept',contractId:job(run,'escort').id});run.step(C.use);
 assert.equal(run.state.notice,'deployment-obstructed');assert.equal(job(run,'escort').status,'ACCEPTED');assert.equal(run.state.encounters.find(n=>n.id==='escort-hauler').status,'dormant');assert.equal(run.fault,null);assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
});

test('a full nearby medical case does not consume the vehicle boarding interaction',()=>{
 const r=new Seclusion(2096,PLAYABILITY_RULES);for(let i=0;i<60&&r.state.patrols[0].hp;i++){face(r,patrolPose(r.state,0));r.step(fire);}walkTo(r,[-2.6,20.5]);assert.equal(r.state.health,100);r.step(C.use);assert.equal(r.state.mode,'street');assert.ok(!r.state.playability.collected.includes('garage-medical'));
});
test('an active interceptor takes a bounded, collision-clear detour around a parked road machine',()=>{
 const base=new Seclusion(2096,PLAYABILITY_RULES).state,car=[27,44],world=FREE_CITY_WORLD,clear=createSpatial(world).clear;
 let s={...base,position:[0,23],vehicle:{...base.vehicle,position:car},encounters:initialEncounters()};const observed=[];
 for(let tick=1;tick<=650;tick++){const result=stepEncounters(s.encounters,{tick,mode:'ground',position:s.position,door:false,car,activeActors:['intercept-unit'],world,dynamicClear:solidEncounterClear(s,world),navigate:encounterNavigation(s,world,clear)});s={...s,tick,encounters:result.encounters};const p=s.encounters[2].position;observed.push(p);assert.ok(clear(p,p,.46,car,false,false,true));}
 assert.ok(observed.some(p=>Math.abs(p[1]-44)>2.4),'detour clears the full vehicle footprint');assert.ok(observed.some(p=>p[0]<24),'actor reaches the far side instead of waiting at the obstacle');
 assert.ok(observed.every(p=>p[0]>=18&&p[0]<=44&&p[1]>=41&&p[1]<=47));
});
test('mounted aim is canonical under the declared Free City numerical identity',()=>{
 let w=new Seclusion(2096,PLAYABILITY_RULES).state.playability.mounted.road;for(let i=0;i<1000;i++){w=mountedTick(w,{turn:i%2?127:-3,look:i%3?11:-127}).weapon;assert.equal(w.yaw,FREE_CITY_MATH.angle(w.yaw));assert.equal(w.pitch,FREE_CITY_MATH.angle(w.pitch));}
});
