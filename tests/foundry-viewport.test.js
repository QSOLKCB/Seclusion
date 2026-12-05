// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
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
