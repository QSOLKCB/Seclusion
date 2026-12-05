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

test('v7 mounted weapons accept independent keyboard, pointer, touch and controller fire in both vehicles',()=>{
 const neutral=Array(10).fill(0),shot=neutral.with(6,1);
 const pad=(...pressed)=>({index:0,id:'controller',mapping:'standard',axes:[0,0,0,0],
  buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i)}))});
 for(const mode of ['street','air']){
  const i=new Input(),command=()=>i.command(mode,true);
  i.key('KeyF',true);i.key('KeyF',false);assert.deepEqual(command(),shot);assert.deepEqual(command(),neutral);
  i.mouseButton(0,true);i.mouseButton(0,false);assert.deepEqual(command(),shot);assert.deepEqual(command(),neutral);
  i.touch(1,'fire',true);i.release(1);assert.deepEqual(command(),shot);assert.deepEqual(command(),neutral);
  i.touch(2,'fire',true);i.cancelTouch(2);assert.deepEqual(command(),neutral);
  i.touch(3,'fire',true);assert.deepEqual(command(),shot);assert.deepEqual(command(),shot);
  i.reset({keepHeld:true});i.touch(3,'fire',true);assert.deepEqual(command(),neutral);i.release(3);
  i.poll([pad()]);i.poll([pad(7)]);assert.deepEqual(command(),neutral.with(1,1));
  i.poll([pad(6)]);assert.deepEqual(command(),neutral.with(1,-1));
  i.poll([pad(7,11)]);assert.deepEqual(command(),shot.with(1,1));
  i.poll([pad(11)]);assert.deepEqual(command(),shot);assert.deepEqual(i.command(mode),neutral);
  i.poll([pad()]);i.key('KeyF',true);i.touch(4,'fire',true);i.mouseButton(0,true);
  assert.deepEqual(i.command(mode),neutral);i.reset();assert.deepEqual(command(),neutral);
 }
});

test('legacy controller profiles preserve custom assignments and gain an unused mounted fire binding',()=>{
 const legacy=JSON.parse(JSON.stringify(new Input().profile));delete legacy.buttons.mountedFire;
 delete legacy.vehicleLook;legacy.buttons.fire=11;
 const input=new Input(legacy);
 assert.equal(input.profile.vehicleLook,'steer');assert.equal(input.profile.buttons.fire,11);
 assert.equal(input.profile.buttons.mountedFire,10);assert.equal(legacy.buttons.mountedFire,undefined);
 assert.throws(()=>new Input({...input.profile,buttons:{...input.profile.buttons,mountedFire:11}}));
});
