// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion} from '../src/city/state.js';
import {encodeSave} from '../src/city/save.js';
import {endingSources,fittedEnding} from '../src/lab/long-night-sources.js';
import {sourceAnchor} from '../src/long-night/source.js';
import {supply} from '../src/long-night/services.js';
import {starterCampaign} from '../src/foundry/campaign.js';
import {ENCOUNTER_FORMAT,admitEncounterBindings,serializeEncounterBindings,parseEncounterBindings} from '../src/foundry/encounter-bindings.js';

test('official entry verifies both historical endings from each v3–v7 save and replay',async()=>{
 for(const faction of ['guild','circuit']){
  const sources=endingSources(faction);
  for(let i=0;i<sources.length;i++){
   const run=sources[i],save=encodeSave(run),a=await sourceAnchor(save),fromReplay=await sourceAnchor(run.exportRun());
   assert.equal(a.version,3+i);assert.equal(a.faction,faction);assert.equal(a.id,fromReplay.id);assert.equal(JSON.stringify(a.document),save);
   assert.equal(a.carry.health,run.state.health);assert.deepEqual(a.carry.weapon,run.state.weapon);
   assert.equal(a.carry.credits,run.state.credits);assert.equal(a.carry.credits,a.earned-a.spent);
   assert.deepEqual(a.inventory,run.state.inventory);
  }
 }
 await assert.rejects(sourceAnchor(encodeSave(new Seclusion())),/finale/);
 await assert.rejects(sourceAnchor('{"format":"seclusion.foundry-progress.v2"}'),/official/);
 const forged=JSON.parse(encodeSave(endingSources('guild')[4]));forged.replay.result.credits+=1;
 await assert.rejects(sourceAnchor(JSON.stringify(forged)));
});
test('both v7 sortie rule versions keep distinct verified anchor identities',async()=>{
 const free=endingSources('guild')[3];
 const older=Seclusion.continueMachines(free,'free-city.machine-garage.sorties.v1');
 const newer=Seclusion.continueMachines(free,'free-city.machine-garage.sorties.v2');
 for(const run of [older,newer])run.step([0,0,0,0,0,0,0,0,0,0]);
 const a=await sourceAnchor(encodeSave(older)),b=await sourceAnchor(newer.exportRun());
 assert.notEqual(a.id,b.id);assert.deepEqual(a.carry,b.carry);
 assert.equal((await sourceAnchor(older.exportRun())).id,a.id);
 assert.equal((await sourceAnchor(encodeSave(newer))).id,b.id);
});
test('fitted v7 anchor retains purchased loadout, active and stored machine ownership and cargo',async()=>{
 const run=fittedEnding(),s=run.state,a=await sourceAnchor(encodeSave(run));
 assert.equal(a.loadout.road.frame,'dray');assert.equal(a.loadout.road.power,'torque');
 assert.deepEqual(a.machines,s.machines);assert.deepEqual(a.loadout.equipment,s.gear.equipped);
 assert.deepEqual(a.carry.gear.owned,s.gear.owned);assert.deepEqual(a.goods,s.freeCity.goods);
 assert.ok(a.goods.cells>=1);assert.equal(a.sealedCargo.length,1);assert.equal(a.sealedCargo[0].kind,'exchange-pouch');assert.equal(a.machines.assets.courier.storedHull,s.vehicle.hull);
 assert.equal(a.capacity,a.occupied);
});
test('supplies conserve cash, preserve fitted gear and limit the one-assignment emergency allotment',async()=>{
 const source=await sourceAnchor(encodeSave(fittedEnding())),c=source.carry;
 const thin={...c,health:7,roadHull:0,airHull:18,weapon:{...c.weapon,mag:0,reserve:0}};
 const help=supply('provision',thin,source.economy);
 assert.equal(help.cost,0);assert.equal(help.carry.credits,thin.credits);assert.equal(help.carry.roadHull,25);assert.equal(help.carry.health,35);
 assert.deepEqual(help.carry.gear,thin.gear);assert.equal(help.carry.weapon.reserve,6);assert.equal(help.carry.weapon.shots,thin.weapon.shots);
 assert.throws(()=>supply('provision',help.carry,source.economy));
 const ammo=supply('ammo',thin,source.economy);assert.equal(ammo.cost,24);assert.equal(ammo.carry.credits,thin.credits-24);
 assert.equal(ammo.carry.weapon.reserve,6);assert.equal(supply('medical',thin,source.economy).carry.health,32);
 assert.throws(()=>supply('road-repair',{...thin,credits:0},source.economy),/credits/);
 assert.throws(()=>supply('ammo',{...thin,weapon:{...thin.weapon,reserve:24}},source.economy),/full/);
});
test('authored encounter bindings canonicalize and require complete typed objective coverage',()=>{
 const pack=structuredClone(starterCampaign()),c=pack.chapters[0],entry=c.start;
 c.nodes.push({id:'yard-guard',op:'defeat',label:'Signal drone',site:'service-court',hits:1,next:entry});c.start='yard-guard';
 const doc={format:ENCOUNTER_FORMAT,campaign:pack.id,operations:[{id:pack.operations[0].id,encounters:[{node:'yard-guard',kind:'patrol'}]}]};
 const text=serializeEncounterBindings(doc,pack);assert.equal(serializeEncounterBindings(parseEncounterBindings(text,pack),pack),text);
 for(const bad of [v=>{v.operations=[];},v=>{v.campaign='another';},v=>{v.operations.push(v.operations[0]);},
   v=>{v.operations[0].encounters=[];},v=>{v.operations[0].encounters[0].node='briefing';},v=>{v.operations[0].encounters[0].kind='unknown';},
   v=>{v.operations[0].encounters[0].script='external';}]) {
   const candidate=structuredClone(doc);bad(candidate);assert.throws(()=>admitEncounterBindings(candidate,pack));
 }
});
