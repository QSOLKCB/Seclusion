// SPDX-License-Identifier: Apache-2.0
import {freeze} from './catalogue.js';
import {cargoUnits} from '../free-city/domain.js';
import {machineCapacity} from '../machines/domain.js';
import {invariant} from '../city/invariants.js';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function hostileObjectives(world,branch=null){
 const w=world.generated,district=w.districts.find(d=>d.center[0]>0&&d.center[1]>0)??w.districts[0],remote=[...w.districts].sort((a,b)=>distance(b.center,district.center)-distance(a.center,district.center))[0];
 const site=(d,kind)=>w.sites.find(s=>s.district===d.id&&s.kind===kind),core={id:'garage09',position:[3.2,24],elevation:0,layer:'surface'},pad=site(remote,'landing-pad');
 const rooms=w.sites.filter(s=>s.district===remote.id&&s.kind==='interior-objective').sort((a,b)=>distance(a.position,pad.position)-distance(b.position,pad.position)),room=branch==='guild'?rooms.at(-1):rooms[0],cargo=branch==='guild'?'hostile-clinic-supplies':'hostile-carrier-record';
 const stage=(id,label,s,mode='ground',interaction='use',extra={})=>({id,label,siteId:s.id,position:s.position,elevation:s.elevation,layer:s.layer,mode,interaction,radius:mode==='air'?10:mode==='street'?8:1.6,...extra});
 return freeze([
  stage('choice','Choose the Guild relief route or Black Circuit disclosure at the Garage terminal',core,'ground','choice'),
  stage('road','Drive to the district motor depot. Use the mounted turret against interceptors.',site(district,'garage'),'street','reach'),
  stage('facility','Enter the supply facility, disable its guardian and recover the breaker key',site(district,'interior-objective'),'ground','use',{requires:'breaker-guardian',take:'hostile-breaker-key'}),
  stage('clear-road','Disable the road interceptor guarding the depot route',site(district,'garage'),'street','defeat',{requires:'breaker-road'}),
  stage('prepare-air','Return the breaker key to Garage 09. Prepare the aircraft for the remote flight.',core,'ground','use',{deliver:'hostile-breaker-key',checkpoint:true}),
  stage('air','Fly to the 48m carrier marker and disable its airborne interceptor',site(district,'air-waypoint'),'air','defeat',{requires:'breaker-air',elevation:48,radius:100}),
  stage('land','Land at the remote district apron and disembark',pad,'ground','reach',{elevation:0,layer:'surface',radius:5}),
  stage('record',branch==='guild'?'Explore the far district clinic and recover its medical shipment':'Explore the remote security facility and recover its containment record',room,'ground','use',{take:cargo}),
  stage('maintenance','Use the local maintenance lift and recover the underground routing cipher',site(remote,'maintenance-objective'),'ground','use',{take:'hostile-cipher'}),
  stage('extraction','Return the record and cipher to Garage 09 for your chosen faction',core,'ground','use',{deliver:cargo,deliverExtra:'hostile-cipher',checkpoint:true})
 ]);
}
export const hostileObjective=(s,objectives)=>objectives[s.hostile.mission.stage]??null;
const at=(s,t,world)=>s.mode===t.mode&&distance(s.position,t.position)<=t.radius&&(t.mode==='air'?Math.abs(s.aircraft.altitude-t.elevation)<=12:s.genesis.layer===t.layer&&s.genesis.elevation===t.elevation&&world.queries.clearGround(s.position,t.position,0,t.elevation));
function complete(s,objectives){
 const h=s.hostile,m=h.mission,t=objectives[m.stage];let inventory=s.inventory;
 if(t.take){if(cargoUnits(s)>=machineCapacity(s))return {...s,notice:'Unload cargo before collecting the operation item.'};inventory=[...inventory,t.take];}
 for(const id of [t.deliver,t.deliverExtra].filter(Boolean)){if(!inventory.includes(id))return {...s,notice:'The operation cargo is missing.'};inventory=inventory.filter(q=>q!==id);}
 const done=m.stage+1===objectives.length,reward=done?(m.branch==='guild'?350:400):0,factions={...s.economy.factions};
 if(done){factions.guild=Math.max(-10,Math.min(10,factions.guild+(m.branch==='guild'?2:-1)));factions.syndicate=Math.max(-10,Math.min(10,factions.syndicate+(m.branch==='circuit'?2:-1)));}
 const medical=done&&m.branch==='guild'?100-s.health:0;
 return {...s,inventory,health:s.health+medical,playability:medical?freeze({...s.playability,medicalGranted:s.playability.medicalGranted+medical}):s.playability,credits:s.credits+reward,economy:{...s.economy,earned:s.economy.earned+reward,xp:s.economy.xp+(done?75:0),factions},
  hostile:freeze({...h,mission:{...m,stage:m.stage+1,completed:done,rewardEarned:m.rewardEarned+reward}}),
  notice:done?(m.branch==='guild'?'Guild relief supplies reach the district clinics.':'The Black Circuit publishes the containment record.')+' Operation complete · '+reward+' credits.':t.checkpoint?'Checkpoint secured. Owned supplies and defeated opponents remain recorded.':'Breaker Line objective complete. Follow the next marker.'};
}
export function hostileMissionUse(s,world,objectives){
 const t=hostileObjective(s,objectives);if(!t||!at(s,t,world))return null;
 if(t.interaction==='choice')return {...s,notice:'Garage terminal: choose Guild relief or Black Circuit disclosure.'};
 if(t.interaction!=='use')return null;
 if(t.requires&&s.hostile.actors.some(a=>a.id===t.requires&&a.hp))return {...s,notice:'Disable the facility guardian before retrieving its secured cargo.'};
 return complete(s,objectives);
}
export function advanceHostileMission(before,s,world,objectives){
 if(before.hostile.mission.stage!==s.hostile.mission.stage)return s;
 const t=hostileObjective(s,objectives);if(!t||!at(s,t,world))return s;
 if(t.interaction==='reach'||t.interaction==='defeat'&&!s.hostile.actors.some(a=>a.id===t.requires&&a.hp))return complete(s,objectives);
 return s;
}
export function chooseHostileBranch(s,branch,world,objectives){
 if(!['guild','circuit'].includes(branch))throw TypeError('Unknown faction choice');
 const t=objectives[0];if(s.phase!=='running'||s.hostile.mission.stage!==0||!at(s,t,world))return {ok:false,reason:'Choose a faction at the Garage 09 terminal before leaving.'};
 return {ok:true,state:{...s,hostile:freeze({...s.hostile,mission:{...s.hostile.mission,branch,stage:1}}),notice:branch==='guild'?'Guild relief route selected. Recover supplies for the district clinics.':'Black Circuit disclosure selected. Recover evidence from the containment network.'},reason:'Operation route selected.'};
}
export function assertHostileMission(before,s,objectives){
 const a=before.hostile.mission,b=s.hostile.mission;
 invariant(b.id==='breaker-line'&&Number.isInteger(b.stage)&&b.stage>=a.stage&&b.stage<=objectives.length&&b.stage<=a.stage+1&&[null,'guild','circuit'].includes(b.branch)&&(!a.branch||b.branch===a.branch)&&b.completed===(b.stage===objectives.length),'INV-HOSTILE-MISSION-001','Monotonic operation and faction choice');
 invariant(b.rewardEarned===(b.completed?(b.branch==='guild'?350:400):0),'INV-HOSTILE-MISSION-002','Operation reward issued once');
}
