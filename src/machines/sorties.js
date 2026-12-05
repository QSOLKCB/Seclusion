// SPDX-License-Identifier: Apache-2.0
import {hitDistance} from '../city/combat.js';
import {invariant} from '../city/invariants.js';

export const SORTIE_TARGETS=Object.freeze({
 road:Object.freeze({title:'Checkpoint jammer',position:Object.freeze([0,1.59,14.6])}),
 air:Object.freeze({title:'Pad interceptor',position:Object.freeze([5,10,-34])})
});
const targetState=(hp,cooldown)=>Object.freeze({hp,cooldown});
export const initialSorties=()=>Object.freeze({road:targetState(3,0),air:targetState(3,0)});

// Non-solid signal drones engage only after the player initiates the challenge.
// Terrain occludes both the player's shot and the drone's return pulse.
export function advanceSortie(before,kind,origin,shot,geometry){
 const drone=before[kind],p=SORTIE_TARGETS[kind].position;
 if(drone.hp===0)return {sorties:before,damage:0,notice:'none'};
 const clear=(direction,length)=>!geometry.boxes.some(b=>hitDistance(origin,direction,b.min,b.max,length)!==Infinity);
 let hp=drone.hp,cooldown=drone.cooldown,damage=0,notice='none';
 if(shot){
  const {yaw,pitch}=shot,cos=Math.cos(pitch),ray=[-Math.sin(yaw)*cos,Math.sin(pitch),-Math.cos(yaw)*cos];
  const reach=hitDistance(origin,ray,p.map(v=>v-.6),p.map(v=>v+.6),18);
  if(reach!==Infinity&&clear(ray,reach)){
   hp=Math.max(0,hp-shot.damage);notice=hp?'jammer-hit':'jammer-down';
   if(drone.hp===3)cooldown=60;
  }
 }
 if(hp===0)cooldown=0;
 else if(hp<3){
  if(cooldown>0)cooldown--;
  else{
   const delta=p.map((v,i)=>v-origin[i]),distance=Math.hypot(...delta);
   if(distance>0&&distance<=14&&clear(delta.map(n=>n/distance),distance)){
    cooldown=60;damage=4;notice='jammer-return';
   }
  }
 }
 invariant(Number.isInteger(hp)&&hp>=0&&hp<=drone.hp&&Number.isInteger(cooldown)&&cooldown>=0&&cooldown<=60&&(!damage||hp>0),'INV-MACHINE-SORTIE-001','Active transponder and return pulse bounds');
 const sorties=hp===drone.hp&&cooldown===drone.cooldown?before:Object.freeze({...before,[kind]:targetState(hp,cooldown)});
 return {sorties,damage,notice};
}
