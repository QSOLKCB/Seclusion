// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/build/three.module.min.js';
import {effects} from '../src/shift/destruction.js';
import {makeCar} from '../src/shift/vehicles.js';

const blast=(model,variant=0,x=3)=>Object.freeze({
  kind:'blast',model,variant,position:Object.freeze([x,-20]),tick:10,yaw:1.12,speed:21
});
const shot=Object.freeze({kind:'shot',from:[0,0],position:[6,-32],tick:10});
const frame=(tick,...events)=>Object.freeze({tick,effects:Object.freeze(events)});
const visible=scene=>scene.children.filter(m=>m.visible);
function snapshot(scene) {
  return visible(scene).map(m=>[m.name,m.instanceMatrix.array.slice(0,16*m.count),
    m.instanceColor.array.slice(0,3*m.count)]);
}

test('All seven original shells separate into ten pieces and stay above road height for 120 ticks',()=>{
  const scene=new T.Scene(), draw=effects(scene);
  const events=['traffic','traffic','traffic','traffic','cab','ram','gunner']
    .map((model,i)=>blast(model,i<4?i:0));
  draw(frame(10,...events));
  for(const {model,variant} of events) {
    const parts=visible(scene).filter(m=>m.name.startsWith('wreck-'+model+'-'+variant+'-'));
    assert.equal(parts.length,10);
    const car=makeCar(model,variant);
    const count=(sum,m)=>sum+m.geometry.attributes.position.count;
    assert.equal(parts.reduce(count,0),car.children.reduce(count,0));
    for(const m of car.children){m.material.dispose();m.geometry.dispose();}
  }
  const chunks=visible(scene).filter(m=>m.name.startsWith('wreck-'));
  const mat=new T.Matrix4(), point=new T.Vector3(), tyre=[];
  for(let age=0;age<120;age++) {
    draw(frame(10+age,...events));
    let bottom=Infinity;
    for(const m of chunks) {
      const p=m.geometry.attributes.position;
      m.getMatrixAt(0,mat);
      if(m.name==='wreck-cab-0-6')tyre.push(mat.elements[13]);
      for(let i=0;i<p.count;i++)
        bottom=Math.min(bottom,point.fromBufferAttribute(p,i).applyMatrix4(mat).y);
    }
    assert.ok(bottom>=.04 && Number.isFinite(bottom));
  }
  assert.ok(tyre[30]>tyre[0]+.5);
  assert.ok(tyre.some((y,i)=>i>55 && y>tyre[i-1] && y>tyre[i+1]),'rebound after touchdown');
  draw(frame(130,...events));
  assert.equal(visible(scene).length,0);
});

test('A later seek reproduces identical debris, and 1,000 redraws retain the same bounded pools',()=>{
  const scene=new T.Scene(),draw=effects(scene);
  const pools=scene.children.map(m=>[m,m.instanceMatrix,m.instanceColor]);
  const burst=frame(15,blast('gunner'),shot);
  draw(burst);
  const first=snapshot(scene);
  assert.equal(scene.getObjectByName('flame').count,14);
  draw(frame(65,blast('gunner')));
  assert.equal(scene.getObjectByName('flame').count,0);
  assert.ok(scene.getObjectByName('smoke').count>0);
  const pile=frame(12,...Array.from({length:32},(_,i)=>blast('traffic',0,i*10)));
  draw(pile);
  const pan=scene.getObjectByName('wreck-traffic-0-0');
  assert.equal(pan.count,8);
  assert.ok(pan.instanceMatrix.array[12]>300,'newest wreck retained');
  for(let i=0;i<1000;i++)draw(frame(10+i%121,blast('ram'),shot));
  assert.equal(scene.children.length,pools.length);
  for(const [i,[mesh,matrices,colors]] of pools.entries()){
    assert.equal(scene.children[i],mesh);
    assert.equal(mesh.instanceMatrix,matrices);
    assert.equal(mesh.instanceColor,colors);
    assert.ok(mesh.count<=matrices.count);
  }
  draw(burst);
  assert.deepEqual(snapshot(scene),first);
  draw(frame(8,shot,blast('cab')));
  assert.equal(visible(scene).length,0);
});

test('Pulse, Arc, Nova and incoming shots have distinct finite traces and support legacy events',()=>{
  const scene=new T.Scene(),draw=effects(scene);
  const rays=scene.getObjectByName('rays'), colors=new Set();
  for(const [weapon,count] of [['pulse',1],['arc',7],['nova',1],['incoming',1]]){
    const event=weapon==='incoming'?{...shot,kind:'incoming'}:{...shot,weapon};
    draw(frame(11,event));
    assert.equal(rays.count,count);
    assert.ok(rays.instanceMatrix.array.every(Number.isFinite));
    colors.add(rays.instanceColor.array.slice(0,3).join(','));
    assert.equal(scene.getObjectByName('rings').count,weapon==='nova'?3:0);
    draw(frame(weapon==='nova'?19:15,event));
    assert.equal(visible(scene).length,0);
  }
  assert.equal(colors.size,4);
  draw(frame(11,{...shot,from:shot.position}));
  assert.equal(rays.count,0);
  const legacy={kind:'blast',position:shot.position,tick:10};
  draw(frame(10,legacy,shot));
  assert.equal(rays.count,1);
  assert.ok(scene.getObjectByName('sparks').count>0);
  draw(frame(40,legacy,shot));
  assert.equal(visible(scene).length,0);
});

test('Reduced motion suppresses flashes and tumbling without hiding a trace or the wreck',()=>{
  const scene=new T.Scene(),query={matches:true};
  const original=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
  try {
    globalThis.matchMedia=()=>query;
    const draw=effects(scene), event=blast('ram');
    draw(frame(10,event,{...shot,weapon:'arc'}));
    assert.equal(scene.getObjectByName('rays').count,1);
    for(const name of ['flame','bloom','halos','sparks','smoke','wake'])
      assert.equal(scene.getObjectByName(name).count,0);
    const roof=scene.getObjectByName('wreck-ram-0-1');
    assert.equal(roof.count,1);
    const first=roof.instanceMatrix.array.slice();
    draw(frame(33,event));
    assert.deepEqual(roof.instanceMatrix.array,first);
    query.matches=false;
    draw(frame(33,event));
    assert.notDeepEqual(roof.instanceMatrix.array,first);
    assert.ok(scene.getObjectByName('smoke').count>0);
  } finally {
    if(original)Object.defineProperty(globalThis,'matchMedia',original);
    else delete globalThis.matchMedia;
  }
});
