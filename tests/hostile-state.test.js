// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,HOSTILE_RULES,GENESIS_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave} from '../src/city/save.js';
import {genesisWalk} from '../src/lab/genesis-route.js';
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
 assert.deepEqual(result.state.hostile.collected,dead.hostile.collected);assert.deepEqual(result.state.hostile.actors,dead.hostile.actors);assertPlayability(dead,result.state);
 assert.equal(reduceHostileAction(result.state,action(result.state,'recover','checkpoint','garage09'),run.world,run.hostileObjectives).ok,false);
});
