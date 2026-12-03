import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {starterPack,CELL} from '../src/foundry/pack.js';
import {roadVertices,createRoadMesh,drawFoundry} from '../src/foundry/render.js';
import {trialSize,sizeTrialCanvas} from '../src/lab/trial-size.js';
test('Foundry roads retain original world-space box bounds and draw order',()=>{
 const pack=starterPack(),data=roadVertices(pack);
 assert.equal(data.length,pack.roads.length*36*6);
 for(const [i,r] of pack.roads.entries()){
  const block=data.slice(i*216,(i+1)*216);
  for(const [axis,lo,hi] of [[0,r.x*CELL,(r.x+r.w)*CELL],[1,0,.01],[2,r.z*CELL,(r.z+r.h)*CELL]]){
   const values=block.filter((_,j)=>j%6===axis);
   assert.equal(Math.min(...values),lo);assert.equal(Math.max(...values),hi);
  }
 }
 const calls=[],mesh={count:data.length/6},view={renderer:{mesh(v){assert.deepEqual(v,data);calls.push('mesh');return mesh;},draw(m){assert.equal(m,mesh);calls.push('road');}},setRelays(m){assert.equal(m,1);calls.push('relays');},draw(p,q,mode){assert.deepEqual(p,[15,1.59,41]);assert.equal(mode,'mesh');calls.push('world');}};
 const road=createRoadMesh(view,pack);drawFoundry(view,road,{mask:1,position:[15,41],yaw:0,pitch:0});
 assert.deepEqual(calls,['mesh','relays','world','road']);
});
test('trial sizing matches pinned renderer floor for fractional and capped DPR',()=>{
 for(const width of [960,1920])for(const dpr of [.5,1,1.1,1.25,1.333333333,1.5,1.75,2,2.5,3]){
  const s=trialSize(width,dpr);
  assert.equal(Math.floor(s.cssWidth*Math.min(dpr,2)),width);
  assert.equal(Math.floor(s.cssHeight*Math.min(dpr,2)),width*9/16);
  const canvas={style:{},getBoundingClientRect(){return {width:parseFloat(this.style.width),height:parseFloat(this.style.height)};}};
  assert.deepEqual(sizeTrialCanvas(canvas,width,dpr),s);
 }
 assert.throws(()=>trialSize(960,NaN));assert.throws(()=>trialSize(960,0));assert.throws(()=>trialSize(100,2));
 assert.throws(()=>sizeTrialCanvas({style:{},getBoundingClientRect:()=>({width:100,height:100})},960,2),/CSS layout/);
});
