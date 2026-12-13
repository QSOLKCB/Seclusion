// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Scene} from '../vendor/three/build/three.module.min.js';
import {createCity, districtAt, DISTRICTS} from '../src/shift/world.js';
import {RIDERS, drawPortrait, waitingRiders} from '../src/shift/riders.js';
import {startNight} from '../src/shift/fares.js';

function portrait(index) {
  let pixels;
  const canvas={getContext(type){
    assert.equal(type,'2d');
    return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData({data},x,y){
        assert.deepEqual([x,y],[0,0]);
        pixels=new Uint32Array(data.buffer);
      }
    };
  }};
  drawPortrait(canvas,index);
  assert.deepEqual([canvas.width,canvas.height,pixels.length],[80,80,6400]);
  return pixels;
}

test('Each district has an adult rider, distinct dialogue and an opaque pixel portrait',()=>{
  assert.ok(Object.isFrozen(RIDERS));
  assert.equal(RIDERS.length,DISTRICTS.length);
  for(const key of ['name','job','line'])assert.equal(new Set(RIDERS.map(r=>r[key])).size,16);
  const faces=new Set();
  for(const [i,r] of RIDERS.entries()){
    assert.ok(Object.isFrozen(r) && r.age>=18 && r.job && r.name && r.line && r.line.length<=48);
    const pixels=portrait(i), bytes=new Uint8Array(pixels.buffer);
    assert.ok(pixels.every((color,j)=>bytes[j*4+3]===255));
    for(let y=0;y<80;y+=2)for(let x=0;x<80;x+=2){
      const n=y*80+x;
      assert.ok(pixels[n]===pixels[n+1] && pixels[n]===pixels[n+80] && pixels[n]===pixels[n+81]);
    }
    assert.ok(new Set(pixels).size>=12);
    const center=[];
    for(let y=22;y<54;y+=2)center.push(...pixels.slice(y*80+20,y*80+60));
    faces.add(center.join(','));
  }
  assert.equal(faces.size,16);
  for(const i of [-1,16,1.5,'0',null])assert.throws(()=>portrait(i),RangeError);
});

test('Waving riders match their portraits at every pickup, outside the ring and traffic lanes',()=>{
  for(const seed of [0,2096,0xffffffff]){
    const scene=new Scene(),world=createCity(seed), update=waitingRiders(scene,world);
    const offers=world.stops.map(({position},pickup)=>({pickup,rider:districtAt(position)}));
    for(const [i,{rider}] of offers.entries()){
      update({tick:0,carrying:false,offers:[0,1,2].map(j=>offers[(i+j)%offers.length])});
      const person=scene.children[0],{x,z}=person.position,[a,b]=world.stops[i].position;
      const d=Math.hypot(x-a,z-b);
      assert.ok(person.visible && person.scale.y>=2.2 && d>15 && d<18);
      assert.ok(world.clearGround([x,z],[x,z],1));
      assert.ok(world.axes.every(axis=>Math.abs(axis-x)>9 && Math.abs(axis-z)>9));
      const {width,height,data}=person.material.map.image, pixels=new Uint32Array(data.buffer);
      const street=(x,y,frame)=>pixels[(height-1-y)*width+x+frame*width/2];
      const face=portrait(rider);
      for(const frame of [0,1]){
        assert.ok(street(frame?59:72,8,frame));
        assert.equal(street(frame?72:59,8,frame),0);
        for(let y=14;y<24;y++)for(let x=14;x<26;x++){
          assert.equal(street(x+16,y+16,frame),face[y*160+x*2]);
        }
      }
    }
  }
});

test('Boarding and legacy shifts hide the figures. Repeated pickups reuse all scene resources',()=>{
  const world=createCity(),scene=new Scene(),update=waitingRiders(scene,world);
  const state=Object.freeze({...startNight(world),carrying:false,tick:0});
  const actors=scene.children.slice();
  assert.equal(actors.length,3);
  update({tick:0,carrying:false});
  assert.ok(actors.every(p=>p.isSprite && !p.visible));
  update(state);
  const maps=actors.map(p=>p.material.map),versions=maps.map(m=>m.version);
  assert.equal(new Set(maps).size,3);
  for(let i=0;i<1000;i++){
    update({...state,tick:i*18});
    assert.ok(actors.every((p,j)=>p.visible && scene.children[j]===p && p.material.map===maps[j] &&
      maps[j].version===versions[j] && maps[j].offset.x===((i+j)%2)*.5));
    update({...state,carrying:true,tick:i*18+1});
    assert.ok(actors.every(p=>!p.visible));
  }
  update({...state,offers:state.offers.slice().reverse()});
  assert.deepEqual(maps.map(m=>m.version),[versions[0]+1,versions[1],versions[2]+1]);
  update({tick:0,carrying:false});
  assert.ok(actors.every(p=>!p.visible));
  assert.equal(scene.children.length,3);
});
