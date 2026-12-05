// SPDX-License-Identifier: Apache-2.0
// Presentation and quoted commands only. All admission stays in Seclusion.
import {HOSTILE_ACTION_FORMAT,hostileQuote} from './actions.js';
import {MOUNTED_PROFILES,hostileWeaponStats,mountedProfile} from './equipment.js';
import {weaponStatus} from '../playability/resources.js';
export function combatReadiness(s,current=Boolean(s.hostile)){
 if(!current)return weaponStatus(s);
 const mounted=s.mode!=='ground',kind=s.mode==='air'?'air':'road',w=mounted?s.playability.mounted[kind]:s.weapon,g=mounted?w:s.gear;
 if(s.phase!=='running'||mounted&&!(kind==='air'?s.aircraft:s.vehicle).hull)return 'Weapon unavailable';
 if(g.reloadLeft)return 'Reloading · '+(g.reloadLeft/60).toFixed(1)+' s';
 if(w.cooldown)return 'Cooling';
 const spec=mounted?mountedProfile(s,kind):hostileWeaponStats(s.gear.equipped);
 if(Math.max(0,g.heat-1)+spec.heat>100)return 'Overheated · release fire';
 return w.mag?'Ready':w.reserve?'Empty magazine · R to reload':'No reserve ammunition · find supplies';
}
export function bindHostileControls({getRun,pause,transact,report,resume}){
 const $=id=>document.getElementById(id),choice=$('hostile-choice'),rig=$('mounted-rig');
 let key='';
 function current(){const s=getRun().state;return s.hostile?s:null;}
 function act(op,kind,item,total=0){
  pause();const s=current();if(!s)return;
  const result=transact({format:HOSTILE_ACTION_FORMAT,seq:s.hostile.nextSequence,op,kind,item,expectedTotal:total});
  $('hostile-message').textContent=result.reason;report(result.reason);refresh();return result;
 }
 function openChoice(){pause();refresh();if(!choice.open)choice.showModal();}
 $('hostile-choice-open').onclick=openChoice;$('hostile-choice-close').onclick=()=>choice.close();
 for(const branch of ['guild','circuit'])$('hostile-'+branch).onclick=()=>{if(act('choose','faction',branch)?.ok){choice.close();resume();}};
 $('hostile-recover').onclick=()=>{if(act('recover','checkpoint','garage09')?.ok)resume();};
 for(const op of ['buy','equip'])$('mounted-'+op).onclick=()=>{const s=current(),p=MOUNTED_PROFILES.find(p=>p.id===rig.value);if(!s||!p)return;const q=hostileQuote(s,op,p.kind,p.id);if(q.ok)act(op,p.kind,p.id,q.total);else report(q.reason);};
 for(const p of MOUNTED_PROFILES){const option=document.createElement('option');option.value=p.id;option.textContent=(p.kind==='road'?'Road · ':'Air · ')+p.label;rig.append(option);}
 rig.onchange=()=>{key='';refresh();};
 function refresh(){
  const run=getRun(),s=current();$('hostile-controls').hidden=!s;$('mounted-loadout').hidden=!s;
  if(!s){if(choice.open)choice.close();return;}
  const h=s.hostile,mission=h.mission,t=run.hostileObjectives[mission.stage];
  $('hostile-choice-open').hidden=mission.stage!==0;$('hostile-recover').hidden=!(['dead','crashed'].includes(s.phase)||s.phase==='running'&&s.vehicle.hull===0);$('hostile-recover').textContent=s.phase==='running'?'Recover disabled vehicle · return to Garage 09':'Recover at Garage 09';
  $('hostile-operation').textContent=mission.completed?'Breaker Line complete · '+(mission.branch==='guild'?'Guild clinics supplied':'Circuit evidence published')+' · '+mission.rewardEarned+' CR':(mission.branch==='guild'?'Guild relief':mission.branch==='circuit'?'Circuit disclosure':'Breaker Line')+' · '+(t?.label??'Explore Stillwater');
  const at=s.phase==='running'&&s.mode==='ground'&&s.genesis.layer==='surface'&&mission.stage===0&&Math.hypot(s.position[0]-3.2,s.position[1]-24)<=1.6&&run.world.queries.clearGround(s.position,[3.2,24],0);
  $('hostile-choice-location').textContent=at?'Garage terminal connected. Choose your operation.':'Approach the Garage 09 terminal on foot to choose a route.';
  for(const branch of ['guild','circuit'])$('hostile-'+branch).disabled=!at;
  const p=MOUNTED_PROFILES.find(p=>p.id===rig.value),w=s.playability.mounted[p.kind],next=JSON.stringify([p.id,h.rigs,h.ownedRigs,s.credits,w.mag,w.reserve]);if(key===next)return;key=next;
  $('mounted-stats').textContent=p.label+' · damage '+p.damage+' · '+p.range+' m range · '+p.capacity+' cells · '+(p.handling/60).toFixed(2)+' s between shots · '+(p.reload/60).toFixed(1)+' s reload · heat '+p.heat;
  $('mounted-owned').textContent=(h.rigs[p.kind]===p.id?'Equipped':h.ownedRigs.includes(p.id)?'Owned':'Price '+p.cost+' CR')+' · '+s.credits+' CR · '+p.kind+' ammunition '+w.mag+' loaded / '+w.reserve+' reserve';
  for(const op of ['buy','equip']){const q=hostileQuote(s,op,p.kind,p.id);$('mounted-'+op).disabled=!q.ok||q.total>s.credits;}
 }
 return {refresh,openChoice};
}
