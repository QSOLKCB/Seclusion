// SPDX-License-Identifier: Apache-2.0
import {fields,loadout,identity} from '../armoury/equipment.js';
import {rows,identifier,integer} from './chapter-data.js';
import {ENCOUNTER_KINDS} from './encounter-bindings.js';
import {GRID_PI} from '../free-city/math.js';

export const LINKED_RULES='seclusion.long-night-chapter.v1', LINKED_SEGMENTS=8;
export const SOLID_LINKED_RULES='seclusion.long-night-chapter.v2';
export function admitMounted(raw){
 if(!fields(raw,['road','air']))throw Error('Invalid mounted ownership');
 const result={};
 for(const kind of ['road','air']){
  const w=raw[kind];
  if(!fields(w,['mag','reserve','shots','cooldown','reloadLeft','heat','yaw','pitch','granted']))throw Error('Invalid mounted resource record');
  for(const [key,max] of [['mag',12],['reserve',96],['shots',Number.MAX_SAFE_INTEGER-200000],['granted',Number.MAX_SAFE_INTEGER-200000],['cooldown',10],['reloadLeft',36],['heat',100]])integer(w[key],0,max,'Mounted '+key);
  if(w.mag+w.reserve+w.shots!==w.granted||!Number.isFinite(w.yaw)||Math.abs(w.yaw)>GRID_PI||!Number.isFinite(w.pitch)||Math.abs(w.pitch)>1.35)throw Error('Invalid mounted ammunition or aim');
  result[kind]=Object.freeze({...w});
 }
 return Object.freeze(result);
}
export function admitCarry(raw,equipped,solid=false){
 if(!fields(raw,['health','roadHull','airHull','credits','weapon','gear',...(solid?['mounted']:[])])||
  !fields(raw.weapon,['mag','reserve','cooldown','shots'])||!fields(raw.gear,['owned','equipped','heat','reloadLeft','reloadDuration']))throw Error('Invalid chapter carry packet');
 const g=raw.gear,w=raw.weapon,owned=Object.freeze(rows(g.owned,32,'Owned equipment',1).map(loadout));
 const current=loadout(g.equipped),ids=owned.map(identity);
 if(new Set(ids).size!==ids.length||!ids.includes(identity(current))||identity(current)!==identity(equipped))throw Error('Carried equipment does not match the selected loadout');
 const n=(v,max)=>integer(v,0,max,'Carried resource');
 const duration=n(g.reloadDuration,60);
 return Object.freeze({credits:n(raw.credits,Number.MAX_SAFE_INTEGER-10000),health:n(raw.health,100),roadHull:n(raw.roadHull,100),airHull:n(raw.airHull,100),
  weapon:Object.freeze({mag:n(w.mag,6),reserve:n(w.reserve,solid?96:24),cooldown:n(w.cooldown,60),shots:n(w.shots,Number.MAX_SAFE_INTEGER-200000)}),
  ...(solid?{mounted:admitMounted(raw.mounted)}:{}),
  gear:Object.freeze({owned,equipped:current,reloadLeft:n(g.reloadLeft,duration),reloadDuration:duration,heat:n(g.heat,100)})});
}
export function admitLink(raw,compiled,equipped,solid=false){
 if(!fields(raw,['operationId','districts','carry','encounters']))throw TypeError('Invalid linked operation fields');
 const expected=new Set(compiled.chapter.nodes.filter(n=>n.op==='defeat').map(n=>n.id));
 const encounters=rows(raw.encounters,64,'Encounter bindings').map(row=>{
  if(!fields(row,['node','kind'])||!ENCOUNTER_KINDS.includes(row.kind)||!expected.delete(row.node))throw Error('Incorrect encounter binding');
  const site=compiled.sites[compiled.nodes[row.node].site],[x,z]=site.position;
  const span=row.kind==='sentry'?0:1.5;
  const clear=row.kind==='interceptor'?compiled.geometry.clearAir([x-span,8,z],[x+span,8,z]):
   compiled.geometry.clearGround([x-span,z],[x+span,z],.45);
  if(!clear)throw Error('Authored encounter lane is obstructed: '+site.id);
  return Object.freeze({node:row.node,kind:row.kind});
 }).sort((a,b)=>a.node<b.node?-1:1);
 if(expected.size)throw Error('Missing typed encounter');
 return Object.freeze({operationId:identifier(raw.operationId),districts:Object.freeze([...raw.districts].sort()),carry:admitCarry(raw.carry,equipped,solid),encounters:Object.freeze(encounters)});
}
