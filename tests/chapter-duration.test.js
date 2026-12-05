// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ChapterRun,restoreChapter} from '../src/foundry/chapter-run.js';
import {admitChapter,makeSite,starterChapter} from '../src/foundry/chapter.js';

function course(kind,count,offRoad=false) {
  const c=structuredClone(starterChapter()),d='test-field';
  c.city.grid={width:64,height:64};
  c.city.districts=[{id:d,name:'Clock field',x:0,z:0,w:64,h:64}];c.city.buildings=[];
  c.city.roads=[{id:'broadway',district:d,x:0,z:0,w:offRoad?22:64,h:64}];
  c.city.markers.forEach(m=>{m.district=d;});
  c.placements=c.placements.filter(p=>p.asset!=='relay-room');
  const siteKind=kind==='air'?'waypoint':kind==='road'?'road':'contact';
  c.sites.push(makeSite(siteKind,'near',offRoad?60:2,2),makeSite(siteKind,'far',60,60));
  const steps=Array.from({length:count},(_,i)=>({id:'lap-'+i,op:'reach',label:'Inspection',mode:kind,
    site:i%2?'far':'near',next:i+1===count?'end':'lap-'+(i+1)}));
  c.start='lap-0';c.nodes=[...steps,{id:'end',op:'complete',label:'Finish',site:'archive-door',reward:2}];
  return c;
}
test('chapter clock rejects 62 mandatory corner-to-corner flight goals, impossible road tours and compulsory walking',()=>{
  for(const c of [course('air',62),course('road',40),course('ground',30,true)]) {
    assert.throws(()=>admitChapter(c),/18000 tick chapter budget/);
  }
  assert.doesNotThrow(()=>admitChapter(course('air',10)));
  // Twelve repeated foot-only observations on open roads would exceed five
  // minutes if interpreted as mandatory walking. A parked car may be used.
  assert.doesNotThrow(()=>admitChapter(course('ground',12)));
});
test('clock checks each selectable branch and preserves short mutually exclusive routes',()=>{
  const c=course('air',28),choice={id:'pick',op:'choice',label:'Select patrol',site:'shift-office',guild:'lap-0',circuit:'other-0'};
  const clone=c.nodes.filter(n=>n.op==='reach').map(n=>({...n,id:n.id.replace('lap','other'),next:n.next.replace('lap','other')}));
  c.nodes.push(...clone,choice);c.start='pick';
  assert.doesNotThrow(()=>admitChapter(c));
  const long=course('air',60);long.nodes.push({...choice,circuit:'end'});long.start='pick';
  assert.throws(()=>admitChapter(long),/18000 tick chapter budget/);
});

test('frozen pre-clock standalone partial tape remains verifiable and read-only while authoring and dispatch reject it',()=>{
  // Actual public recording generated at 32a26c1ba223c556666dfee4d144e5fffcc4344e.
  const text=readFileSync(new URL('./fixtures/foundry-v2-clock-partial.json',import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(text).digest('hex'),'b383d6f9846f47111bc05ad9c228156082dd3fa2f1d665c2b1a839f3e8153d07');
  const restored=restoreChapter(text);
  assert.equal(restored.exportRun(),text);assert.equal(restored.state.tick,13);
  assert.throws(()=>restored.step([0,0,0,0,0,0,0,0,0,0]),/read-only/);
  assert.throws(()=>admitChapter(restored.chapter),/18000/);
  assert.throws(()=>new ChapterRun(restored.chapter),/18000/);
  const row=JSON.parse(text);row.result.credits=200;assert.throws(()=>restoreChapter(JSON.stringify(row)),/mismatch/);
  row.result.credits=0;row.rules='seclusion.dispatched-chapter.v1';
  row.dispatch={campaign:'original',operation:'test',prior:'0'.repeat(64),districts:['test-field']};
  assert.throws(()=>restoreChapter(JSON.stringify(row)),/18000/);
});
