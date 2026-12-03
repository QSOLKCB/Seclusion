// SPDX-License-Identifier: Apache-2.0
import {SignalMission} from '../../vendor/fpsjs/modules/sdk/index.js';
import {admitPack,compilePack,boundedJSON} from './pack.js';
export const RULES='seclusion.foundry-run.v1',ENGINE='fpsjs-1.0.0/vanillajs-3.5.0',MAX_TICKS=18000,RUN_BYTES=1024*1024;
function command(input){
 if(!Array.isArray(input)||Object.getPrototypeOf(input)!==Array.prototype||input.length!==5||Reflect.ownKeys(input).length!==6)throw TypeError('Expected five inputs');
 return Array.from({length:5},(_,i)=>{const v=Object.getOwnPropertyDescriptor(input,i)?.value,max=i===2||i===3?127:1;if(!Number.isInteger(v)||v<(i===4?0:-max)||v>max)throw RangeError('Invalid input');return v===0?0:v;});
}
export class FoundryRun{
 #pack;#mission;#commands=[];
 constructor(pack){this.#pack=admitPack(pack);this.#mission=new SignalMission(compilePack(this.#pack).scene);}
 get pack(){return this.#pack;}
 get world(){return this.#mission.world;}
 get state(){return this.#mission.state;}
 step(input){const c=command(input);this.#mission.step(c);this.#commands.push(c);return this.state;}
 exportRun(){return JSON.stringify({rules:RULES,engine:ENGINE,pack:this.#pack,commands:this.#commands,result:this.state});}
}
export function verifyFoundry(text){
 const r=boundedJSON(text,RUN_BYTES),keys=['rules','engine','pack','commands','result'];
 if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||r.rules!==RULES||r.engine!==ENGINE||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS)throw TypeError('Unsupported Foundry replay');
 const run=new FoundryRun(r.pack);for(const c of r.commands)run.step(c);
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Replay result mismatch');return run.state;
}
