// SPDX-License-Identifier: Apache-2.0
import {compileScene,SDK_VERSION} from '../vendor/fpsjs/modules/sdk/index.js';
import {scene} from './scene.js';
export const RULES='seclusion.foundation.v1', MAX_TICKS=18000, MAX_BYTES=1024*1024;
export const CONTENT='garage-09.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
if(SDK_VERSION!=='1.0.0')throw Error('Unexpected FPSJS SDK');
const world=compileScene(scene);
if(!world.floor.route(scene.spawn,scene.relays[0]).length||!world.floor.route(scene.relays[0],scene.exit).length)throw Error('Unreachable foundation objectives');
const rng=s=>(Math.imul(s,1664525)+1013904223)>>>0;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function command(c){
 if(!Array.isArray(c)||c.length!==5||Object.keys(c).length!==5)throw TypeError('Expected five inputs');
 const copy=[];for(let i=0;i<5;i++){const n=Object.getOwnPropertyDescriptor(c,i)?.value;const max=i===2||i===3?127:1;if(!Number.isInteger(n)||n<(i===4?0:-max)||n>max)throw RangeError('Invalid tick input');copy.push(n===0?0:n);}return copy;
}
function snapshot(s){return Object.freeze({...s,position:Object.freeze([...s.position]),inventory:Object.freeze([...s.inventory])});}
export class Foundation {
 #state;#commands=[];#seed;
 constructor(seed=2096){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError('Invalid seed');
  this.#seed=seed;const next=rng(seed);
  this.#state=snapshot({tick:0,mode:'ground',district:'garage-09',player:'courier-01',position:scene.spawn,yaw:scene.yaw,pitch:0,health:100,credits:0,inventory:[],rng:next,dispatch:next%10000,phase:'recover'});
 }
 get state(){return this.#state;}
 get world(){return world;}
 // Other gameplay domains are deliberately unavailable at this milestone.
 requestMode(mode){if(mode!=='ground')throw RangeError('Mode unavailable in SEC-001');return this.#state;}
 step(input){
  const s=this.#state;if(s.phase==='complete'||s.phase==='timeout')throw Error('Run ended');
  const c=command(input),[side,forward,turn,look,use]=c;
  const yaw=turn?Math.atan2(Math.sin(s.yaw+turn*.004),Math.cos(s.yaw+turn*.004)):s.yaw;
  const pitch=Math.max(-1.35,Math.min(1.35,s.pitch+look*.004));
  let position=s.position,inventory=s.inventory,phase=s.phase;
  if(side||forward){const rate=4.5/60/Math.hypot(side,forward),sin=Math.sin(yaw),cos=Math.cos(yaw);position=world.floor.move(position,[(side*cos-forward*sin)*rate,(-side*sin-forward*cos)*rate]);}
  const inReach=p=>Math.hypot(position[0]-p[0],position[1]-p[1])<=1.55&&world.floor.clear(position,p);
  if(use&&phase==='recover'&&inReach(scene.relays[0])){inventory=['dispatch-token'];phase='extract';}
  else if(use&&phase==='extract'&&inReach(scene.exit))phase='complete';
  const tick=s.tick+1;if(tick===MAX_TICKS&&phase!=='complete')phase='timeout';
  const next=snapshot({...s,tick,position,yaw,pitch,inventory,phase});this.#commands.push(c);this.#state=next;return next;
 }
 exportRun(){return JSON.stringify({rules:RULES,engine:ENGINE,content:CONTENT,seed:this.#seed,commands:this.#commands,result:this.#state});}
}
export function verifyRun(text){
 if(typeof text!=='string'||text.length>MAX_BYTES||new TextEncoder().encode(text).length>MAX_BYTES)throw RangeError('Replay byte limit');
 const r=JSON.parse(text);if(!exact(r,['rules','engine','content','seed','commands','result'])||r.rules!==RULES||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS)throw TypeError('Unsupported replay');
 const run=new Foundation(r.seed);for(const c of r.commands)run.step(c);
 // Compare the entire canonical recorded state, not merely the final objective.
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Replay state mismatch');return run.state;
}
