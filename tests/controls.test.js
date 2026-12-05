import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Input} from '../src/city/input.js';
import {orientation} from '../vendor/fpsjs/modules/sdk/index.js';
import {rotate} from '../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {shotHits} from '../src/city/combat.js';

test('mouse backlog and fractional remainder drain once, reset cancels every source',()=>{
 const i=new Input();
 for(let cycle=0;cycle<1000;cycle++){
  i.mouse(280.5,-280.5);
  assert.deepEqual([1,2,3].map(()=>i.command('ground')[2]),[-127,-127,-26]);
  i.mouse(.5,0);assert.equal(i.command('ground')[2],-1);
  i.mouse(500,500);i.touch(1,'precision',true);i.reset({keepHeld:true});
  assert.equal(i.precision,false);assert.deepEqual(i.command('ground'),Array(10).fill(0));i.release(1);
 }
});
test('free look cannot steer a vehicle, and rendered forward intersects the authoritative target',()=>{
 const i=new Input();i.mouse(30,-12);assert.deepEqual(i.command('air'),Array(10).fill(0));assert.notEqual(i.camera[0],0);
 for(const yaw of [-.9,0,.8])for(const pitch of [-.06,0,.06]){
  const d=rotate(orientation(yaw,pitch),[0,0,-1]),ref=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
  d.forEach((v,k)=>assert.ok(Math.abs(v-ref[k])<1e-9));
 }
 assert.equal(shotHits([2.6,-29],0,0,true,[0,19]),true);assert.equal(shotHits([2.6,-29],.8,0,true,[0,19]),false);
});
