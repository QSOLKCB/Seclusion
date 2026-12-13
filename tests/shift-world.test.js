// SPDX-License-Identifier: Apache-2.0
import {directions} from '../src/shift/map.js';
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {createCity, districtAt, width, BELT, BELT_WIDTH} from '../src/shift/world.js';

test('Open Streets has 34 through roads, accessible at full car width along both lanes', () => {
  for (const seed of [0,2096,4021,8192,0xffffffff]) {
    const {axes, stops, clearGround, boxes} = createCity(seed);
    assert.equal(axes.length,17);
    assert.deepEqual([axes[0],axes.at(-1)],[-1984,1984]);
    assert.equal(new Set(stops.map(s=>districtAt(s.position))).size,16);
    for (const [i,v] of axes.entries()) {
      if (i) assert.ok(v-axes[i-1] >= 176 && v-axes[i-1] <= 320);
      for (const offset of [0,5,-5]) {
        assert.ok(clearGround([v+offset,-1984],[v+offset,1984],2));
        assert.ok(clearGround([-1984,v+offset],[1984,v+offset],2));
      }
      for (const {min,max,style} of boxes) {
        if (style===-1) continue;
        for (const k of [0,2]) assert.ok(min[k] >= v+width(i)/2 || max[k] <= v-width(i)/2);
      }
    }
    for (const [i,p] of BELT.entries()) {
      const q=BELT[(i+1)%4], length=Math.hypot(p[0]-q[0],p[1]-q[1]);
      for(const side of [-1,0,1]){
        const shift=([x,z])=>[x+side*(q[1]-p[1])*BELT_WIDTH/(2*length),
          z-side*(q[0]-p[0])*BELT_WIDTH/(2*length)];
        assert.ok(clearGround(shift(p),shift(q),2));
      }
    }
    for (const {position:[x,z]} of stops) {
      assert.ok(axes.includes(x) && clearGround([x,0],[x,z],2));
    }
    assert.ok(!clearGround([0,-1984],[0,-2045],2));
    assert.ok(!clearGround([0,0],[2048,0],2));
    const {center:[x,,z],size:[w]} = boxes[0];
    assert.ok(!clearGround([x-w/2-5,z],[x+w/2+5,z],2));
    assert.ok(!clearGround([x,z],[x,z],2));
  }
});

test('City construction is seeded, owned and rejects out-of-range seeds', () => {
  const a=createCity();
  assert.deepEqual(a.boxes,createCity(2096).boxes);
  assert.notDeepEqual(a.boxes[0],createCity(4021).boxes[0]);
  assert.throws(()=>{ a.boxes[0].min[0]=0; });
  assert.throws(()=>{ a.stops[0].position[0]=0; });
  for (const seed of [null,'0',-1,2**32,1.2,NaN]) assert.throws(()=>createCity(seed));
});

test('The pickup on the next parallel street needs a clear two-turn detour',()=>{
  const world=createCity(), position=[240,-65];
  const {stop,route}=directions(world,{vehicle:{position,yaw:0},target:0});
  assert.equal(world.clearGround(position,stop.position,2),false);
  assert.ok(route.length>=4);
  assert.deepEqual(route.at(-1),stop.position);
  for(let i=1;i<route.length;i++)assert.ok(world.clearGround(route[i-1],route[i],2));
});

test('Guide away from a nearly tangent refinery wall toward the centre of the road',()=>{
  const world=createCity(2098), position=[-1486.50008,1650.945717];
  const {route}=directions(world,{vehicle:{position,yaw:-3.129372733},target:19});
  assert.deepEqual(route[1],[-1504,1756]);
  assert.ok(world.clearGround(position,route[1],2));
});
