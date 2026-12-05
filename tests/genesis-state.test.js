// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,GENESIS_RULES,PLAYABILITY_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,GENESIS_SLOT,PLAYABILITY_SLOT} from '../src/city/save.js';
import {genesisDrive,genesisWalk,genesisRoom,genesisFly,genesisUntil,boardCar} from '../src/lab/genesis-route.js';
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
