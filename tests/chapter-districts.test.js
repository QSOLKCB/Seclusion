// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {compileChapter,scopeDistricts,starterChapter} from '../src/foundry/chapter.js';
import {admitCampaign,starterCampaign} from '../src/foundry/campaign.js';

function threeWards(){
  const c=structuredClone(starterChapter()),ward=x=>['west','middle','east'][Math.floor(x/8)];
  c.city.districts=Array.from({length:3},(_,n)=>({id:ward(n*8),name:'Ward '+n,x:n*8,z:0,w:8,h:24}));
  c.city.roads=c.city.districts.map(d=>({id:d.id+'-road',district:d.id,x:d.x,z:0,w:8,h:24}));
  c.city.buildings=[];c.placements=c.placements.filter(p=>p.asset!=='relay-room');
  for(const m of c.city.markers)m.district=ward(m.x);
  return c;
}
function moveSite(c,kind,x,z){
  const s=c.sites.find(v=>v.kind===kind),p=c.placements.find(v=>v.x===s.x&&v.z===s.z);
  if(p)Object.assign(p,{x,z});
  Object.assign(s,{x,z});return s.id;
}
test('scoped journeys sweep the whole foot, road and aircraft footprint against closed districts',()=>{
  const c=threeWards();
  moveSite(c,'spawn',20,20);const exit=moveSite(c,'exit',20,16);
  c.nodes=[{id:'report',op:'complete',label:'Return safely',site:exit,reward:0}];c.start='report';
  const base=compileChapter(c),s=scopeDistricts(base,['east','west']),g=s.geometry;
  assert.equal(scopeDistricts(base,['west','middle','east']),base);
  assert.equal(scopeDistricts(base,['west','east']),s);
  assert.throws(()=>scopeDistricts(base,['west','west']));assert.throws(()=>scopeDistricts(base,['missing']));
  assert.equal(base.geometry.clearGround([5,11],[41,11],2),true);
  assert.equal(base.geometry.clearAir([5,32,11],[41,32,11]),true);
  for(const radius of [0,.3,2]) {
    assert.equal(g.clearGround([5,11],[41,11],radius),false);
    assert.equal(g.clearGround([5,11],[7,11],radius),true);
  }
  assert.equal(g.clearAir([5,32,11],[41,32,11]),false);
  assert.equal(g.clearAir([5,32,11],[7,32,11]),true);
  assert.equal(g.clearGround([33.7,11],[33.7,11],2),false);
  assert.equal(g.clearGround([32.2,11],[32.2,11],.3),false);
  assert.equal(g.clearAir([33.4,24,11],[33.4,28,11]),false);
  assert.equal(g.onRoad([25,17]),false);assert.equal(g.onRoad([41,17]),true);
});
test('campaign admission rejects inaccessible required sites and otherwise allowed sites separated by a locked region',()=>{
  const pack=structuredClone(starterCampaign()),c=threeWards();
  pack.chapters=[c];pack.operations[0].access=['middle','east'];
  assert.doesNotThrow(()=>admitCampaign(pack));
  pack.operations[0].access=['west','middle'];assert.throws(()=>admitCampaign(pack),/outside district access/);
  moveSite(c,'spawn',3,19);const exit=moveSite(c,'exit',20,10);
  c.nodes=[{id:'escape',op:'complete',label:'Reach the exit',site:exit,reward:0}];c.start='escape';
  pack.operations[0].access=['west','east'];
  assert.throws(()=>admitCampaign(pack),/Unreachable ground site/);
  pack.operations[0].access=['west','middle','east'];assert.doesNotThrow(()=>admitCampaign(pack));
});
