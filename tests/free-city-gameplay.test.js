import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,FREE_CITY_RULES,restoreRun} from '../src/city/state.js';
import {CITY_ACTION_FORMAT,CONTRACTS,cargoUnits} from '../src/free-city/domain.js';
import {FREE_CITY_SITES} from '../src/free-city/world.js';
import {C} from '../src/lab/fixture.js';
import {freeCityPlaythrough,fundedGarage,job,accept,visit,interact,cityAction,completeContract,walkTo,kill} from '../src/lab/free-city-fixtures.js';

for(const faction of ['guild','circuit'])test('all eight Free City contracts complete through public gameplay after the '+faction+' original ending',()=>{
 const result=freeCityPlaythrough({faction}),{run}=result,s=run.state;
 assert.equal(s.story.ending,faction);assert.equal(s.finale,'resolved');assert.equal(s.phase,'running');
 assert.equal(s.freeCity.contracts.length,8);assert.ok(s.freeCity.contracts.every(c=>c.status==='COMPLETED'));
 assert.equal(s.freeCity.sealedCargo.length,0);assert.ok(s.patrols.every(n=>n.hp===0));
 for(const id of ['recovery-guard','works-sentry','intercept-unit','escort-raider'])assert.equal(s.encounters.find(n=>n.id===id).status,'defeated');
 const convoy=s.encounters.find(n=>n.id==='escort-hauler');assert.equal(convoy.status,'arrived');assert.equal(convoy.hp,30);assert.deepEqual(convoy.position,[-38,44]);
 assert.equal(s.vehicle.id,'courier-car-01');assert.equal(s.vehicle.driver,null);assert.equal(s.vehicle.hull,100);
 assert.equal(s.aircraft.id,'vtol-09');assert.equal(s.aircraft.pilot,null);assert.equal(s.aircraft.hull,100);assert.deepEqual(s.aircraft.position,[5,-23.4]);
 assert.equal(s.gear.owned.length,2);assert.equal(s.gear.equipped.frame,'service');assert.ok(s.gear.equipped.mods.includes('boost'));
 assert.equal(s.credits,s.economy.earned-s.economy.spent);assert.ok(s.health>0);assert.equal(result.observations.length,8);
 assert.ok(result.observations.every(o=>o.ticks>100));assert.ok(result.ticks<36000);
 if(faction==='guild')assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun(),'actual eight-contract replay verifies from original history');
},30000);

test('courier objective interaction beats generic vehicle entry beside the original parked car',()=>{
 const run=fundedGarage();accept(run,'courier');visit(run,'exchange-contact');
 const s=run.state,p=s.vehicle.position;assert.ok(Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<3.2);
 assert.equal(run.cityContext.canReach(s,'exchange-contact'),true);assert.equal(job(run,'courier').stage,0);
 interact(run,'exchange-contact');assert.equal(run.state.mode,'ground');assert.equal(job(run,'courier').stage,1);assert.equal(run.state.freeCity.sealedCargo.length,0);
 const credits=run.state.credits;visit(run,'garage09');interact(run,'garage09');assert.equal(run.state.credits,credits+45);assert.equal(job(run,'courier').status,'COMPLETED');
},10000);

test('actual emergency deadline fails without rewards or retained cargo; cancellation is also terminal',()=>{
 const run=fundedGarage();accept(run,'emergency');const accepted=job(run,'emergency'),credits=run.state.credits;
 assert.equal(run.state.freeCity.sealedCargo.length,1);
 for(let i=0;i<7200;i++)run.step(C.idle);
 const failed=job(run,'emergency');assert.equal(failed.status,'FAILED');assert.equal(failed.reason,'deadline');assert.equal(failed.closedTick-accepted.activatedTick,7200);
 assert.equal(run.state.credits,credits);assert.equal(run.state.freeCity.sealedCargo.length,0);
 const bytes=run.exportRun(),rejected=run.cityAction({format:CITY_ACTION_FORMAT,seq:run.state.freeCity.nextSequence,op:'accept',contractId:failed.id});
 assert.equal(rejected.ok,false);assert.equal(run.exportRun(),bytes);
 accept(run,'courier');assert.equal(run.state.freeCity.sealedCargo.length,1);cityAction(run,{op:'cancel',contractId:job(run,'courier').id});
 assert.equal(job(run,'courier').status,'CANCELLED');assert.equal(run.state.freeCity.sealedCargo.length,0);assert.equal(run.state.credits,credits);
 visit(run,'exchange-contact');run.step(C.use);assert.equal(job(run,'courier').status,'CANCELLED');assert.equal(run.state.credits,credits);
},15000);

test('cancelling an activated encounter retires its actor immediately and keeps campaign wealth',()=>{
 const run=fundedGarage(),credits=run.state.credits;accept(run,'recovery');
 assert.equal(run.state.encounters.find(n=>n.id==='recovery-guard').status,'active');
 cityAction(run,{op:'cancel',contractId:job(run,'recovery').id});
 const retired=run.state.encounters.find(n=>n.id==='recovery-guard');assert.equal(retired.status,'retired');assert.equal(retired.hp,4);
 visit(run,'recovery-locker');for(let i=0;i<90;i++)run.step(C.idle);
 assert.deepEqual(run.state.encounters.find(n=>n.id==='recovery-guard'),retired);assert.equal(run.state.credits,credits);assert.equal(job(run,'recovery').status,'CANCELLED');
},10000);

test('new campaign optional courier job is playable independently from the original dispatch',()=>{
 const run=new Seclusion(42,FREE_CITY_RULES);completeContract(run,'courier');
 assert.equal(run.state.mission.status,'available');assert.equal(run.state.annex.status,'locked');assert.equal(run.state.story.ending,null);
 assert.equal(run.state.credits,CONTRACTS.find(c=>c.template==='courier').reward);assert.equal(job(run,'courier').status,'COMPLETED');assert.equal(cargoUnits(run.state),0);
 assert.equal(run.cityContext.canReach(run.state,'garage09'),true);assert.equal(FREE_CITY_SITES.garage09.mode,'ground');
},10000);


test('salvage can be recovered by clearing the occupied West Works lane on the outbound run',()=>{
 const run=new Seclusion(2096,FREE_CITY_RULES);
 accept(run,'salvage');
 const patrol=()=>run.state.patrols.find(p=>p.id==='west-works');
 const health=run.state.health;
 assert.ok(patrol().hp>0);
 walkTo(run,[-24,44]);
 assert.ok(patrol().cooldown>0);
 assert.ok(run.state.health<health);
 kill(run,'west-works',{patrol:true});
 assert.equal(patrol().hp,0);
 assert.equal(job(run,'salvage').stage,0);
 visit(run,'salvage-yard');interact(run,'salvage-yard');
 assert.equal(job(run,'salvage').stage,1);
 assert.equal(run.state.freeCity.sealedCargo[0].kind,'salvage-case');
 visit(run,'east-market');
 const credits=run.state.credits;
 interact(run,'east-market');
 assert.equal(job(run,'salvage').status,'COMPLETED');
 assert.equal(run.state.credits,credits+CONTRACTS.find(d=>d.template==='salvage').reward);
 assert.equal(run.state.freeCity.sealedCargo.length,0);
 const replay=run.exportRun();
 assert.equal(restoreRun(replay).exportRun(),replay);
},10000);
