import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Input} from '../src/city/input.js';
import {bindPointerInput} from '../src/city/pointer.js';

function surface(){
 const input=new Input(),document=new EventTarget(),window=new EventTarget(),canvas=new EventTarget(),messages=[];
 let active=true,requests=0,pauses=0;
 canvas.dataset={};canvas.requestPointerLock=()=>{requests++;};
 document.pointerLockElement=null;
 document.exitPointerLock=()=>{document.pointerLockElement=null;document.dispatchEvent(new Event('pointerlockchange'));};
 const binding=bindPointerInput({canvas,input,document,window,active:()=>active,report:m=>messages.push(m),pause:()=>{pauses++;active=false;binding.reset();input.reset({keepHeld:true});}});
 const event=(target,type,props={})=>{const e=new Event(type,{cancelable:true});for(const [k,v] of Object.entries(props))Object.defineProperty(e,k,{value:v});target.dispatchEvent(e);return e;};
 return {input,document,window,canvas,messages,binding,event,get requests(){return requests;},get pauses(){return pauses;},
  down:button=>event(window,'mousedown',{target:canvas,button}),up:button=>event(window,'mouseup',{button}),
  grant(){document.pointerLockElement=canvas;event(document,'pointerlockchange');},pause(){active=false;binding.reset();input.reset({keepHeld:true});},resume(){active=true;}};
}

test('shared mouse adapter captures without firing, admits quick/chorded clicks and clears pause inputs',()=>{
 const s=surface(),neutral=Array(10).fill(0);
 s.down(0);s.up(0);assert.equal(s.requests,1);assert.deepEqual(s.input.command('ground'),neutral);
 s.grant();assert.equal(s.canvas.dataset.captured,'true');
 s.event(s.document,'mousemove',{movementX:9,movementY:-4});assert.deepEqual(s.input.command('ground').slice(2,4),[-9,4]);
 s.down(2);s.down(0);s.up(0);assert.equal(s.input.precision,true);assert.equal(s.input.command('ground')[6],1);assert.equal(s.input.command('ground')[6],0);
 s.down(0);assert.equal(s.input.command('ground')[6],1);s.up(2);assert.equal(s.input.command('ground')[6],1);
 s.pause();assert.equal(s.document.pointerLockElement,null);assert.equal(s.input.precision,false);assert.deepEqual(s.input.command('ground'),neutral);
 s.resume();s.down(0);s.up(0);s.grant();assert.deepEqual(s.input.command('ground'),neutral);
 s.document.exitPointerLock();assert.equal(s.pauses,1);
 s.binding.dispose();
});

test('late pointer-lock grant after pause is released and disposed adapters cannot acquire',()=>{
 const s=surface();s.down(0);s.pause();s.grant();assert.equal(s.document.pointerLockElement,null);assert.equal(s.canvas.dataset.captured,'false');
 s.resume();s.down(0);assert.equal(s.requests,2);s.grant();s.binding.dispose();assert.equal(s.document.pointerLockElement,null);
 s.down(0);assert.equal(s.requests,2);assert.equal(s.input.command('ground')[6],0);
});

test('current mounted input records aim independently of steering; historical free camera remains unchanged',()=>{
 const i=new Input();i.key('KeyD',true);i.mouse(35,-12);
 const command=i.command('street',true,true);
 assert.equal(command[0],1);assert.equal(command[2],-35);assert.equal(command[3],12);assert.deepEqual(i.camera,[0,0]);
 i.reset();i.mouse(35,-12);const historical=i.command('street',true);
 assert.equal(historical[2],0);assert.equal(historical[3],0);assert.notEqual(i.camera[0],0);
});
