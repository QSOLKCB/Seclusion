// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,GENESIS_RULES} from '../src/city/state.js';
import {advanceSolidPatrols,sweepClear} from '../src/playability/actors.js';
import {createGenesisSpatial,genesisWorld} from '../src/genesis/integration.js';
import {DOOR_BOX,GUARD,PAD} from '../src/city/scene.js';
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
test('bounded static pose memo owns immutable geometry and retains reference false, malformed, dynamic and layer results',()=>{
 const world=genesisWorld({seed:2096}),foreign={...world};let state={genesis:{elevation:0}};
 const cached=createGenesisSpatial(world,()=>state),reference=createGenesisSpatial(foreign,()=>state),point=p=>Object.freeze([...p]);
 for(const b of world.coreBoxes)for(const key of ['min','max','center','size','color']){
  assert.ok(Object.isFrozen(b[key]),b.id+' '+key);assert.throws(()=>{b[key][0]+=1;},TypeError);
 }
 assert.ok(Object.isFrozen(world.queries));assert.ok(Object.isFrozen(world.generated.spec));
 const positions=[[0,80],[0,0],[28.5,59.7],[-512,0],...world.generated.sites.slice(0,30).map(s=>s.position)];
 let accepted=0,rejected=0;
 for(const p of positions.map(point))for(const r of [0,.3,.46,1,2])for(const e of [0,-4.8]){
  const args=[p,p,r,null,true,false,false,e],expected=reference.clear(...args);
  assert.equal(cached.clear(...args),expected);assert.equal(cached.clear(...args),expected);
  expected?accepted++:rejected++;
 }
 assert.ok(accepted>0&&rejected>0);assert.ok(cached.staticPoseStatistics().hits>100);
 assert.equal(cached.staticPoseStatistics().entries,256);assert.equal(reference.staticPoseStatistics().entries,0);
 for(const p of [[0,80],[NaN,0],[0],[0,80,0],Object.freeze([Infinity,0]),Object.freeze(Array(2))]){
  const before=cached.staticPoseStatistics().hits;
  for(const r of [.3,NaN,Infinity,-1,3])assert.equal(cached.clear(p,p,r),reference.clear(p,p,r));
  assert.equal(cached.staticPoseStatistics().hits,before);
 }
 const door=point([(DOOR_BOX[0]+DOOR_BOX[2])/2,(DOOR_BOX[1]+DOOR_BOX[3])/2]),guard=point(GUARD),pad=point(PAD),open=point([0,80]);
 for(const [p,blocker] of [[door,[null,false,false,false]],[guard,[null,true,true,false]],[open,[open,true,false,false]],[pad,[null,true,false,true]]]){
  cached.clear(p,p,.3);cached.clear(p,p,.3);const before=cached.staticPoseStatistics().hits;
  const args=[p,p,.3,...blocker];assert.equal(cached.clear(...args),reference.clear(...args));assert.equal(cached.clear(...args),false);
  assert.equal(cached.staticPoseStatistics().hits,before);
 }
 const layered=createGenesisSpatial(world,()=>state),upper=point(world.generated.sites.find(s=>s.kind==='underground-access').position);
 assert.equal(layered.clear(upper,upper,.3),reference.clear(upper,upper,.3));state={genesis:{elevation:-4.8}};
 assert.equal(layered.clear(upper,upper,.3),reference.clear(upper,upper,.3));assert.equal(layered.staticPoseStatistics().entries,2);
 assert.equal(createGenesisSpatial(genesisWorld({seed:4}),()=>state).staticPoseStatistics().entries,0);
});
