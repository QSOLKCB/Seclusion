// SPDX-License-Identifier: Apache-2.0
import {CLASSES} from './catalogue.js';
export const hostileBody=(actor,index=0)=>{
 const half=CLASSES[actor.classId].half,position=actor.position;
 return {id:actor.id,position,half,group:'hostile',index,min:position.map((n,i)=>n-half[i]),max:position.map((n,i)=>n+half[i])};
};
// Dormancy suspends decisions, never physical presence or hit eligibility.
export const hostileBodies=s=>(s.hostile?.actors??[]).flatMap((a,i)=>a.hp?[hostileBody(a,i)]:[]);
