// SPDX-License-Identifier: Apache-2.0
import {hitDistance} from '../city/combat.js';
import {aimAngles} from '../armoury/equipment.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {OPPONENT_HALF} from './opponent-bodies.js';
import {solidOpponentPosition} from './solid-opposition.js';

const rules=Object.freeze({
 sentry:{period:0,height:1.1,half:OPPONENT_HALF.sentry,range:9,delay:90,damage:5,label:'Interlock sentry'},
 patrol:{period:240,height:1.15,half:OPPONENT_HALF.patrol,range:12,delay:75,damage:4,label:'Yard patrol'},
 interceptor:{period:300,height:8,half:OPPONENT_HALF.interceptor,range:16,delay:90,damage:6,label:'Carrier interceptor'},
});
export const encounterLabel=kind=>rules[kind].label;
function pose(kind,target,age){
 const spec=rules[kind],t=spec.period?((age%spec.period)/spec.period):0;
 const offset=spec.period?(1-Math.abs(((t+.25)%1)*4-2))*1.5:0;
 return Object.freeze([math.scalar(target.position[0]+offset),spec.height,target.position[1]]);
}
export function spawnOpponent(node,target,kind){
 return Object.freeze({node:node.id,kind,position:pose(kind,target,0),age:0,hp:node.hits,cooldown:rules[kind].delay});
}
function unblocked(origin,ray,length,s,world){
 if(world.boxes.some(b=>hitDistance(origin,ray,b.min,b.max,length)!==Infinity))return false;
 for(const kind of ['road','air']){
  if(s.mode===kind)continue;
  const m=s[kind],[x,z]=m.position,r=kind==='road'?2:1.45;
  const bottom=kind==='road'?0:m.altitude-.55,top=kind==='road'?1.47:m.altitude+.55;
  if(hitDistance(origin,ray,[x-r,bottom,z-r],[x+r,top,z+r],length)!==Infinity)return false;
 }
 return true;
}
// Only the active typed objective owns an opponent. Sight, hitbox and display
// all use its new swept, admitted pose, including the airborne target's height.
export function stepOpponent(s,site,world,shot,spec,profiles,compiled=null){
 const a=s.actor,kind=a.kind,rule=rules[kind],age=a.age+1;
 const desired=pose(kind,site,age),pos=compiled?solidOpponentPosition(a,desired,s,compiled):desired;
 const eye=[s.position[0],s.mode==='air'?s.air.altitude:1.59,s.position[1]];
 let hp=a.hp,cooldown=Math.max(0,a.cooldown-1),notice=s.notice;
 if(shot&&(kind!=='interceptor'||s.mode==='air')){
  const mounted=compiled&&s.mode!=='ground'?s.mounted[s.mode]:null;
  const [yaw,pitch]=aimAngles(s.yaw+(mounted?.yaw??0),mounted?.pitch??s.pitch,2096,mounted?.shots??s.weapon.shots,spec.spread),cos=Math.cos(pitch);
  const ray=[-Math.sin(yaw)*cos,Math.sin(pitch),-Math.cos(yaw)*cos];
  const d=hitDistance(eye,ray,pos.map((v,i)=>v-rule.half[i]),pos.map((v,i)=>v+rule.half[i]),mounted?36:18);
  if(d!==Infinity&&unblocked(eye,ray,d,s,world)){hp=Math.max(0,hp-spec.damage);notice=rule.label+(hp?' hit.':' offline.');}
 }
 if(hp&&cooldown===0&&(kind!=='interceptor'||s.mode==='air')){
  const delta=eye.map((v,i)=>v-pos[i]),distance=Math.hypot(...delta);
  if(distance>(compiled?1.2:0)&&distance<=rule.range&&unblocked(pos,delta.map(v=>v/distance),distance,s,world)){
   cooldown=rule.delay;notice=rule.label+' emitted a return pulse.';
   if(s.mode==='ground')s.health=Math.max(0,s.health-rule.damage);
   else{
    const m=s[s.mode],hull=Math.max(0,m.hull-Math.ceil(rule.damage*profiles[s.mode].impactScale));
    s[s.mode]={...m,hull,speed:hull?m.speed:0};
   }
  }
 }
 s.notice=notice;s.actor=Object.freeze({...a,age,position:pos,hp,cooldown});return hp===0;
}
