// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,GENESIS_RULES,PLAYABILITY_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,GENESIS_SLOT,PLAYABILITY_SLOT} from '../src/city/save.js';
import {genesisDrive,genesisWalk,genesisRoom,genesisFly,genesisUntil,boardCar} from '../src/lab/genesis-route.js';
import {genesisUse,advanceGenesis,assertGenesis} from '../src/genesis/progression.js';
import {createGenesisSpatial} from '../src/genesis/integration.js';
import {sourceAnchor} from '../src/long-night/source.js';
const idle=Array(10).fill(0),use=Object.assign([...idle],{4:1});
test('Genesis explicitly binds generated settings to v11 and preserves historical continuation resources',async()=>{
 const old=new Seclusion(2096,PLAYABILITY_RULES);old.step(Object.assign([...idle],{6:1}));const prior=old.exportRun();
 const run=Seclusion.continueGenesis(old),saved=encodeSave(run);
 assert.equal(JSON.parse(saved).version,11);assert.equal(run.state.weapon.mag,5);assert.equal(old.exportRun(),prior);
 assert.equal(decodeSave(saved).exportRun(),run.exportRun());assert.throws(()=>Seclusion.continuePlayability(run),/preserve/);
 const changed=JSON.parse(saved);changed.replay.worldSpec.seed++;assert.throws(()=>decodeSave(JSON.stringify(changed)),/seed/);
 assert.throws(()=>Seclusion.continueGenesis(run,{seed:2096,size:512,districts:1}),/replace/);
 const map=new Map([[PLAYABILITY_SLOT,encodeSave(old)]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 saveLocal(storage,run);assert.ok(map.has(GENESIS_SLOT));assert.equal(map.get(PLAYABILITY_SLOT),encodeSave(old));
 await assert.rejects(sourceAnchor(saved),/Genesis world progress/);
});
test('real road, interior and underground lift traversal retain progression and exact replay',()=>{
 const run=new Seclusion(2096,GENESIS_RULES);boardCar(run);
 for(const p of [[0,54],[0,80],[0,128],[84,128],[84,172]])genesisDrive(run,p);
 assert.equal(run.state.genesis.stage,1);assert.equal(run.state.vehicle.hull,100);run.step(use);
 const target=run.genesisObjectives[0].stages[1],site=run.generatedWorld.sites.find(s=>s.id===target.siteId);
 genesisRoom(run,site);run.step(use);assert.equal(run.state.genesis.stage,2);assert.ok(run.state.inventory.includes('genesis-supply-case'));
 const ammo=run.generatedWorld.sites.find(p=>p.building===site.building&&p.kind==='ammo'),reserve=run.state.weapon.reserve;genesisWalk(run,ammo.position);run.step(use);assert.equal(run.state.weapon.reserve,reserve+18);assert.equal(run.state.genesis.elevation,0);assert.ok(run.state.genesis.collected.includes(ammo.id));
 const lift=run.generatedWorld.lifts.find(l=>l.district===site.district);genesisWalk(run,[lift.upper.position[0],lift.upper.position[2]]);run.step(use);
 assert.equal(run.state.genesis.elevation,-4.8);
 for(const p of lift.rooms[0].route)genesisWalk(run,[p[0],p[2]]);
 const underground=run.exportRun();assert.equal(restoreRun(underground).exportRun(),underground);
 for(const p of [...lift.rooms[0].route].reverse())genesisWalk(run,[p[0],p[2]]);run.step(use);assert.equal(run.state.genesis.elevation,0);
 assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
},30000);
test('a new Genesis aircraft launches immediately and lands at a remote district pad without asset or ammunition duplication',()=>{
 const run=new Seclusion(2096,GENESIS_RULES);
 for(const p of [[1.5,16],[1.5,13],[0,8],[2.6,-23.4]])genesisWalk(run,p);
 run.step(use);assert.equal(run.state.mode,'air');const owned=run.state.playability.mounted,car=run.state.vehicle;
 const pad=run.generatedWorld.sites.find(s=>s.kind==='landing-pad'&&s.district==='district-3');genesisFly(run,pad.position,48);
 genesisUntil(run,s=>s.aircraft.altitude<=1.3,Object.assign([...idle],{8:-1}),500,'remote descent');run.step(use);
 assert.equal(run.state.mode,'ground');assert.equal(run.state.genesis.elevation,0);assert.deepEqual(run.state.vehicle,car);
 assert.deepEqual(run.state.playability.mounted,owned);assert.equal(run.state.aircraft.hull,100);
 const wire=run.exportRun();assert.equal(restoreRun(wire).exportRun(),wire);
},30000);

test('generated salvage, portable repair custody and depot emergency grants are local and idempotent',()=>{
 const run=new Seclusion(2096,GENESIS_RULES,undefined,{seed:2096,resourceDensity:3}),world=run.world,objectives=run.genesisObjectives;
 let s=run.state;const space=createGenesisSpatial(world,()=>s),interact=()=>{const before=s,result=genesisUse(s,world,objectives,space);if(result){s=result;assertGenesis(before,s,world,objectives);}return result;};
 const salvage=run.generatedWorld.sites.find(p=>p.kind==='salvage');s={...s,position:salvage.position};interact();assert.equal(s.credits,15);assert.equal(s.genesis.salvageEarned,15);interact();assert.equal(s.credits,15);
 const repair=run.generatedWorld.sites.find(p=>p.kind==='repair');s={...s,position:repair.position};interact();assert.equal(s.genesis.repairKits,1);interact();assert.equal(s.genesis.repairKits,1);
 s={...s,position:[2.6,19],vehicle:{...s.vehicle,hull:40}};interact();assert.equal(s.vehicle.hull,75);assert.equal(s.genesis.repairKits,0);assert.equal(s.genesis.repairUsed,1);
 const trade=run.generatedWorld.sites.find(p=>p.kind==='trading');s={...s,position:trade.position,weapon:{...s.weapon,mag:0,reserve:0,shots:54},health:10};
 interact();assert.equal(s.weapon.reserve,6);assert.equal(s.health,35);assert.equal(s.genesis.emergencyClaims,1);interact();assert.equal(s.weapon.reserve,6);assert.equal(s.genesis.emergencyClaims,1);
 s={...s,position:[trade.position[0]+10,trade.position[1]],weapon:{...s.weapon,mag:0,reserve:0,shots:60}};interact();assert.equal(s.weapon.reserve,0);
});

test('air objectives admit actual flight height without confusing the preserved surface layer',()=>{
 const run=new Seclusion(2096,GENESIS_RULES),target=run.genesisObjectives[1].stages[0];
 const state={...run.state,position:target.position,genesis:{...run.state.genesis,operation:1,stage:0,completed:[run.genesisObjectives[0].id],rewardEarned:225}};
 assert.equal(advanceGenesis(state,state,run.world,run.genesisObjectives).genesis.stage,0);
 const low={...state,mode:'air',aircraft:{...state.aircraft,position:target.position,altitude:20,pilot:state.player}};
 assert.equal(advanceGenesis(low,low,run.world,run.genesisObjectives).genesis.stage,0);
 const flying={...low,aircraft:{...low.aircraft,altitude:target.elevation}},arrived=advanceGenesis(flying,flying,run.world,run.genesisObjectives);
 assert.equal(arrived.genesis.layer,'surface');assert.equal(arrived.genesis.stage,1);assertGenesis(flying,arrived,run.world,run.genesisObjectives);
});
