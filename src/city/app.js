// SPDX-License-Identifier: Apache-2.0
import {GroundClock} from '../../vendor/fpsjs/modules/sdk/index.js';
import {Seclusion,ReplayCapacityError,verifyCity,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES,FREE_CITY_MAX_BYTES} from './state.js';
import {verifySignal} from '../signal/state.js';
import {bindInput} from './device.js';
import {invariant,InvariantError} from './invariants.js';
import {verifyUnderworld} from '../underworld/state.js';
import {LOGS,DECODED,ENDINGS} from '../signal/story.js';
import {verifyAir} from '../air/state.js';
import {stageDeparture,readDeparture} from '../long-night/transfer.js';
import {requireNightDeparture} from '../long-night/source.js';
import {bindMachineWorkshop} from '../machines/workshop.js';
import {machineCapacity} from '../machines/domain.js';
import {rank,repairPrice} from '../underworld/economy.js';
import {encodeSave,decodeSave,importCampaign,loadLegacy,saveLocal,loadLocal,SLOT,ARMOURY_SLOT,PATROL_SLOT,FREE_CITY_SLOT,MACHINE_SLOT,PLAYABILITY_SLOT,GENESIS_SLOT,HOSTILE_SLOT,FREE_CITY_SAVE_LIMIT} from './save.js';
import {GARAGE,DROP,DOOR,GUARD,PAD,SURVEY,HUB} from './scene.js';
import {CityInstruments} from './presentation.js';
import {StreetView} from './view.js';
import {verifyRun as verifyFoundation} from '../state.js';
import {verifyStreets} from '../streets/state.js';
import {verifyBoots} from '../boots/state.js';
import {MachineAudio} from '../music/player.js';
import {TRACKS,trackWav} from '../music/score.js';
import {trackFor} from '../music/events.js';
import {RangeRun,RANGE,RANGE_HOSTILE} from '../armoury/range.js';
import {RangeView} from '../armoury/range-view.js';
import {bindWorkbench} from '../armoury/workbench.js';
import {appearance,standard,stats as legacyStats,label as weaponLabel} from '../armoury/equipment.js';
import {actorBodies,patrolPose} from '../playability/actors.js';
import {PICKUPS,RESUPPLY,weaponStatus} from '../playability/resources.js';
import {supplyGuide} from '../playability/presentation.js';
import {bindFreeCity} from '../free-city/panel.js';
import {cargoUnits} from '../free-city/domain.js';
import {FREE_CITY_SITES} from '../free-city/world.js';
import {admitCitySpec} from '../genesis/generator.js';
import {hostileWeaponStats,mountedProfile} from '../hostile/equipment.js';
import {hostileDropGuide} from '../hostile/presentation.js';
import {bindHostileControls,combatReadiness} from '../hostile/ui.js';
import {currentObjective,genesisGuide,drawGenesisMap} from '../genesis/presentation.js';
const newCampaign=()=>new Seclusion(2096,HOSTILE_RULES);
let range=null,rangeView=null,rangeFault=false,bench=null,cityPanel=null,workshop=null,hostileUI=null;
const $=id=>document.getElementById(id),canvas=$('view'),map=$('map'),ctx=map.getContext('2d'),clock=new GroundClock();
let run=newCampaign(),view=null,active=false,frame=0,previous=null,importId=0,controls=null,faulted=false,choiceRequested=false;
const audio=new MachineAudio(),instruments=new CityInstruments($('instruments'));
let graphicsProfile='enhanced',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{const saved=localStorage.getItem('seclusion.graphics.v1');if(saved==='low')graphicsProfile=saved;
 const motion=localStorage.getItem('seclusion.motion.v1');if(motion!==null)reduced=motion==='reduced';}catch{}
$('graphics-profile').value=graphicsProfile;$('reduce-motion').checked=reduced;
const report=s=>{$('status').textContent=s;},ended=()=>(range??run).state.phase!=='running';
const canContinueSegment=()=>!range&&Boolean(run.state.hostile)&&run.state.phase==='checkpoint'&&!faulted;
function continueSegment(){run=Seclusion.continueHostile(run);clock.reset();previous=null;report('Journey continued. Progress and resources retained.');}
const messages={'hostile-hit':'Hostile unit hit.','hostile-down':'Hostile unit disabled. Recover its marked supply cache.','hostile-attack':'Hostile fire. Find cover or disable its source.','deployment-obstructed':'Clear the deployment area of parked machines or active opponents, then retry.','supply-bring-machine':'Park the matching machine beside these pulse cells.','pickup-ammo':'Ammunition collected. Press R to reload.','pickup-medical':'Medical supplies used.','pickup-repair':'Repair kit applied to your parked vehicle.','emergency-supplied':'Emergency rounds issued. Press R to load.','emergency-not-needed':'Emergency supplies are available when your ammunition is fully depleted.','supply-full':'Reserve is full. Supply case remains here.','medical-full':'Health is full. Medical supplies remain here.','repair-full':'Vehicle hull is full. Repair kit remains here.','repair-bring-car':'Park your vehicle beside this repair kit.','no-reserve':'No reserve ammunition. Find a lit supply case or return to the Garage 09 emergency station.','reloading':'Reloading…','magazine-full':'Magazine already loaded.','jammer-hit':'Signal drone hit. Hostile transponder active.','jammer-down':'Signal drone disabled.','jammer-return':'Return pulse damaged your hull.','contract-active':'Contract active. Follow its objectives in the city journal.','contract-objective':'Objective recorded. Check the next destination in the city journal.','contract-completed':'Contract completed. Reward credited once.','contract-failed':'Contract failed. See the city journal for the cause.','contract-guard-active':'Hostile guard still active. Secure this objective first.','city-salvaged':'Local salvage recovered. Sell commodities at a market.','encounter-hit':'Hostile unit hit.','encounter-down':'Hostile unit disabled.','encounter-attack':'Hostile fire. Find cover or defend yourself.','patrol-hit':'Security drone hit.','patrol-down':'Hostile patrol disabled.','patrol-attack':'Security drone attack — move out of sight or defend yourself.','city-complete':'Authorization recovered. Campaign complete.','authorization-locked':'Complete the archive decision before accessing the northern exchange.','terminal-required':'Find the terminal at the VTOL pad market, on foot.','signal-incomplete':'Recover all three intercepted records, return the core and land the survey.','deck-connected':'Cyberdeck connected. Enter the three carriers in recorded order.','deck-required':'Connect with H first.','deck-disconnected':'Cyberdeck disconnected.','carrier-mismatch':'Carrier mismatch. Sequence reset; retry using your journal.','carrier-accepted':'Carrier accepted.','archive-decoded':'Archive decoded. Choose B for Guild or N for Black Circuit.','decode-required':'Decode the archive first.','story-complete':'Signal Lost concluded. See the journal.','salvaged':'Salvage recovered.','sold-guild':'Sold to the Free Haulers Guild.','sold-syndicate':'Sold to the Black Circuit.','no-salvage':'No available salvage.','cargo-full':'Cargo full.','market-required':'Visit the market beside the VTOL pad.','service-required':'Visit Garage 09 or the pad market.','ground-required':'Disembark before trading.','asset-unavailable':'Asset must be parked nearby.','undamaged':'Asset already at full hull.','insufficient':'Insufficient credits.','car-repaired':'Car repaired.','air-repaired':'VTOL repaired.','ammo-full':'Reserve ammunition full.','ammo-bought':'Six reserve rounds purchased.','healthy':'Health already full.','healed':'Medical treatment applied.',launched:'VTOL engaged. Q climbs, Z descends. Survey the cyan ring.','launch-rejected':'Launch path obstructed.','landing-rejected':'Landing rejected: return to pad, stop, descend and clear the exit.',landed:'Landed. Aircraft parked.','survey-complete':'Survey recovered. All three domains complete.',surveyed:'Survey recorded. Return to the pad.','air-impact':'Airframe contact — check hull integrity.','door-open':'Annex unlocked. Neutralise the sentry.','guard-hit':'Sentry hit.','guard-down':'Sentry disabled. Recover the relay core.','guard-attack':'Sentry fire — health reduced.','core-recovered':'Relay core recovered. Return to your car.','annex-complete':'Annex recovered. Vehicle control restored.','reloaded':'Magazine replenished.','reload-start':'Reloading…','cooling':'Weapon cooling. Release fire briefly.','empty':'Magazine empty. Press R to reload.','shot':'Discharge.',accepted:'Contract accepted. Board your vehicle.',entered:'Vehicle control engaged.',exited:'On foot. Vehicle remains parked.',delivered:'Dispatch delivered. 150 credits received.',impact:'Impact — check hull integrity.',disabled:'Vehicle disabled. Restart to retry.', 'blocked-exit':'Exit blocked. Move to an open area.', 'stop-first':'Stop the vehicle before interacting.', 'out-of-reach':'Nothing within reach.'};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function hud(){
 cityPanel?.refresh();workshop?.refresh();hostileUI?.refresh();
 $('range-return').hidden=!range;$('vault').inert=Boolean(range);$('hostile-controls').inert=Boolean(range);$('mounted-loadout').inert=Boolean(range);
 if(range){
  const s=range.state,c=range.scorecard;
  $('objective').textContent=s.phase==='clear'?'Range clear · Return to Armoury':'Disable the four signal targets';
  $('state').textContent=(active?'Live':'Paused')+' · Range · '+s.tick;
  Object.assign($('state').dataset,{range:'true',tick:s.tick,shots:c.shots,hits:c.hits,phase:s.phase,yaw:s.yaw,pitch:s.pitch,mag:s.weapon.mag,reserve:s.weapon.reserve,reloadLeft:s.gear.reloadLeft,heat:s.gear.heat,notice:s.notice});
  $('combat').textContent='AMMO '+s.weapon.mag+'/'+s.weapon.reserve+' · HEAT '+s.gear.heat;
  $('district').textContent='CALIBRATION GALLERY';$('vehicle').textContent=c.hits+' hits · '+c.accuracy+'% · '+c.score+' points';
  for(const id of ['economy','prices','flight'])$(id).textContent='';
  $('play').textContent=active?'Pause':'Resume range';$('play').disabled=!rangeView||ended()||rangeFault;
  $('hint').textContent='WASD move · Mouse aim · Fire / R reload · Esc pause';$('map').hidden=true;$('weapon-status').textContent=(run.state.hostile?hostileWeaponStats(s.gear.equipped).label+' · ':'PRACTICE · ')+s.weapon.mag+' / '+s.weapon.reserve+(run.state.hostile?' · '+combatReadiness(s,true):'');$('supply-hint').textContent='';return;
 }
 $('map').hidden=false;$('state').dataset.range='false';delete $('state').dataset.hits;$('world-map-open').hidden=!run.state.genesis;$('night-nav').hidden=Boolean(run.state.genesis);$('night-heading').closest('section').hidden=Boolean(run.state.genesis);
 const s=run.state,v=s.vehicle,m=s.mission.status,a=s.aircraft;
 const el=$('state');el.textContent=(ended()?s.phase.toUpperCase():active?'Live':'Paused')+' · tick '+s.tick+' · '+s.mode.toUpperCase();
 Object.assign(el.dataset,{tick:s.tick,mode:s.mode,yaw:s.yaw,pitch:s.pitch,speed:s.mode==='air'?a.speed:v.speed,z:s.position[1],contract:m,credits:s.credits,notice:s.notice,x:s.position[0],carZ:v.position[1],carX:v.position[0],carYaw:v.yaw,airYaw:a.yaw,annex:s.annex.status,guard:s.annex.guardHP,health:s.health,mag:s.weapon.mag,reserve:s.weapon.reserve,shots:s.weapon.shots,altitude:a.altitude,airMission:a.mission,airHull:a.hull,airX:a.position[0],airZ:a.position[1],xp:s.economy.xp,rank:rank(s.economy),guild:s.economy.factions.guild,syndicate:s.economy.factions.syndicate,salvageAnnex:s.economy.salvage.annex,salvageSurvey:s.economy.salvage.survey,logs:s.story.logs,connected:s.story.connected,progress:s.story.progress,failures:s.story.failures,decoded:s.story.decoded,ending:s.story.ending??'',district:s.district,finale:s.finale,phase:s.phase,roadJammer:s.sorties?.road.hp??'',airJammer:s.sorties?.air.hp??'',city:Boolean(s.freeCity),citySequence:s.freeCity?.nextSequence??'',completedContracts:s.freeCity?.contracts.filter(c=>c.status==='COMPLETED').length??0,patrols:s.patrols?.filter(p=>p.hp).length??0});
 $('objective').textContent=m==='available'?'Accept dispatch at garage · '+dist(s.position,GARAGE).toFixed(1)+' m':m==='carrying'?(s.mode==='ground'?'Board vehicle · '+dist(s.position,v.position).toFixed(1)+' m':'Checkpoint · '+dist(s.position,DROP).toFixed(1)+' m'):s.annex.status==='locked'?(s.mode==='street'?'Park and exit · Relay Annex':'Open annex door · '+dist(s.position,DOOR).toFixed(1)+' m'):s.annex.status==='breach'?(s.annex.guardHP?'Disable sentry · Fire':'Recover relay core · '+dist(s.position,GUARD).toFixed(1)+' m'):s.annex.status==='recovered'?'Return to vehicle · '+dist(s.position,v.position).toFixed(1)+' m':s.mode==='air'?(a.mission==='ready'?'Survey ring · '+Math.hypot(a.position[0]-SURVEY[0],a.altitude-SURVEY[1],a.position[1]-SURVEY[2]).toFixed(1)+' m':'Return to pad · '+dist(a.position,PAD).toFixed(1)+' m'):a.mission==='complete'?(s.story.ending?'Return north through Garage 09 to the Exchange · '+dist(s.position,HUB).toFixed(1)+' m':s.story.decoded?'Choose who receives the archive · B / N at terminal':'Decode the intercepted signal · H at pad terminal'):s.mode==='street'?'Park and exit · VTOL pad':'Board VTOL · '+dist(s.position,PAD).toFixed(1)+' m';
 if(s.finale==='resolved')$('objective').textContent=s.freeCity?'FREE CITY · Original ending preserved · Visit contacts for work':'CAMPAIGN COMPLETE · Stillwater authorization recovered';
 if(s.freeCity){const job=s.freeCity.contracts.find(c=>c.status==='ACTIVE'||c.status==='ACCEPTED');if(job){const def=run.catalogue.find(d=>d.id===job.id),target=job.status==='ACCEPTED'?def.issuer:def.objectives[job.stage]?.site;$('objective').textContent=def.title+' · '+(job.status==='ACCEPTED'?'Collect briefing at ':def.objectives[job.stage]?.kind+' · ')+(target?FREE_CITY_SITES[target].label:'See contract journal');}}
 $('hint').textContent=s.mode==='ground'?'WASD move · Mouse aim · LMB fire · RMB focus · R reload · E interact':s.mode==='street'?'W/S throttle · A/D steer · Mouse aim · LMB fire · R reload · Space brake · E exit':'W/S thrust · A/D yaw · Q/Z altitude · Mouse aim · LMB fire · R reload · Space brake · E land';
 $('district').textContent=s.genesis?(s.district==='district-09'?'Stillwater Garage':run.generatedWorld.districts.find(d=>s.position[0]>=d.bounds[0]&&s.position[0]<d.bounds[2]&&s.position[1]>=d.bounds[1]&&s.position[1]<d.bounds[3])?.name??'Stillwater Garage'):s.district.toUpperCase();
 if(s.genesis){const target=currentObjective(run),operation=s.hostile?{label:'Breaker Line'}:run.genesisObjectives[s.genesis.operation];$('objective').textContent=target?operation.label+' · '+target.label+' · '+(target.mode==='air'?Math.hypot(s.position[0]-target.position[0],s.position[1]-target.position[1],a.altitude-target.elevation):dist(s.position,target.position)).toFixed(0)+' m'+(target.mode==='air'?' · beacon altitude '+target.elevation+' m':''):s.hostile?'Breaker Line complete · Explore, collect supplies or take Free City work':'City route complete · Explore the districts or visit the Free City contacts';Object.assign(el.dataset,{world:run.generatedWorld.contentId,genesisOperation:s.genesis.operation,genesisStage:s.genesis.stage,layer:s.genesis.layer,elevation:s.genesis.elevation,worldCollected:s.genesis.collected.length});}
 $('finale').textContent=s.finale==='resolved'?(s.story.ending==='guild'?'Mara Vale: WARDEN-09 falsified the closure order to keep its emergency mandate. The record is public. The evacuation corridor is open.':'Black Circuit: WARDEN-09 forged the closure. We hold the authorization record; the evacuation corridor is open under our protection.'):'After choosing a faction, return north to the Exchange (2.6, 52) on foot. Recover the authorization record with Interact.';
 $('vehicle').textContent='HULL '+v.hull+'% · '+Math.round(Math.abs(v.speed)*3.6)+' km/h · '+s.credits+' CR · Cargo '+cargoUnits(s);
 $('flight').textContent=s.mode==='air'?'ALT '+a.altitude.toFixed(1)+' m · '+Math.round(Math.abs(a.speed)*3.6)+' km/h · AIR HULL '+a.hull+'%':'VTOL '+a.mission.toUpperCase();
 const e=s.economy;$('economy').textContent='RANK '+rank(e)+' · XP '+e.xp+' · GUILD '+e.factions.guild+' · BLACK CIRCUIT '+e.factions.syndicate+' · CARGO '+cargoUnits(s)+'/'+machineCapacity(s)+' ['+(s.inventory.join(', ')||'empty')+'] · SALVAGE '+e.salvage.annex+'/'+e.salvage.survey;
 $('prices').textContent='Car repair '+repairPrice(e,v.hull)+' CR · VTOL repair '+repairPrice(e,a.hull)+' CR · Ammo 24 CR · Treatment 20 CR';
 updateJournal(s.story);audioHUD(s);
 if(s.hostile)Object.assign(el.dataset,{hostileStage:s.hostile.mission.stage,hostileBranch:s.hostile.mission.branch??'',hostileKills:s.hostile.kills,hostileSequence:s.hostile.nextSequence,hostileActors:JSON.stringify(s.hostile.actors.map(a=>({id:a.id,classId:a.classId,position:a.position,hp:a.hp,status:a.status}))),hostileCollected:s.hostile.collected.join(',')});
 $('combat').textContent='HP '+s.health+' · '+(s.mode==='ground'?'AMMO ':'CARRIED AMMO ')+s.weapon.mag+'/'+s.weapon.reserve+(s.hostile?' · DISABLED '+s.hostile.kills+' · SENTRY ':' · SENTRY ')+s.annex.guardHP+'/3'+(s.patrols?' · PATROLS '+s.patrols.filter(p=>p.hp).length+'/'+s.patrols.length:'');if(s.hostile)$('combat').textContent='HP '+s.health+' · '+(s.mode==='ground'?'AMMO ':'CARRIED AMMO ')+s.weapon.mag+'/'+s.weapon.reserve+' · '+s.hostile.kills+' units disabled';$('weapon').hidden=s.mode!=='ground';
 $('map').dataset.contacts=JSON.stringify(actorBodies(s));
 const mounted=s.playability&&s.mode!=='ground'?s.playability.mounted[s.mode==='air'?'air':'road']:null;
 const currentWeapon=mounted??s.weapon;
 const weaponTitle=s.hostile?(s.mode==='ground'?hostileWeaponStats(s.gear.equipped).label:mountedProfile(s,s.mode==='air'?'air':'road').label):null;
 $('weapon-status').textContent=(weaponTitle??(s.mode!=='ground'&&s.sorties?'MOUNTED'+(mounted?' PULSE':' · carried rounds'):s.gear?weaponLabel(s.gear.equipped.frame):'SERVICE CARBINE'))+' · '+currentWeapon.mag+' / '+currentWeapon.reserve+' · '+combatReadiness(s);
 $('weapon-status').dataset.empty=String(currentWeapon.mag===0);
 $('supply-hint').textContent=(s.hostile?hostileDropGuide(s,run.hostileCatalogue,run.world):'')||genesisGuide(run)||supplyGuide(s);
 Object.assign(el.dataset,{edition:run.edition,mountedMag:mounted?.mag??'',mountedReserve:mounted?.reserve??'',mountedShots:mounted?.shots??'',collected:s.playability?.collected.join(',')??'',reloadLeft:mounted?.reloadLeft??s.gear?.reloadLeft??0});
 $('play').textContent=active?'Pause':canContinueSegment()?'Continue journey':s.tick?'Resume':'Start';$('play').disabled=!view||(ended()&&!canContinueSegment())||faulted;
 $('cockpit').hidden=s.mode==='ground';$('cockpit').textContent=s.mode==='air'?'VTOL // ABOVE THE WALL':'COURIER // 09';
}
function audioHUD(s=run.state){
 const a=audio.snapshot,el=$('audio-state'),id=trackFor(s);
 el.textContent='SOUND '+a.status.toUpperCase()+' · '+TRACKS[id].title+(a.muted?' · MUTED':'');
 Object.assign(el.dataset,{status:a.status,context:a.context,track:a.track,engine:a.engine,voices:a.voices,muted:a.muted});
}
let journalKey='';
function updateJournal(story){
 const key=JSON.stringify(story);if(key===journalKey)return;journalKey=key;
 $('journal-state').textContent=(story.connected?'CONNECTED':'DISCONNECTED')+' · '+story.progress+'/3 carriers · '+story.failures+' mismatches';
 const list=$('journal');list.replaceChildren();
 for(const log of LOGS){if(!(story.logs&log.bit))continue;const item=document.createElement('li'),heading=document.createElement('strong');heading.textContent=log.title+' — '+log.speaker;item.append(heading,document.createElement('br'),document.createTextNode(log.text));list.append(item);}
 if(!story.logs){const item=document.createElement('li');item.textContent='No intercepted records yet. Accept the dispatch at Garage 09.';list.append(item);}
 $('archive').textContent=story.decoded?DECODED:'Archive encrypted.';
 $('ending').textContent=story.ending?ENDINGS[story.ending]:'';
}
function drawMap(){if(!ctx)return;if(run.state.genesis){drawGenesisMap(map,run);return;}const s=run.state,air=s.mode==='air',scale=air?.8:1.1,x=p=>air?(p+64)*scale+9:(p+48)*scale+7,z=p=>air?(p+72)*scale+48:(p+36)*scale+45;
 ctx.fillStyle='#0b151d';ctx.fillRect(0,0,map.width,map.height);
 ctx.fillStyle='#263840';for(const b of run.world.boxes){if(b.min[1]>=1.8)continue;ctx.fillRect(x(b.min[0]),z(b.min[2]),b.size[0]*scale,b.size[2]*scale);}
 for(const [p,col] of [[GARAGE,'#eeb06d'],[DROP,'#75e5d9'],[DOOR,s.annex.doorOpen?'#75e5d9':'#d97850'],[GUARD,s.annex.guardHP?'#e05b48':'#65d6ad'],[PAD ,'#68a9df'],[HUB,'#e9c08a'],...(air&&s.aircraft.mission==='ready'?[[[SURVEY[0],SURVEY[2]],'#77f1d5']]:[])]){ctx.fillStyle=col;ctx.fillRect(x(p[0])-3,z(p[1])-3,6,6);}
 if(s.patrols)for(const [i,p] of s.patrols.entries())if(p.hp){const [px,,pz]=patrolPose(s,i);ctx.fillStyle='#f15d54';ctx.fillRect(x(px)-2,z(pz)-2,4,4);}
 if(s.freeCity){for(const site of Object.values(FREE_CITY_SITES)){if(site.mode==='air'&&!air)continue;ctx.fillStyle=['circuit','syndicate'].includes(site.faction)?'#ce8cdb':'#e5c987';ctx.fillRect(x(site.position[0])-2,z(site.position[1])-2,4,4);}for(const actor of s.encounters){if(actor.hp&&['active','arrived'].includes(actor.status)){ctx.fillStyle=actor.id==='escort-hauler'?'#86d9c4':'#fa795b';ctx.fillRect(x(actor.position[0])-2,z(actor.position[1])-2,4,4);}}}
 if(s.playability){for(const p of [...PICKUPS,RESUPPLY])if(!s.playability.collected.includes(p.id)){ctx.fillStyle=p.kind==='medical'?'#f4f7e8':p.kind==='repair'?'#ffc86a':'#66efd4';ctx.fillRect(x(p.position[0])-2,z(p.position[1])-2,4,4);}}
 const a=s.aircraft;ctx.fillStyle='#68a9df';ctx.fillRect(x(a.position[0])-3,z(a.position[1])-3,6,6);
 const v=s.vehicle;ctx.save();ctx.translate(x(v.position[0]),z(v.position[1]));ctx.rotate(-v.yaw);ctx.fillStyle='#f2be78';ctx.fillRect(-3,-5,6,10);ctx.restore();
 ctx.fillStyle='#ecf7f5';ctx.beginPath();ctx.arc(x(s.position[0]),z(s.position[1]),2.5,0,2*Math.PI);ctx.fill();
 ctx.strokeStyle='#ecf7f5';ctx.beginPath();ctx.moveTo(x(s.position[0]),z(s.position[1]));ctx.lineTo(x(s.position[0])-Math.sin(s.yaw)*8,z(s.position[1])-Math.cos(s.yaw)*8);ctx.stroke();
}
function draw(){
 if(range){rangeView?.draw(range,controls?.input.precision);instruments.draw(range.state,{reduced,loadout:appearance(range.state.gear.equipped)});return;}
 view?.draw(run.state,{camera:run.state.playability&&run.state.mode!=='ground'?[0,0]:controls?.input.camera,precision:controls?.input.precision,objective:currentObjective(run)});
 const target=currentObjective(run),mount=run.state.genesis?{destination:{title:target?.label??'Garage 09 · city routes complete',position:target?.position??GARAGE},contacts:actorBodies(run.state).map(b=>[b.position[0],b.position[2]])}:null;
 instruments.draw(run.state,{reduced,loadout:run.state.gear?appearance(run.state.gear.equipped):{},mount});drawMap();if(view?.genesis)$('view').dataset.workingSet=JSON.stringify(view.genesis.metrics);if(view?.hostile)$('view').dataset.hostileSet=JSON.stringify(view.hostile.metrics);
}
function pause(){audio.pause();active=false;cancelAnimationFrame(frame);clock.setPaused(true);controls?.reset();hud();cityPanel?.refresh(true);}
function fail(e){if(e instanceof InvariantError||run.fault){if(range)rangeFault=true;else faulted=true;importId++;}pause();report(String(e.message||e));}
function render(){try{draw();}catch(e){fail(e);}}
function mountedWeapons(){
 if(range||![MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(run.edition))return false;
 const s=run.state;
 return s.mode==='street'?s.vehicle.hull>0:s.mode==='air'&&s.aircraft.hull>0;
}
function tick(){if(ended())return;
 if(range){const before=range.state,s=range.step(controls.input.command('ground'));instruments.observe(before,s,controls.input.precision,{impact:s.hits>before.hits});
  if(run.state.hostile){const effects=[];if(s.weapon.shots>before.weapon.shots)effects.push('shot-'+s.gear.equipped.frame);if(s.hits>before.hits)effects.push('hit');if(s.gear.reloadLeft>before.gear.reloadLeft||s.weapon.mag>before.weapon.mag)effects.push('reload');if(['empty','no-reserve','cooling'].includes(s.notice)&&s.notice!==before.notice)effects.push('error');audio.effects(effects);if(s.notice!==before.notice&&messages[s.notice])report(messages[s.notice]);}return;}
 const before=run.state;let s;
 try{s=run.step(controls.input.command(before.mode,mountedWeapons(),Boolean(before.playability)));}
 catch(e){
  // Capacity rejection happens before publication. The accepted run can still be saved.
  if(!(e instanceof ReplayCapacityError)){faulted=true;importId++;}
  throw e;
 }
 if(s.hostile?.mission.stage===0&&s.notice!==before.notice&&s.notice==='Garage terminal: choose Guild relief or Black Circuit disclosure.')choiceRequested=true;
 instruments.observe(before,s,controls.input.precision);if(s.mode!==before.mode)controls.resetMode();audio.observe(before,s);if(s.hostile&&s.notice==='disabled')report('Road vehicle disabled. Use Recover at Garage 09 below to return with your cargo and recorded progress.');else if(messages[s.notice])report(messages[s.notice]);else if(s.hostile&&s.notice!==before.notice&&s.notice!=='none')report(s.notice.startsWith('genesis-')?s.notice.replace('genesis-','').replaceAll('-',' '):s.notice);else if(s.genesis&&s.notice!==before.notice)report(s.notice.replace('genesis-','').replaceAll('-',' '));}
// The first animation frame after each resume establishes the time baseline.
function loop(now){if(!active)return;try{const elapsed=(now-(previous??now))/1000;invariant(Number.isFinite(elapsed)&&elapsed>=0,'INV-TIME-002','Frame elapsed');clock.advance(Math.min(elapsed,.1),tick);previous=now;if(canContinueSegment()){continueSegment();clock.setPaused(false);}draw();hud();if(!range&&choiceRequested){choiceRequested=false;hostileUI.openChoice();return;}if(ended()){pause();report(range?'Practice finished. Return to the Armoury to compare scorecards.':run.state.phase==='complete'?'Campaign complete. Export your verified run or save.':run.state.phase==='dead'?run.state.hostile?'Courier down. Recover at Garage 09 below.':'Courier down. Export or restart.':run.state.phase==='crashed'?run.state.hostile?'Aircraft disabled. Recover at Garage 09 below.':'Aircraft disabled. Export or restart.':run.state.phase==='checkpoint'?'Segment complete. Save, then use Continue in the Free City panel.':'Tick budget exhausted. Export or restart.');}else frame=requestAnimationFrame(loop);}catch(e){fail(e);}}
function graphics(){try{view=new StreetView(canvas,{profile:graphicsProfile,geometry:run.world,freeCity:Boolean(run.state.freeCity),generatedWorld:run.generatedWorld,hostileCatalogue:run.hostileCatalogue});draw();hud();}catch(e){view?.dispose();view=null;fail(e);}}
$('play').addEventListener('pointerdown',e=>{if(active&&e.button===0&&e.isPrimary)e.preventDefault();});
function toggle(){
 if(workshop?.practiceActive)return;
 if(active){pause();return;}
 if(canContinueSegment()){try{continueSegment();}catch(error){fail(error);return;}}
 if((range?!rangeView||rangeFault:!view||faulted)||ended())return;
 importId++;controls?.reset();active=true;clock.setPaused(false);previous=null;
 canvas.focus({preventScroll:true});canvas.scrollIntoView({block:'nearest',behavior:'instant'});hud();frame=requestAnimationFrame(loop);
}
$('play').onclick=e=>{const starting=!active;toggle();if(starting&&active&&e.detail>0&&e.pointerType!=='touch'&&!controls.input.profile.touch)controls.acquire();};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('game').requestFullscreen();}catch(e){report('Fullscreen unavailable: '+e.message);}};
$('reset').onclick=()=>storageAction(()=>{
 const candidate=run.state.genesis?new Seclusion(run.state.genesis.spec.seed,run.edition,undefined,run.state.genesis.spec):[FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES].includes(run.edition)?new Seclusion(2096,run.edition):newCampaign();install(candidate);report('New campaign started.');
});
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([run.exportRun()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='seclusion-city-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async e=>{const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>FREE_CITY_MAX_BYTES)throw RangeError('Replay byte limit');const text=await f.text();if(token!==importId)return;const identity=JSON.parse(text)?.rules;const s=identity==='seclusion.foundation.v1'?verifyFoundation(text):identity==='seclusion.streets.v1'?verifyStreets(text):identity==='seclusion.boots.v1'?verifyBoots(text):identity==='seclusion.air.v1'?verifyAir(text):identity==='seclusion.underworld.v1'?verifyUnderworld(text):identity==='seclusion.signal.v1'?verifySignal(text):verifyCity(text);report('Verified '+s.tick+' ticks · '+(s.mission?.status??s.phase));}catch(error){if(token===importId)report(error.message);}};
controls=bindInput({canvas,active:()=>active,pause,toggle,report,mode:()=>range?'ground':run.state.mode,mountedWeapons});
window.addEventListener('blur',pause);canvas.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();rangeView?.dispose();rangeView=null;view?.dispose();view=null;hud();report('Graphics lost. Simulation paused.');});
canvas.addEventListener('webglcontextrestored',()=>{if(range)rangeView=new RangeView(canvas,graphicsProfile);graphics();if(view)report('Graphics restored. Resume when ready.');});
$('graphics-profile').onchange=()=>{pause();graphicsProfile=$('graphics-profile').value;view?.dispose();view=null;if(range){rangeView?.dispose();rangeView=new RangeView(canvas,graphicsProfile);}graphics();try{localStorage.setItem('seclusion.graphics.v1',graphicsProfile);}catch(e){report(e.message);}};
$('reduce-motion').onchange=()=>{reduced=$('reduce-motion').checked;render();try{localStorage.setItem('seclusion.motion.v1',reduced?'reduced':'full');}catch(e){report(e.message);}};
const observer=new ResizeObserver(render);observer.observe(canvas);
window.addEventListener('pagehide',e=>{pause();if(!e.persisted){controls.dispose();audio.dispose();cityPanel?.dispose();workshop?.dispose();importId++;observer.disconnect();rangeView?.dispose();rangeView=null;view?.dispose();view=null;}});
function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function install(candidate){pause();importId++;if(range)leaveRange();run=candidate;choiceRequested=false;instruments.reset();faulted=false;clock.reset();view?.dispose();view=null;graphics();bench?.compare();report('Campaign restored · tick '+run.state.tick+(candidate.edition!==run.edition?' · verified historical checkpoint':''));}
function storageAction(fn){pause();importId++;try{fn();return true;}catch(error){report(error.message);return false;}}
$('save-local').onclick=()=>storageAction(()=>{if(faulted)throw Error('Faulted run: export last valid replay or restore a save before writing.');saveLocal(localStorage,run);rememberCity();report('Campaign saved locally. Previous valid slot retained.');});
$('load-local').onclick=()=>storageAction(()=>install(loadLocal(localStorage,false,localStorage.getItem(HOSTILE_SLOT)!==null?HOSTILE_SLOT:localStorage.getItem(GENESIS_SLOT)!==null?GENESIS_SLOT:localStorage.getItem(PLAYABILITY_SLOT)!==null?PLAYABILITY_SLOT:localStorage.getItem(MACHINE_SLOT)!==null?MACHINE_SLOT:localStorage.getItem(FREE_CITY_SLOT)!==null?FREE_CITY_SLOT:localStorage.getItem(PATROL_SLOT)!==null?PATROL_SLOT:ARMOURY_SLOT)));
$('load-backup').onclick=()=>storageAction(()=>install(loadLocal(localStorage,true,localStorage.getItem(HOSTILE_SLOT+'.backup')!==null?HOSTILE_SLOT:localStorage.getItem(GENESIS_SLOT+'.backup')!==null?GENESIS_SLOT:localStorage.getItem(PLAYABILITY_SLOT+'.backup')!==null?PLAYABILITY_SLOT:localStorage.getItem(MACHINE_SLOT+'.backup')!==null?MACHINE_SLOT:localStorage.getItem(FREE_CITY_SLOT+'.backup')!==null?FREE_CITY_SLOT:localStorage.getItem(PATROL_SLOT+'.backup')!==null?PATROL_SLOT:ARMOURY_SLOT)));
$('enable-patrols').onclick=()=>storageAction(()=>{if(range)throw Error('Leave the range first.');if([PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(run.edition)){report('Patrols already enabled.');return;}if(run.state.phase!=='running')throw Error('A completed or failed campaign cannot be reopened. Restart for a new patrol campaign.');const verified=importCampaign(run.exportRun());install(Seclusion.continuePatrol(verified));report('Patrols enabled from a verified Armoury checkpoint. Original v4 save unchanged.');});
$('migrate-v3').onclick=()=>storageAction(()=>install(loadLocal(localStorage)));
$('migrate-v3backup').onclick=()=>storageAction(()=>install(loadLocal(localStorage,true)));
$('migrate-local').onclick=()=>storageAction(()=>install(loadLegacy(localStorage)));
$('migrate-backup').onclick=()=>storageAction(()=>install(loadLegacy(localStorage,true)));
$('replace-damaged').onclick=()=>storageAction(()=>{if(faulted)throw Error('Faulted run: restore or restart before writing.');if(!confirm('Archive a damaged stored slot and save the current campaign?'))return;saveLocal(localStorage,run,{recover:true});rememberCity();report('Campaign saved. Any damaged slot was archived.');});
$('night-depart').onclick=async()=>{
 pause();const source=run,button=$('night-depart');button.disabled=true;
 try{
  if(range||workshop?.practiceActive)throw Error('Return to your campaign before departing.');
  if(faulted||source.fault)throw Error('Restore a verified city checkpoint before departure.');
  requireNightDeparture(source.state);
  const ticket=await stageDeparture(source.exportRun());
  if(source!==run)throw Error('Campaign changed. Select your departure again.');
  location.assign('./long-night/?departure='+encodeURIComponent(ticket));
 }catch(e){report(e.message);}finally{button.disabled=false;}
};
$('export-save').onclick=()=>storageAction(()=>download('seclusion-campaign.json',encodeSave(run)));
function readSelectedSlot(){
 const key=$('stored-slot').value;
 const known=[HOSTILE_SLOT,GENESIS_SLOT,PLAYABILITY_SLOT,MACHINE_SLOT,FREE_CITY_SLOT,PATROL_SLOT,ARMOURY_SLOT,SLOT].some(slot=>
  key===slot||key===slot+'.backup'||key===slot+'.damaged');
 if(!known)throw Error('Invalid slot');
 const raw=localStorage.getItem(key);
 if(raw===null)throw Error('Slot empty');
 return raw;
}
$('load-stored').onclick=()=>storageAction(()=>install(decodeSave(readSelectedSlot())));
$('export-stored').onclick=()=>storageAction(()=>download('seclusion-stored-slot.json',readSelectedSlot()));
$('load-save').onchange=async e=>{pause();const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>FREE_CITY_SAVE_LIMIT)throw RangeError('Save byte limit');const raw=await f.text();if(token!==importId)return;install(importCampaign(raw));}catch(error){if(token===importId)report(error.message);}};
$('audio-enable').onclick=async()=>{await audio.enable();audioHUD();};
$('audio-disable').onclick=()=>{audio.disable();audioHUD();};
function levels(){audio.setLevels(Number($('music-volume').value)/100,Number($('effects-volume').value)/100,$('mute').checked);audioHUD();}
for(const id of ['music-volume','effects-volume','mute'])$(id).addEventListener('input',levels);
$('export-track').onclick=()=>{pause();try{const id=$('track-select').value,bytes=trackWav(id),url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));const link=document.createElement('a');link.href=url;link.download='seclusion-'+id+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report('Original score exported.');}catch(error){report(error.message);}};
function leaveRange(){
 if(!range)return;pause();bench.remember(range);rangeView?.dispose();rangeView=null;range=null;rangeFault=false;
 clock.reset();instruments.reset();render();hud();bench.compare();$('armoury').open=true;$('range-enter').focus();
}
function enterRange(config,seed,layout,event){
 if(range)leaveRange();pause();
 const candidate=new RangeRun(config,seed,layout,run.state.hostile?RANGE_HOSTILE:RANGE),display=new RangeView(canvas,graphicsProfile);
 range=candidate;rangeView=display;rangeFault=false;clock.reset();instruments.reset();render();hud();
 canvas.scrollIntoView({block:'center'});toggle();
 if(event.detail>0&&event.pointerType!=='touch'&&!controls.input.profile.touch)controls.acquire();
}
bench=bindWorkbench({campaign:()=>run.state,transact:(op,config)=>{
 if(range)return {ok:false,reason:'Return from the range first.'};
 pause();const previous=run.state.gear?.equipped;
 if(!previous)return {ok:false,reason:'This historical campaign retains its original equipment rules. Continue with current gameplay in Load Game to use the Armoury.'};
 try{const result=run.equipment(op,config);
  if(result.ok&&op==='equip')instruments.equip(run.state.tick,appearance(previous));render();hud();return result;
 }catch(e){if(run.fault)fail(e);throw e;}
},statistics:(config,s)=>s.hostile?hostileWeaponStats(config):legacyStats(config),title:frame=>run.state.hostile?hostileWeaponStats({...standard,frame}).label:weaponLabel(frame),enter:enterRange,leave:leaveRange,replay:()=>range?.exportRun(),download});
$('armoury-link').onclick=()=>{pause();$('armoury').open=true;bench.compare();};
if(location.hash==='#armoury')$('armoury').open=true;
cityPanel=bindFreeCity({getRun:()=>run,pause,report,
 transact:record=>{if(range)return {ok:false,reason:'Leave the virtual range first.'};try{const result=run.cityAction(record);render();hud();return result;}catch(error){if(run.fault)fail(error);throw error;}},
 start:()=>{install(new Seclusion(2096,FREE_CITY_RULES));return {ok:true,reason:'Free City started. The original campaign and eight optional jobs share this world.'};},
 continueRun:()=>{if(range)throw Error('Leave the virtual range first.');const resume=run.edition===HOSTILE_RULES?Seclusion.continueHostile:run.edition===GENESIS_RULES?Seclusion.continueGenesis:run.edition===PLAYABILITY_RULES?Seclusion.continuePlayability:run.edition===MACHINE_RULES?Seclusion.continueMachines:Seclusion.continueFreeCity;const candidate=resume(importCampaign(run.exportRun()));install(candidate);return {ok:true,reason:'Verified continuation installed. Original saves remain in their own slots.'};}
});
workshop=bindMachineWorkshop({
 getRun:()=>range?null:run,
 pause:()=>{pause();importId++;},report,
 transact:record=>{
  if(range||workshop?.practiceActive)return {ok:false,reason:'Return from practice first.'};
  try{
   const result=run.machineAction(record);
   render();hud();return result;
  }catch(error){if(run.fault)fail(error);throw error;}
 },
 continueRun:()=>{
  if(range||workshop?.practiceActive)throw Error('Return from practice first.');
  install((run.edition===HOSTILE_RULES?Seclusion.continueHostile:run.edition===GENESIS_RULES?Seclusion.continueGenesis:run.edition===PLAYABILITY_RULES?Seclusion.continuePlayability:Seclusion.continueMachines)(importCampaign(run.exportRun())));
  return {ok:true,reason:'Machine Garage enabled in a verified campaign.'};
 }
});
hostileUI=bindHostileControls({getRun:()=>run,pause,report,resume:toggle,transact:record=>{if(range||workshop?.practiceActive)return {ok:false,reason:'Return from practice first.'};try{const result=run.hostileAction(record);render();hud();return result;}catch(error){if(run.fault)fail(error);return {ok:false,reason:error.message};}}});
graphics();

const nightReturn=new URL(location.href).searchParams.get('nightReturn');
if(nightReturn){
 const generation=++importId;
 readDeparture(nightReturn).then(text=>{
  if(generation!==importId)return;
  install(importCampaign(text));
  const back=$('night-journal');back.href='./long-night/?resumeTicket='+encodeURIComponent(nightReturn);
  back.textContent='Return to your Long Night journal';
 }).catch(error=>{if(generation===importId)report(error.message);});
}

// Ordinary play does not require choosing a historical replay edition.
$('vault').append($('historical-city-entry'));
function openPanel(id){pause();const panel=$(id);panel.open=true;panel.scrollIntoView({block:'start'});panel.querySelector('summary')?.focus();}
$('menu-settings').onclick=()=>openPanel('settings');
$('menu-load').onclick=()=>openPanel('vault');
$('menu-creator').onclick=()=>openPanel('creator-tools');
$('menu-practice').onclick=()=>{openPanel('armoury');bench.compare();$('range-enter').focus();};
$('new-game').onclick=e=>{install(newCampaign());toggle();audio.enable().then(()=>audioHUD());if(active&&e.detail>0&&e.pointerType!=='touch'&&!controls.input.profile.touch)controls.acquire();report('Your carbine is loaded. Approach the gold Garage terminal and press E to choose your operation. Supplies and an armed car are waiting nearby.');};
function rememberCity(){try{localStorage.setItem('seclusion.last-session.v1','city');}catch{/* Optional menu preference; the verified save already succeeded. */}}
$('continue-game').onclick=e=>{let redirected=false;const loaded=storageAction(()=>{const slot=[HOSTILE_SLOT,GENESIS_SLOT,PLAYABILITY_SLOT,MACHINE_SLOT,FREE_CITY_SLOT,PATROL_SLOT,ARMOURY_SLOT,SLOT].find(key=>localStorage.getItem(key)!==null);const night=localStorage.getItem('seclusion.campaign.v10.long-night')!==null||localStorage.getItem('seclusion.campaign.v8.long-night')!==null;if(night&&(localStorage.getItem('seclusion.last-session.v1')==='night'||!slot)){redirected=true;location.assign('./long-night/?resume=1');return;}if(!slot)throw Error('No saved campaign yet. Choose New Game or Load Game.');install(loadLocal(localStorage,false,slot));});if(loaded&&!redirected&&!faulted&&!ended()){$('game').scrollIntoView({block:'start'});report('Saved campaign loaded. Press Resume to continue.');}};
$('continue-playability').onclick=()=>storageAction(()=>{install(Seclusion.continueHostile(importCampaign(run.exportRun())));report('Verified continuation: existing resources retained. Visit the marked Garage 09 supply station if empty.');});

// Explicit Foundry playtest: staged settings only, admitted into a fresh campaign.
if(new URL(location.href).searchParams.get('genesis')==='preview'){storageAction(()=>{const raw=sessionStorage.getItem('seclusion.genesis.preview.v1');if(!raw||raw.length>32768)throw Error('No valid staged world. Return to Foundry and select Play this city.');const spec=admitCitySpec(JSON.parse(raw));install(new Seclusion(spec.seed,HOSTILE_RULES,undefined,spec));report('Foundry city loaded. Press Start to play. Your stored campaigns are unchanged.');});}

function openWorldMap(){if(!run.state.genesis)return;pause();$('world-map-objective').textContent=$('objective').textContent;$('world-map').showModal();drawGenesisMap($('world-map-canvas'),run,{full:true});}
$('world-map-open').onclick=openWorldMap;$('world-map-close').onclick=()=>$('world-map').close();document.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&e.target===canvas){e.preventDefault();openWorldMap();}});
