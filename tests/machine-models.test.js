import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {machineModel,sortieModel} from '../src/machines/models.js';
import {admitBuild,defaultBuild} from '../src/machines/domain.js';
import {SORTIE_TARGETS} from '../src/machines/sorties.js';
import {machineNavigation} from '../src/machines/instruments.js';
import {RigidMesh} from '../src/city/rigid-mesh.js';

test('Dray and Tern fitted geometry, paint and signal silhouettes respect collision extents',()=>{
  for(const [frame,radius,height] of [['dray',2,1.8],['tern',1.45,.55]]){
    const defaults=defaultBuild(frame),a=machineModel(defaults),b=machineModel(admitBuild({...defaults,paint:'flare'}));
    assert.equal(a.length,b.length);
    for(let i=0;i<a.length;i+=6)assert.deepEqual(a.slice(i,i+3),b.slice(i,i+3));
    assert.notDeepEqual(a,b);
    const fitted=machineModel(admitBuild({...defaults,cargo:'rack',hull:'plated'}));
    assert.ok(fitted.length>a.length && fitted.length%18===0);
    for(let i=0;i<fitted.length;i+=6){
      assert.ok(Math.hypot(fitted[i],fitted[i+2])<=radius && Math.abs(fitted[i+1])<=height);
    }
  }
  for(const kind of ['road','air']){
    const mesh=sortieModel(kind);
    for(let i=0;i<mesh.length;i+=6)assert.ok(mesh.slice(i,i+3).every(x=>Number.isFinite(x)&&Math.abs(x)<=.6));
  }
  assert.notDeepEqual(sortieModel('road'),sortieModel('air'));
});

test('a model replacement invalidates retained pose without adding a buffer',()=>{
  const model=machineModel(defaultBuild('courier')),fitted=machineModel(defaultBuild('dray'));
  let buffers=0,uploaded=null,updates=0,draws=0;
  const renderer={mesh(){return ++buffers;},update(mesh,verts){assert.equal(mesh,1);updates++;uploaded=verts;},draw(){draws++;}};
  const slot=new RigidMesh(renderer,model,{retain:true});
  slot.draw(0,0,0,0);slot.draw(0,0,0,0);assert.equal(updates,1);
  slot.replaceModel(fitted);slot.draw(0,0,0,0);assert.equal(updates,2);
  assert.deepEqual(uploaded,Float32Array.from(fitted));assert.equal(buffers,1);assert.equal(draws,3);
});

test('cockpit uses the live target for its domain and retires defeated sortie markers',()=>{
  const position=d=>[d.position[0],d.position[2]];
  const s={mode:'street',freeCity:{contracts:[]},sorties:{road:{hp:3},air:{hp:3}}};
  assert.deepEqual(machineNavigation(s).position,position(SORTIE_TARGETS.road));
  assert.deepEqual(machineNavigation({...s,mode:'air'}).position,position(SORTIE_TARGETS.air));
  s.sorties.road.hp=0;assert.equal(machineNavigation(s).label,'Garage 09');
});
