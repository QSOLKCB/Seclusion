// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseCampaign,serializeCampaign,availableOperations} from '../src/foundry/campaign.js';
import {compileChapter,scopeDistricts} from '../src/foundry/chapter.js';
import {parseEncounterBindings,serializeEncounterBindings} from '../src/foundry/encounter-bindings.js';

const source=readFileSync(new URL('../long-night/campaign.json',import.meta.url),'utf8');
const actors=readFileSync(new URL('../long-night/encounters.json',import.meta.url),'utf8');
const pack=parseCampaign(source);
test('official authored districts and fitted interiors are distinct, connected and round-trip through Foundry',()=>{
  assert.equal(serializeCampaign(pack),source);assert.equal(pack.chapters.length,8);
  const rooms=new Set(),streets=new Set(),names=new Set();
  for(const op of pack.operations){
    const chapter=pack.chapters.find(c=>c.id===op.chapter),compiled=scopeDistricts(compileChapter(chapter),op.access);
    const room=chapter.assets.find(a=>a.kind==='prop'&&a.boxes.length===10);
    assert.ok(room,'Expected furnished hollow starter plus two original local boxes in '+op.id);
    rooms.add(JSON.stringify(room.boxes.map(({center,size})=>[center,size])));
    streets.add(JSON.stringify(chapter.city.roads.map(r=>[r.x,r.z,r.w,r.h])));
    for(const d of chapter.city.districts){assert.ok(!names.has(d.name));names.add(d.name);}
    assert.ok(compiled.sites[op.id+'-interior'],'Room center is an authored navigation site.');
    assert.ok(chapter.nodes.some(n=>n.op==='checkpoint'));
  }
  assert.equal(rooms.size,8);assert.equal(streets.size,8);assert.equal(names.size,16);
});
test('eight assignments have a funded on-foot recovery route and both inherited endings; actor sidecar binds each synthetic opposition',()=>{
  const sidecar=parseEncounterBindings(actors,pack);assert.equal(serializeEncounterBindings(sidecar,pack),actors);
  assert.deepEqual(sidecar.operations.flatMap(o=>o.encounters.map(a=>a.kind)).sort(),['interceptor','interceptor','patrol','patrol','sentry','sentry']);
  const lamp=pack.operations.find(o=>o.id==='lamp-nine'),chapter=pack.chapters.find(c=>c.id===lamp.chapter);
  assert.equal(lamp.optional,true);assert.equal(lamp.access.length,1);
  assert.ok(chapter.nodes.every(n=>!['enter','defeat','air-waypoint'].includes(n.op)));
  assert.ok(chapter.nodes.find(n=>n.op==='complete').reward>0);
  for(const faction of ['guild','circuit']){
    const done=[];assert.ok(availableOperations(pack,faction,[]).some(o=>o.id==='lamp-nine'));
    for(const op of pack.operations.filter(o=>!o.optional)){
      assert.ok(availableOperations(pack,faction,done).some(o=>o.id===op.id));done.push(op.id);
    }
    assert.equal(done.length,6);assert.ok(pack.operations.find(o=>o.id===done.at(-1)).endings[faction]);
  }
});
