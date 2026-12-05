// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {createGenesisSpatial,genesisWorld} from '../src/genesis/integration.js';
import {sweepClear} from '../src/playability/actors.js';
import {hostileFootPath} from '../src/lab/hostile-foot-route.js';

const world=genesisWorld({seed:2096});
const car={id:'road',min:[.229502-2,0,24.027491-2],max:[.229502+2,1.47,24.027491+2]};
const from=[2.4,21.72297],target=[3.2,24];
const legal=(a,b,r)=>world.queries.clearGround(a,b,r,0)&&
 sweepClear([a[0],.9,a[1]],[b[0],.9,b[1]],[r,.9,r],[car]);

test('recorded extraction pose can route around the parked car at actual clearance',()=>{
 assert.equal(legal(from,from,.35),false);
 assert.equal(legal(from,from,.3),true);
 const path=hostileFootPath(world,from,target,0,[car]);
 assert.deepEqual(path.at(-1),target);
 let previous=from;
 for(const point of path){assert.equal(legal(previous,point,.3),true);previous=point;}
});

// This fixture isolates the movement geometry. The production Python walk_route
// dispatch (including its actual radius arguments) is exercised in
// test_hostile_browser_aim.py, so a driver using .55 for every point fails there.
test('precise intermediate arrival allows the native movement controller to turn around the car',()=>{
 const path=hostileFootPath(world,from,target,0,[car]);
 const space=createGenesisSpatial(world,()=>null);
 let position=from;
 for(const [index,point] of path.entries()){
  const radius=index===path.length-1?.55:.2;
  for(let tick=0;tick<600&&Math.hypot(position[0]-point[0],position[1]-point[1])>=radius;tick++){
   const dx=point[0]-position[0],dz=point[1]-position[1],forward=-dz,side=dx;
   const threshold=Math.max(.12,Math.max(Math.abs(forward),Math.abs(side))*(Math.sqrt(2)-1));
   const x=Math.abs(side)>threshold?Math.sign(side):0,z=Math.abs(forward)>threshold?-Math.sign(forward):0;
   const length=Math.hypot(x,z);
   assert.ok(length>0);
   position=space.footMove(position,[x/length*4.5/60,z/length*4.5/60],[.229502,24.027491],false,false);
  }
  assert.ok(Math.hypot(position[0]-point[0],position[1]-point[1])<radius);
 }
});

test('clear starts retain the conservative clearance and blocked poses are rejected',()=>{
 const start=[3,21],path=hostileFootPath(world,start,target,0,[car]);
 let previous=start;
 for(const point of path){assert.equal(legal(previous,point,.35),true);previous=point;}
 assert.throws(()=>hostileFootPath(world,[0,24],target,0,[car]),/No bounded read-only foot route/);
 assert.throws(()=>hostileFootPath(world,start,[0,24],0,[car]),/No bounded read-only foot route/);
});
