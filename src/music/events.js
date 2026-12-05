// SPDX-License-Identifier: Apache-2.0
import {TRACKS} from './score.js';
export function trackFor(s){
 if(s.mode==='air')return 'air';
 if(s.mode==='street')return 'street';
 if(s.story.connected||s.story.decoded&&!s.story.ending)return 'deck';
 if(s.annex.doorOpen&&s.annex.guardHP>0&&s.position[1]<-25)return 'annex';
 return 'garage';
}
export function planTick(before,after){
 const track=trackFor(after),effects=[];
 if(after.hostile){
  if(after.weapon.shots>before.weapon.shots)effects.push('shot-'+after.gear.equipped.frame);
  for(const [kind,w] of Object.entries(after.playability.mounted))if(w.shots>before.playability.mounted[kind].shots)effects.push('shot-'+after.hostile.rigs[kind]);
 }else if(after.weapon.shots>before.weapon.shots||Object.entries(after.playability?.mounted??{}).some(([k,w])=>w.shots>(before.playability?.mounted[k]?.shots??w.shots)))effects.push('shot');
 if(after.notice==='jammer-hit'||after.notice==='jammer-down'||after.annex.guardHP<before.annex.guardHP||after.patrols?.some((p,i)=>p.hp<before.patrols?.[i]?.hp)||after.encounters?.some((p,i)=>p.id!=='escort-hauler'&&p.hp<before.encounters?.[i]?.hp))effects.push('hit');
 if(after.hostile){
  if(after.hostile.actors.some(a=>a.hp<(before.hostile?.actors.find(b=>b.id===a.id)?.hp??a.hp))&&!effects.includes('hit'))effects.push('hit');
  if(after.hostile.kills>(before.hostile?.kills??after.hostile.kills))effects.push('hostile-down');
  if(after.hostile.collected.length>(before.hostile?.collected.length??after.hostile.collected.length))effects.push('supply-take');
  if(after.hostile.mission.stage!==before.hostile.mission.stage||after.hostile.mission.branch!==before.hostile.mission.branch)effects.push('mission');
 }
 if(after.health<before.health)effects.push('hurt');
 if(after.weapon.mag>before.weapon.mag&&after.weapon.reserve<before.weapon.reserve||Object.entries(after.playability?.mounted??{}).some(([k,w])=>w.mag>(before.playability?.mounted[k]?.mag??w.mag)&&w.reserve<before.playability.mounted[k].reserve)||after.playability&&after.notice==='reload-start')effects.push('reload');
 if(after.playability&&after.playability.collected.length>before.playability.collected.length||after.genesis&&after.genesis.collected.length>before.genesis.collected.length)effects.push('trade');
 if(after.playability&&['empty','no-reserve','cooling'].includes(after.notice)&&before.notice!==after.notice)effects.push('error');
 if(after.annex.doorOpen&&!before.annex.doorOpen)effects.push('door');
 if(after.vehicle.hull<before.vehicle.hull||after.aircraft.hull<before.aircraft.hull)effects.push('impact');
 if(after.mode!==before.mode||after.genesis&&after.genesis.layer!==before.genesis.layer)effects.push('transfer');
 if(after.genesis&&(after.genesis.operation!==before.genesis.operation||after.genesis.stage!==before.genesis.stage)||after.story.logs!==before.story.logs||after.story.decoded&&!before.story.decoded||after.story.ending!==before.story.ending||after.mission.status==='delivered'&&before.mission.status!=='delivered'||after.aircraft.mission!==before.aircraft.mission||after.freeCity?.contracts.some((c,i)=>c.status!==before.freeCity?.contracts[i]?.status||c.stage!==before.freeCity?.contracts[i]?.stage))effects.push('mission');
 if(after.economy.earned!==before.economy.earned||after.economy.spent!==before.economy.spent)effects.push('trade');
 if(after.story.failures>before.story.failures)effects.push('error');
 else if(after.story.progress>before.story.progress)effects.push('carrier');
 if(after.mode==='ground'&&before.mode==='ground'&&after.tick%16===0&&Math.hypot(after.position[0]-before.position[0],after.position[1]-before.position[1])>.001)effects.push('step');
 if(after.phase!=='running'&&before.phase==='running'&&(!after.freeCity||['dead','crashed'].includes(after.phase)))effects.push('death');
 const engine=after.mode==='ground'?null:after.mode;
 const speed=engine==='air'?Math.abs(after.aircraft.speed):engine==='street'?Math.abs(after.vehicle.speed):0;
 let rate=engine==='air'?1+speed/36:.75+speed/12;
 if(after.machines&&engine){
  const frame=after.machines.active[engine==='air'?'air':'road'];
  const {power}=after.machines.assets[frame].equipped;
  if(frame==='dray')rate*=.84;
  if(frame==='tern')rate*=1.13;
  if(power!=='stock')rate*=1.06;
 }
 return Object.freeze({track,offsetTicks:after.tick%TRACKS[track].loopTicks,effects:Object.freeze(after.hostile?[...new Set(effects)]:effects),engine,rate});
}
