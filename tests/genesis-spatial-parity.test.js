// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,GENESIS_RULES} from '../src/city/state.js';
import {advanceSolidPatrols,sweepClear} from '../src/playability/actors.js';
test('Genesis patrol swept candidate selection equals the retained full core reference with dynamic obstructions',()=>{
 for(let seed=0;seed<8;seed++){
  const run=new Seclusion(seed,GENESIS_RULES),world=run.world,linear={...world,query:null};let s=run.state;
  for(let tick=1;tick<=200;tick++){
   const player=tick%4===0?[-4.65,24]:tick%4===1?[0,23]:[160,180];
   const vehicle=tick%3===0?[-2,23]:[0,19];
   const next={...s,tick,position:player,vehicle:{...s.vehicle,position:vehicle}},indexed=advanceSolidPatrols(next,world);
   assert.deepEqual(indexed,advanceSolidPatrols(next,linear));s={...next,playability:{...s.playability,patrolPositions:indexed}};
  }
 }
});
test('three-dimensional inclusive swept queries retain endpoint overlap and wall contact at every admitted height',()=>{
 const run=new Seclusion(2096,GENESIS_RULES),world=run.world;let checked=0;
 for(const box of world.boxes.filter((_,i)=>i%7===0))for(const half of [[.3,.9,.3],[2,.735,2],[1.45,.55,1.45]])for(const offset of [-1e-7,0,1e-7]){
  const center=box.min.map((v,i)=>(v+box.max[i])/2),from=[box.min[0]-half[0]-offset,center[1],center[2]],to=[box.max[0]+half[0]+offset,center[1],center[2]];
  const min=from.map((v,i)=>Math.min(v,to[i])-half[i]),max=from.map((v,i)=>Math.max(v,to[i])+half[i]);
  const candidates=world.query(min,max).filter(b=>b.solid!==false);
  assert.equal(sweepClear(from,to,half,candidates),sweepClear(from,to,half,world.boxes));checked++;
 }
 assert.ok(checked>=600);
});
