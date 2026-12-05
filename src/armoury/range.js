// SPDX-License-Identifier: Apache-2.0
import {loadout,initialGear,stats,weaponTick,aimAngles,fields} from './equipment.js';
import {admitCityCommand} from '../city/state.js';
import {hitDistance} from '../city/combat.js';
import {invariant} from '../city/invariants.js';
import {hostileWeaponStats,hostileWeaponTick} from '../hostile/equipment.js';
import {FREE_CITY_MATH} from '../free-city/math.js';

export const RANGE='seclusion.signal-range.v1',RANGE_HOSTILE='seclusion.signal-range.v2',LIMIT=3600;
export const LAYOUTS=Object.freeze(['calibration','crossing']);
const bound=(n,a,b)=>Math.min(b,Math.max(a,n));
function targets(seed,layout){
 let x=seed;const random=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};
 return Object.freeze([0,1,2,3].map(i=>Object.freeze({id:i,x:i===0?0:(i-2)*2.4+(random()-.5)*.7,
  z:-3-i*(layout==='crossing'?4.1:3.2),y:i===3?2.1:1.59,phase:Math.floor(random()*120),
  moving:i===3||(layout==='crossing'&&i!==0)})));
}
export function targetCenter(target,tick){
 const wave=Math.abs(((tick+target.phase)%120)-60)/30-1;
 return [target.x+(target.moving?wave*1.4:0),target.y,target.z];
}
export class RangeRun{
 #commands=[];#state;#seed;#layout;#loadout;#targets;#spec;#rules;#rounds;#fault=null;
 constructor(config,seed=2096,layout='calibration',rules=RANGE){
  if(![RANGE,RANGE_HOSTILE].includes(rules))throw Error('Unknown range rules');this.#rules=rules;
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!LAYOUTS.includes(layout))throw Error('Unknown range seed or layout');
  this.#loadout=loadout(config);this.#spec=rules===RANGE_HOSTILE?hostileWeaponStats(this.#loadout):stats(this.#loadout);this.#rounds=rules===RANGE_HOSTILE?this.#spec.capacity+48:30;this.#seed=seed;this.#layout=layout;this.#targets=targets(seed,layout);
  this.#state=Object.freeze({tick:0,mode:'ground',position:Object.freeze([0,3]),yaw:0,pitch:0,health:100,
   gear:Object.freeze({...initialGear(),owned:Object.freeze([this.#loadout]),equipped:this.#loadout}),
   weapon:Object.freeze({mag:rules===RANGE_HOSTILE?this.#spec.capacity:6,reserve:rules===RANGE_HOSTILE?48:24,cooldown:0,shots:0}),strength:Object.freeze([1,1,2,3]),mask:0,hits:0,score:0,notice:'ready',phase:'running'});
 }
 get state(){return this.#state;} get targets(){return this.#targets;}
 get scorecard(){const s=this.state;return {frame:this.#loadout.frame,seed:this.#seed,layout:this.#layout,hits:s.hits,shots:s.weapon.shots,
  accuracy:s.weapon.shots?Math.round(s.hits*100/s.weapon.shots):0,score:s.score,ticks:s.tick,clearTicks:s.phase==='clear'?s.tick:null,
  remaining:s.weapon.mag+s.weapon.reserve,heat:s.gear.heat};}
 step(raw){
  if(this.#fault)throw this.#fault;const s=this.state;if(s.phase!=='running')throw Error('Range session ended');
  const c=admitCityCommand(raw),[side,forward,turn,look]=c;
  let yaw=this.#rules===RANGE_HOSTILE?FREE_CITY_MATH.wrap(s.yaw+turn*.004):Math.atan2(Math.sin(s.yaw+turn*.004),Math.cos(s.yaw+turn*.004)),pitch=bound(s.pitch+look*.004,-1.35,1.35);
  if(this.#rules===RANGE_HOSTILE){yaw=FREE_CITY_MATH.wrap(yaw);pitch=FREE_CITY_MATH.angle(pitch);}
  let scale=.075/Math.max(1,Math.hypot(side,forward)),x=bound(s.position[0]+(side*Math.cos(yaw)-forward*Math.sin(yaw))*scale,-5.4,5.4),
   z=bound(s.position[1]+(-side*Math.sin(yaw)-forward*Math.cos(yaw))*scale,.8,6.4);
  if(this.#rules===RANGE_HOSTILE)[x,z]=FREE_CITY_MATH.point([x,z]);
  const result=(this.#rules===RANGE_HOSTILE?hostileWeaponTick:weaponTick)(s.weapon,s.gear,{fire:c[6],reload:c[7]},this.#spec);
  let {mask,hits,score,strength}=s,notice=result.notice;const tick=s.tick+1;
  if(notice==='shot'){
   const [y,p]=aimAngles(yaw,pitch,this.#seed,result.weapon.shots,this.#spec.spread);
   const ray=[-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p)];
   let nearest=Infinity,id=-1;
   for(const target of this.targets){
    if(mask&(1<<target.id))continue;
    const [a,b,d]=targetCenter(target,tick);
    const distance=hitDistance([x,1.59,z],ray,[a-.45,b-.45,d-.12],[a+.45,b+.45,d+.12],this.#spec.range??30);
    if(distance<nearest){nearest=distance;id=target.id;}
   }
   if(id>=0){
    strength=[...strength];const lost=Math.min(strength[id],this.#spec.damage);strength[id]-=lost;hits++;score+=lost*20;
    if(strength[id]===0){mask|=1<<id;score+=80+10*id;}Object.freeze(strength);notice='target-hit';
   }
  }
  const next=Object.freeze({...s,tick,yaw,pitch,position:Object.freeze([x,z]),strength,mask,hits,score,
   weapon:Object.freeze(result.weapon),gear:result.gear,notice,phase:mask===15?'clear':tick===LIMIT?'timeout':'running'});
  try{
   invariant(next.weapon.shots+next.weapon.mag+next.weapon.reserve===this.#rounds&&hits<=next.weapon.shots,'INV-STATE-RANGE','Resource budget');
   invariant(this.targets.every(t=>Number.isInteger(strength[t.id])&&strength[t.id]>=0&&Boolean(mask&(1<<t.id))===(strength[t.id]===0))&&Number.isFinite(x+z+yaw+pitch),'INV-SPACE-RANGE','Target and camera admission');
  }catch(e){this.#fault=e;throw e;}
  this.#commands.push(c);this.#state=next;return next;
 }
 exportRun(){return JSON.stringify({rules:this.#rules,seed:this.#seed,layout:this.#layout,loadout:this.#loadout,commands:this.#commands,scorecard:this.scorecard});}
}
export function verifyRange(text){
 if(typeof text!=='string'||text.length>160000||new TextEncoder().encode(text).length>160000)throw Error('Range byte limit');
 const r=JSON.parse(text);
 if(!fields(r,['rules','seed','layout','loadout','commands','scorecard'])||![RANGE,RANGE_HOSTILE].includes(r.rules)||!Array.isArray(r.commands)||r.commands.length>LIMIT)throw Error('Invalid range replay');
 const run=new RangeRun(r.loadout,r.seed,r.layout,r.rules);
 for(const c of r.commands)run.step(c);
 if(JSON.stringify(run.scorecard)!==JSON.stringify(r.scorecard))throw Error('Range scorecard mismatch');
 return run.scorecard;
}
