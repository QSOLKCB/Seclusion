// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {admitChapter,compileChapter,parseChapter,serializeChapter,starterChapter,makeNode,makeSite,makeAsset,parseAsset,CHAPTER_LIMITS,NODE_OPS,PROP_PRESETS} from '../src/foundry/chapter.js';
import {maximumChapterSource,blockedAirChapterSource} from '../src/lab/chapter-capacity.js';
import {serializePack,parsePack} from '../src/foundry/pack.js';
import {FRAMES,defaultBuild} from '../src/machines/domain.js';
import {standard} from '../src/armoury/equipment.js';
const draft=()=>structuredClone(starterChapter());
const solid=(center,size,material='steel')=>({center,size,material});
function place(chapter,id,x,z,boxes,turn=0) {
  chapter.assets.push({id,label:id,kind:'prop',boxes});
  chapter.placements.push({id:'placed-'+id,asset:id,x,z,turn});
}

test('Foundry II round trips canonical detached chapter, original city and sorted registries',()=>{
  const c=draft(),before=serializeChapter(c);
  for(const rows of [c.sites,c.assets,c.placements,c.nodes,c.city.buildings])rows.reverse();
  const accepted=admitChapter(c);assert.equal(serializeChapter(accepted),before);
  assert.equal(serializeChapter(parseChapter(before)),before);
  assert.deepEqual(parsePack(serializePack(accepted.city)),accepted.city);
  assert.ok(Object.isFrozen(accepted.sites[0])&&Object.isFrozen(accepted.assets.find(a=>a.kind==='prop').boxes[0].center));
  c.title='discarded title';c.assets.at(-1).label='later draft';assert.equal(serializeChapter(accepted),before);
  assert.equal(compileChapter(accepted),compileChapter(accepted));
  assert.equal(Object.getPrototypeOf(compileChapter(accepted).sites),null);
});

test('Foundry II typed constructors retain existing machine and equipment admissions, preset bounds and quarter turns',()=>{
  for(const frame of FRAMES)assert.deepEqual(parseAsset(JSON.stringify(makeAsset('machine','asset','Template',frame.id))).build,defaultBuild(frame.id));
  assert.deepEqual(parseAsset(JSON.stringify(makeAsset('equipment','kit','Kit'))).build,standard);
  for(const p of PROP_PRESETS)assert.ok(parseAsset(JSON.stringify(makeAsset('prop','part','Part',p))).boxes.length>0);
  const c=draft();for(const op of NODE_OPS)assert.equal(makeNode(op,'new-objective',c).op,op);
  assert.equal(makeSite('waypoint','tower',3,4).altitude,8);
  place(c,'offset-test',5,7,[solid([1,2,2],[.6,.4,.8],'amber')],1);
  const compiled=compileChapter(c),box=compiled.world.boxes.find(b=>b.instance==='placed-offset-test');
  assert.deepEqual(box.center,[13,2,14]);assert.deepEqual(box.size,[.8,.4,.6]);
  assert.deepEqual(compiled.geometry.bounds,[0,0,48,48]);
  assert.ok(compiled.geometry.onRoad([25,39]));
  assert.equal(compiled.geometry.clearAir([13,2,13],[13,2,15]),false);
});

test('Foundry II rejects unknown fields, accessors without calling them, nonlocal assets, invalid quotas and duplicate JSON fields',()=>{
  const raw=draft(),s=serializeChapter(raw);let calls=0;
  Object.defineProperty(raw.nodes[0],'op',{get(){calls++;return 'complete';}});
  assert.throws(()=>admitChapter(raw));assert.equal(calls,0);
  const a=makeAsset('prop','part','Steel footing','floor');
  assert.throws(()=>parseAsset(JSON.stringify({...a,href:'https://invalid.example/part'})));
  assert.throws(()=>parseAsset(JSON.stringify({...a,label:'<b>part</b>'})));
  assert.throws(()=>parseAsset(JSON.stringify({...a,boxes:[...a.boxes,solid([35,2,2],[1,1,1])]})));
  assert.throws(()=>parseAsset(JSON.stringify({...a,boxes:Array(25).fill(a.boxes[0])})));
  assert.throws(()=>parseAsset(' '.repeat(CHAPTER_LIMITS.assetBytes+1)));
  assert.throws(()=>parseChapter(s.replace('"label":','"label":"first","l\\u0061bel":')),/Duplicate/);
  assert.throws(()=>parseChapter(s+' '.repeat(CHAPTER_LIMITS.bytes)),/budget/);
  for(const bad of [c=>{c.title='javascript:alert(1)';},c=>{c.city.districts[0].id=c.id;},
    c=>{c.sites[0].id=c.assets[0].id;},c=>{c.sites[0].x=-1;},c=>{c.sites.find(v=>v.kind==='waypoint').altitude=31;},
    c=>{c.placements[0].asset='lost-asset';},c=>{c.placements[0].turn=4;},c=>{c.nodes[0].unknown=true;},
    c=>{delete c.placements[0];},c=>{c.placements=c.placements.filter(p=>p.asset!=='shift-kit');},
    c=>{c.assets.find(v=>v.kind==='machine').build.power='invalid';}]) {
    const c=draft();bad(c);assert.throws(()=>admitChapter(c));
  }
  assert.equal(serializeChapter(starterChapter()),s);
});

test('Foundry II validates every typed edge and cargo/faction branch at admission',()=>{
  for(const bad of [c=>{c.nodes.find(v=>v.id==='briefing').next='unknown';},c=>{c.nodes.find(v=>v.id==='handoff').next=c.start;},
    c=>{c.start='handoff';},c=>{c.nodes.find(v=>v.id==='handoff').item='other-case';},
    c=>{c.nodes.find(v=>v.id==='recover-case').op='deliver';},c=>{c.nodes.find(v=>v.id==='board-courier').site='roof-apron';},
    c=>{c.nodes.find(v=>v.op==='complete').reward=501;},c=>{c.nodes.find(v=>v.id==='scan-mast').site='archive-door';},
    c=>{c.nodes.push({id:'late-fork',op:'branch',label:'Faction',faction:'guild',yes:'guild-ending',no:'circuit-ending'});c.start='late-fork';}
  ]){const c=draft();bad(c);assert.throws(()=>admitChapter(c));}
  const c=draft(),n=c.nodes.find(v=>v.op==='choice');
  c.nodes.push({id:'which-channel',op:'branch',label:'Carrier dispatch',faction:'guild',yes:n.guild,no:n.circuit});
  n.guild=n.circuit='which-channel';assert.doesNotThrow(()=>admitChapter(c));
  n.op='branch';delete n.site;delete n.guild;delete n.circuit;Object.assign(n,{faction:'guild',yes:'which-channel',no:'which-channel'});
  assert.doesNotThrow(()=>admitChapter(c));
  n.yes=n.no='guild-signal';assert.throws(()=>admitChapter(c),/Unreachable/);
});

test('Foundry II rejects ammunition exhaustion on any feasible faction path and admits a complete 18-hit sequence',()=>{
  const c=draft(),choice=c.nodes.find(n=>n.op==='choice');
  for(let i=0;i<6;i++) {
    const id='guard-'+i;
    c.nodes.push({id,op:'defeat',label:'Patrol',site:'service-court',hits:3,next:choice.guild});choice.guild=id;
  }
  assert.doesNotThrow(()=>admitChapter(c));
  c.nodes.push({id:'guard-extra',op:'defeat',label:'Final patrol',site:'service-court',hits:1,next:choice.guild});choice.guild='guard-extra';
  assert.throws(()=>admitChapter(c),/ammunition/);
});

test('Foundry II uses swept physical geometry for foot, road, aircraft and live boarding positions',()=>{
  const c=draft(),g=compileChapter(c).geometry;
  assert.equal(g.clearGround([14,4],[14,4],.3),true);
  assert.equal(g.clearGround([3,9],[14,9],.3),false);
  assert.equal(g.clearGround([21,39],[25,39],.3,[{position:[25,39],radius:2}]),false);
  assert.equal(g.clearAir([33,8,11],[33,8,10]),true);
  assert.equal(g.clearAir([25,1.2,39],[25,2,39],[25,39]),false);
  // A 3.5 m passage admits the courier on foot and blocks the 4 m vehicle.
  c.sites.find(s=>s.kind==='encounter').z=13;
  place(c,'road-barrier',11,14,[solid([-11.5,2,0],[23,4,.25]),solid([14.25,2,0],[21.5,4,.25])]);
  assert.throws(()=>admitChapter(c),/road site/);
  const blocked=draft();Object.assign(blocked.sites.find(v=>v.kind==='waypoint'),{x:3,z:5,altitude:8});
  assert.throws(()=>admitChapter(blocked),/airborne waypoint/);
  const roof=draft();place(roof,'low-roof',16,10,[solid([0,2,0],[5,.3,5])]);
  assert.throws(()=>admitChapter(roof),/launch or land/);
  const cage=draft();place(cage,'partitions',10,17,[
    solid([0,1,1],[2.2,2,.25]),solid([0,1,-1],[2.2,2,.25]),solid([1,1,0],[.25,2,2.2]),solid([-1,1,0],[.25,2,2.2])]);
  assert.throws(()=>admitChapter(cage),/ground site/);
  const outside=draft();place(outside,'outside',0,4,[solid([-1,2,0],[4,2,2])]);assert.throws(()=>admitChapter(outside),/bounds/);
});

test('Foundry II accepts exact inherited and chapter maxima and rejects the next geometry, registry or graph entry',()=>{
  const c=maximumChapterSource(),compiled=compileChapter(c), text=serializeChapter(compiled.chapter);
  assert.equal(compiled.world.boxes.length,512);assert.deepEqual(compiled.geometry.bounds,[0,0,128,128]);
  for(const key of ['sites','assets','nodes','placements'])assert.equal(c[key].length,CHAPTER_LIMITS[key]);
  assert.deepEqual(['districts','buildings','roads','markers'].map(k=>c.city[k].length),[16,128,128,17]);
  assert.equal(c.city.mission.relays.length,15);
  assert.equal(new TextEncoder().encode(text).length<CHAPTER_LIMITS.bytes,true);assert.equal(serializeChapter(parseChapter(text)),text);
  for(const key of ['sites','assets','nodes','placements']){const v=structuredClone(c);v[key].push({...v[key][0],id:'over-quota'});assert.throws(()=>admitChapter(v),/count/);}
  c.assets.find(a=>a.id==='single-lamp').boxes.push(solid([0,2,0],[1,1,1]));
  assert.throws(()=>admitChapter(c),/Instanced geometry budget/);
});


test('Foundry II near-budget skyline rejects clear isolated goals after bounded shared 3D edge queries',()=>{
  assert.throws(()=>compileChapter(blockedAirChapterSource()),error=>{
    assert.equal(error.message,'Unreachable airborne waypoint');
    const {states,expanded,levels,edgesTested,queueBytes}=error.cause;
    assert.equal(levels,30);assert.equal(states,122880);assert.equal(queueBytes,614400);
    assert.ok(expanded>states*.8&&expanded<=states);assert.ok(edgesTested<=states*6);
    return true;
  });
});
