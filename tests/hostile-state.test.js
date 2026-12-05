// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,HOSTILE_RULES,GENESIS_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave} from '../src/city/save.js';
import {fundedGarage} from '../src/lab/free-city-fixtures.js';
import {genesisWalk,genesisDrive,boardCar} from '../src/lab/genesis-route.js';
import {HOSTILE_ACTION_FORMAT,reduceHostileAction} from '../src/hostile/actions.js';
import {CLASSES} from '../src/hostile/catalogue.js';
import {stepHostiles,collectHostileDrop,hostileDrops,assertHostiles} from '../src/hostile/combat.js';
import {assertPlayability} from '../src/playability/resources.js';
import {actorBodies,solidConflict,overlaps,playerBody} from '../src/playability/actors.js';
const zero=()=>Array(10).fill(0),cmd=patch=>Object.assign(zero(),patch),action=(s,op,kind,item,total=0)=>({format:HOSTILE_ACTION_FORMAT,seq:s.hostile.nextSequence,op,kind,item,expectedTotal:total});
test('Hostile City starts ready, records a physical faction choice, reloads twelve cells and preserves v12 history',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES);assert.equal(run.state.weapon.mag,12);assert.equal(run.state.weapon.reserve,48);
 assert.equal(run.hostileAction(action(run.state,'choose','faction','guild')).ok,false);
 genesisWalk(run,[3.2,24]);assert.equal(run.hostileAction(action(run.state,'choose','faction','guild')).ok,true);assert.equal(run.state.hostile.mission.stage,1);
 run.step(cmd({6:1}));assert.equal(run.state.weapon.mag,11);run.step(cmd({7:1}));for(let i=0;i<36;i++)run.step(zero());assert.equal(run.state.weapon.mag,12);assert.equal(run.state.weapon.reserve,47);
 const saved=encodeSave(run);assert.equal(JSON.parse(saved).version,12);assert.equal(decodeSave(saved).exportRun(),run.exportRun());
 const old=new Seclusion(2096,GENESIS_RULES);old.step(cmd({6:1}));const wire=old.exportRun(),current=Seclusion.continueHostile(old);assert.equal(current.state.weapon.mag,5);assert.equal(old.exportRun(),wire);assert.equal(restoreRun(current.exportRun()).exportRun(),current.exportRun());assert.throws(()=>Seclusion.continueGenesis(current),/downgraded/);
});
test('1000 defeat and physical pickup kernel lifecycles preserve finite identities and explicit issued resources',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES),base=run.state,world=run.world,catalogue=run.hostileCatalogue;
 for(let n=0;n<1000;n++){
  const index=n%catalogue.length,actor=base.hostile.actors[index];
  // Adversarial reducer fixture, not a claim of public traversal. Only the
  // selected admitted actor is alive, then one authoritative hit disables it.
  let s={...base,weapon:{...base.weapon,mag:0,reserve:0,shots:60},health:30,hostile:{...base.hostile,kills:catalogue.length-1,actors:base.hostile.actors.map((a,i)=>i===index?a:{...a,hp:0,status:'disabled'})}};
  const defeated=stepHostiles(s,world,catalogue,{index,damage:CLASSES[actor.classId].hp});assert.equal(defeated.hostile.actors[index].status,'disabled');assertHostiles(s,defeated,world,catalogue);
  assert.equal(actorBodies(defeated).some(a=>a.id===actor.id),false);
  const drop=hostileDrops(defeated,catalogue).find(d=>d.id===actor.id),p=[drop.position[0],drop.position[2]];
  const fixture={...defeated,position:p,vehicle:{...defeated.vehicle,position:[p[0]+4,p[1]],hull:30},genesis:{...defeated.genesis,layer:drop.layer,elevation:drop.position[1]-.35}};
  const collected=collectHostileDrop(fixture,world,catalogue);assert.ok(collected,actor.id);assert.ok(collected.hostile.collected.includes(actor.id));assertPlayability(fixture,collected);
  const repeated=collectHostileDrop(collected,world,catalogue);assert.ok(!repeated||!repeated.hostile.collected.includes(actor.id)||repeated.hostile.collected.length>collected.hostile.collected.length);
  assert.equal(hostileDrops(collected,catalogue).some(d=>d.id===actor.id),false);
 }
});
test('blocked fixed recovery poses choose collision-free alternatives while preserving all prior loot and defeat custody',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES),base=run.state;
 const dead={...base,phase:'dead',health:0,weapon:{...base.weapon,mag:0,reserve:0,shots:60},vehicle:{...base.vehicle,hull:0},aircraft:{...base.aircraft,hull:0},
  playability:{...base.playability,patrolPositions:base.playability.patrolPositions.map((p,i)=>i===0?[0,1.59,19]:p)},
  hostile:{...base.hostile,kills:base.hostile.actors.length,actors:base.hostile.actors.map(a=>({...a,hp:0,status:'disabled'})),collected:[base.hostile.actors[0].id]}};
 const result=reduceHostileAction(dead,action(dead,'recover','checkpoint','garage09'),run.world,run.hostileObjectives);assert.equal(result.ok,true);
 assert.notDeepEqual(result.state.vehicle.position,[0,19]);assert.equal(solidConflict(result.state),null);assert.equal(result.state.phase,'running');assert.equal(result.state.health,75);assert.equal(result.state.weapon.reserve,12);assert.equal(result.state.hostile.recoveries,1);
 const boundary={...dead,tick:36000};assert.equal(reduceHostileAction(boundary,action(boundary,'recover','checkpoint','garage09'),run.world,run.hostileObjectives,36000).state.phase,'checkpoint');
 const disabled={...dead,phase:'running',health:100,aircraft:{...dead.aircraft,hull:100}};assert.equal(reduceHostileAction(disabled,action(disabled,'recover','checkpoint','garage09'),run.world,run.hostileObjectives).ok,true);
 assert.deepEqual(result.state.hostile.collected,dead.hostile.collected);assert.deepEqual(result.state.hostile.actors,dead.hostile.actors);assertPlayability(dead,result.state);
 assert.equal(reduceHostileAction(result.state,action(result.state,'recover','checkpoint','garage09'),run.world,run.hostileObjectives).ok,false);
});

test('explicit heavy continuation transfers excess historical loaded cells and cancels a carried reload without rewriting its source',()=>{
 const prior=fundedGarage(),config={format:'seclusion.loadout.v1',frame:'heavy',mods:['open','stock','standard','balanced']};
 assert.equal(prior.equipment('purchase',config).ok,true);assert.equal(prior.equipment('equip',config).ok,true);
 prior.step(cmd({7:1}));for(let i=0;i<35;i++)prior.step(zero());assert.equal(prior.state.weapon.mag,6);
 const wire=prior.exportRun(),total=prior.state.weapon.mag+prior.state.weapon.reserve,run=Seclusion.continueHostile(prior);
 assert.equal(run.state.weapon.mag,4);assert.equal(run.state.weapon.mag+run.state.weapon.reserve,total);assert.equal(prior.exportRun(),wire);assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
 prior.step(cmd({6:1}));prior.step(cmd({7:1}));assert.ok(prior.state.gear.reloadLeft>0);
 const pending=prior.exportRun(),continued=Seclusion.continueHostile(prior);assert.equal(continued.state.gear.reloadLeft,0);assert.equal(continued.state.weapon.mag+continued.state.weapon.reserve,prior.state.weapon.mag+prior.state.weapon.reserve);assert.equal(prior.exportRun(),pending);
},30000);

test('mounted workshop purchases and smaller magazines conserve their owned pool and reject remote air fitting',()=>{
 const run=Seclusion.continueHostile(fundedGarage());genesisWalk(run,[run.state.vehicle.position[0]-2.6,run.state.vehicle.position[1]]);run.step(cmd({4:1}));assert.equal(run.state.mode,'street');genesisDrive(run,[0,24]);run.step(cmd({4:1}));genesisWalk(run,[3.2,24]);const before=run.state,road=before.playability.mounted.road;
 assert.equal(run.hostileAction(action(run.state,'buy','road','road-projector',90)).ok,true);
 assert.equal(run.hostileAction(action(run.state,'equip','road','road-projector')).ok,true);
 assert.equal(run.state.hostile.rigs.road,'road-projector');assert.equal(run.state.playability.mounted.road.mag,6);assert.equal(run.state.playability.mounted.road.reserve,54);assert.equal(run.state.playability.mounted.road.granted,road.granted);assert.deepEqual(run.state.playability.mounted.air,before.playability.mounted.air);
 const wire=run.exportRun();assert.equal(run.hostileAction(action(run.state,'buy','air','air-lance',115)).ok,false);assert.equal(run.exportRun(),wire);assert.equal(restoreRun(wire).exportRun(),wire);
});

test('a defeated hovering pose over blocked ground uses the same admitted pickup fallback in simulation and presentation',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES),i=run.hostileCatalogue.findIndex(a=>a.classId==='drone'),box=run.world.boxes.find(b=>b.solid&&b.min[1]===0&&b.max[1]>1);
 // Adversarial disabled-pose fixture checks the fallback independently of the
 // movement policy that normally keeps a living body outside this box.
 const actors=run.state.hostile.actors.map((a,j)=>j===i?{...a,hp:0,status:'disabled',position:[box.center[0],1.6,box.center[2]]}:a),s={...run.state,hostile:{...run.state.hostile,actors}};
 const a=hostileDrops(s,run.hostileCatalogue).find(d=>d.id===actors[i].id),b=hostileDrops(s,run.hostileCatalogue,run.world).find(d=>d.id===actors[i].id);
 assert.deepEqual(a,b);assert.deepEqual(a.position,run.hostileCatalogue[i].dropPosition);const p=[a.position[0],a.position[2]];assert.equal(run.world.queries.clearGround(p,p,.3,a.position[1]-.35),true);
});
