// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {compileChapter,starterChapter} from '../src/foundry/chapter.js';
import {placementBox,sceneObjects} from '../src/foundry/scene-viewport.js';
import {MATERIALS} from '../src/foundry/pack.js';
import {distinctId} from '../src/foundry/scene-controls.js';

test('draft prop collision overlay agrees with FPSJS compiled geometry in all four orientations',()=>{
  const original=starterChapter();
  for(const turn of [0,1,2,3]){
    const chapter=structuredClone(original),asset=chapter.assets.find(a=>a.kind==='prop'),placed=chapter.placements.find(p=>p.asset===asset.id);
    placed.turn=turn;const live=compileChapter(chapter).world.boxes.filter(b=>b.instance===placed.id);
    const draft=sceneObjects(chapter).find(o=>o.collection==='placements'&&o.id===placed.id);
    assert.equal(draft.boxes.length,live.length);assert.ok(live.length>1);
    for(let i=0;i<live.length;i++){
      const b=live[i];assert.deepEqual(draft.boxes[i],{center:[...b.center],size:[...b.size],color:b.color});
    }
  }
});
test('incomplete mission edits leave scene entities inspectable by stable identity',()=>{
  const chapter=structuredClone(starterChapter());chapter.nodes.length=0;chapter.placements[0].asset='missing-template';
  assert.ok(sceneObjects(chapter).every(o=>o.id&&o.boxes.length));
  chapter.sites.push({id:'new-1'});chapter.nodes.push({id:'new-2'});
  assert.equal(distinctId(chapter,'new'),'new-3');
  assert.deepEqual(placementBox({center:[2,1,3],size:[1,2,4],material:'steel'},{x:2,z:4,turn:1}),
    {center:[8,1,7],size:[4,2,1],color:MATERIALS.steel});
});

import {editDistrict} from '../src/foundry/district-editor.js';
import {finishVertices,FINISHES} from '../src/foundry/material-finishes.js';
import {starterCampaign,admitCampaign,serializeCampaign} from '../src/foundry/campaign.js';
import {parsePack,serializePack} from '../src/foundry/pack.js';

test('district rename, split and join preserve connected road cells, access and v1 city export',()=>{
  const pack=structuredClone(starterCampaign()),chapter=pack.chapters[0],op=pack.operations[0];
  const roadCells=city=>new Set(city.roads.flatMap(r=>Array.from({length:r.w*r.h},(_,i)=>(r.z+Math.floor(i/r.w))*city.grid.width+r.x+i%r.w)));
  const before=roadCells(chapter.city);
  const apply=r=>editDistrict(chapter,pack.operations,r);
  apply({op:'city',id:'bay-city',name:'Bay City'});
  apply({op:'rename',district:'furnace',id:'basin',name:'Lifting Basin'});
  apply({op:'split',district:'basin',axis:'x',cut:14,id:'wharf',name:'Clock Wharf'});
  assert.deepEqual(roadCells(chapter.city),before);
  assert.ok(op.access.includes('wharf')&&op.access.includes('basin')&&!op.access.includes('furnace'));
  assert.ok(chapter.city.roads.find(r=>r.district==='wharf'));admitCampaign(pack);
  assert.equal(serializePack(parsePack(serializePack(chapter.city))),serializePack(chapter.city));
  apply({op:'join',district:'basin',other:'wharf'});assert.deepEqual(roadCells(chapter.city),before);
  assert.ok(!op.access.includes('wharf'));admitCampaign(pack);
});
test('district changes reject building cuts, roadless districts, identifier collisions and access widening atomically',()=>{
  const p=structuredClone(starterCampaign()),c=p.chapters[0],before=serializeCampaign(p);
  for(const req of [{op:'split',district:'furnace',axis:'x',cut:4,id:'new',name:'New'},
      {op:'split',district:'furnace',axis:'x',cut:22,id:'new',name:'New'},
      {op:'rename',district:'furnace',id:'yard-car',name:'New'}]){
    assert.throws(()=>editDistrict(c,p.operations,req));assert.equal(serializeCampaign(p),before);
  }
  p.operations[0].access=['siding'];const raw=JSON.stringify(p);
  assert.throws(()=>editDistrict(c,p.operations,{op:'join',district:'furnace',other:'siding'}),/access/);
  assert.equal(JSON.stringify(p),raw);
});
test('four deterministic surface finishes leave admitted geometry and original v1 payload untouched',()=>{
  const chapter=structuredClone(starterChapter()),city=chapter.city,building=city.buildings[0],prior=JSON.stringify(chapter);
  const b={center:[1,3,2],size:[2,6,4]},patterns=new Set();
  for(const [name] of FINISHES){
    const mesh=[],again=[];finishVertices(mesh,b,name);finishVertices(again,b,name);assert.deepEqual(mesh,again);
    assert.ok(mesh.length<=6*3*6*6&&mesh.length>0&&mesh.every(Number.isFinite));patterns.add(JSON.stringify(mesh));
  }
  assert.equal(patterns.size,4);assert.equal(JSON.stringify(chapter),prior);
  const original=compileChapter(chapter).world.boxes.map(b=>[b.min,b.max]);building.material='amber';
  assert.deepEqual(compileChapter(chapter).world.boxes.map(b=>[b.min,b.max]),original);
  assert.equal(parsePack(serializePack(city)).format,'seclusion.city.v1');
});
