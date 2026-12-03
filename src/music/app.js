// SPDX-License-Identifier: Apache-2.0
import {GroundClock} from '../../vendor/fpsjs/modules/sdk/index.js';
import {SignalLost,verifySignal,MAX_BYTES} from '../signal/state.js';
import {verifyUnderworld} from '../underworld/state.js';
import {LOGS,DECODED,ENDINGS} from '../signal/story.js';
import {verifyAir} from '../air/state.js';
import {CAPACITY,rank,repairPrice} from '../underworld/economy.js';
import {encodeSave,importCampaign,loadLegacy,saveLocal,loadLocal,SAVE_LIMIT,SLOT,BACKUP,QUARANTINE} from '../signal/save.js';
import {GARAGE,DROP,DOOR,GUARD,PAD,SURVEY,world} from '../air/scene.js';
import {StreetView} from '../air/view.js';
import {verifyRun as verifyFoundation} from '../state.js';
import {verifyStreets} from '../streets/state.js';
import {verifyBoots} from '../boots/state.js';
import {MachineAudio} from './player.js';
import {TRACKS,trackWav} from './score.js';
import {trackFor} from './events.js';
const $=id=>document.getElementById(id),canvas=$('view'),map=$('map'),ctx=map.getContext('2d'),clock=new GroundClock(),keys=new Set();
let run=new SignalLost(),view=null,active=false,frame=0,previous=0,use=0,reload=0,action=0,importId=0;
const audio=new MachineAudio();
const report=s=>{$('status').textContent=s;},ended=()=>run.state.phase!=='running';
const messages={'terminal-required':'Find the terminal at the VTOL pad market, on foot.','signal-incomplete':'Recover all three intercepted records, return the core and land the survey.','deck-connected':'Cyberdeck connected. Enter the three carriers in recorded order.','deck-required':'Connect with H first.','deck-disconnected':'Cyberdeck disconnected.','carrier-mismatch':'Carrier mismatch. Sequence reset; retry using your journal.','carrier-accepted':'Carrier accepted.','archive-decoded':'Archive decoded. Choose B for Guild or N for Black Circuit.','decode-required':'Decode the archive first.','story-complete':'Signal Lost concluded. See the journal.','salvaged':'Salvage recovered.','sold-guild':'Sold to the Free Haulers Guild.','sold-syndicate':'Sold to the Black Circuit.','no-salvage':'No available salvage.','cargo-full':'Cargo full.','market-required':'Visit the market beside the VTOL pad.','service-required':'Visit Garage 09 or the pad market.','ground-required':'Disembark before trading.','asset-unavailable':'Asset must be parked nearby.','undamaged':'Asset already at full hull.','insufficient':'Insufficient credits.','car-repaired':'Car repaired.','air-repaired':'VTOL repaired.','ammo-full':'Reserve ammunition full.','ammo-bought':'Six reserve rounds purchased.','healthy':'Health already full.','healed':'Medical treatment applied.',launched:'VTOL engaged. Q climbs, Z descends. Survey the cyan ring.','launch-rejected':'Launch path obstructed.','landing-rejected':'Landing rejected: return to pad, stop, descend and clear the exit.',landed:'Landed. Aircraft parked.','survey-complete':'Survey recovered. All three domains complete.',surveyed:'Survey recorded. Return to the pad.','air-impact':'Airframe contact — check hull integrity.','door-open':'Annex unlocked. Neutralise the sentry.','guard-hit':'Sentry hit.','guard-down':'Sentry disabled. Recover the relay core.','guard-attack':'Sentry fire — health reduced.','core-recovered':'Relay core recovered. Return to your car.','annex-complete':'Annex recovered. Vehicle control restored.','reloaded':'Magazine replenished.','empty':'Magazine empty. Press R to reload.','shot':'Discharge.',accepted:'Contract accepted. Board your vehicle.',entered:'Vehicle control engaged.',exited:'On foot. Vehicle remains parked.',delivered:'Dispatch delivered. 150 credits received.',impact:'Impact — check hull integrity.',disabled:'Vehicle disabled. Restart to retry.', 'blocked-exit':'Exit blocked. Move to an open area.', 'stop-first':'Stop the vehicle before interacting.', 'out-of-reach':'Nothing within reach.'};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function hud(){
 const s=run.state,v=s.vehicle,m=s.mission.status,a=s.aircraft;
 const el=$('state');el.textContent=(ended()?s.phase.toUpperCase():active?'Live':'Paused')+' · tick '+s.tick+' · '+s.mode.toUpperCase();
 Object.assign(el.dataset,{tick:s.tick,mode:s.mode,speed:s.mode==='air'?a.speed:v.speed,z:s.position[1],contract:m,credits:s.credits,notice:s.notice,x:s.position[0],carZ:v.position[1],annex:s.annex.status,guard:s.annex.guardHP,health:s.health,mag:s.weapon.mag,reserve:s.weapon.reserve,shots:s.weapon.shots,altitude:a.altitude,airMission:a.mission,airHull:a.hull,airX:a.position[0],airZ:a.position[1],xp:s.economy.xp,rank:rank(s.economy),guild:s.economy.factions.guild,syndicate:s.economy.factions.syndicate,salvageAnnex:s.economy.salvage.annex,salvageSurvey:s.economy.salvage.survey,logs:s.story.logs,connected:s.story.connected,progress:s.story.progress,failures:s.story.failures,decoded:s.story.decoded,ending:s.story.ending??''});
 $('objective').textContent=m==='available'?'Accept dispatch at garage · '+dist(s.position,GARAGE).toFixed(1)+' m':m==='carrying'?(s.mode==='ground'?'Board vehicle · '+dist(s.position,v.position).toFixed(1)+' m':'Checkpoint · '+dist(s.position,DROP).toFixed(1)+' m'):s.annex.status==='locked'?(s.mode==='street'?'Park and exit · Relay Annex':'Open annex door · '+dist(s.position,DOOR).toFixed(1)+' m'):s.annex.status==='breach'?(s.annex.guardHP?'Disable sentry · F fires':'Recover relay core · '+dist(s.position,GUARD).toFixed(1)+' m'):s.annex.status==='recovered'?'Return to vehicle · '+dist(s.position,v.position).toFixed(1)+' m':s.mode==='air'?(a.mission==='ready'?'Survey ring · '+Math.hypot(a.position[0]-SURVEY[0],a.altitude-SURVEY[1],a.position[1]-SURVEY[2]).toFixed(1)+' m':'Return to pad · '+dist(a.position,PAD).toFixed(1)+' m'):a.mission==='complete'?(s.story.ending?'Signal Lost complete · free roam':s.story.decoded?'Choose who receives the archive · B / N at terminal':'Decode the intercepted signal · H at pad terminal'):s.mode==='street'?'Park and exit · VTOL pad':'Board VTOL · '+dist(s.position,PAD).toFixed(1)+' m';
 $('vehicle').textContent='HULL '+v.hull+'% · '+Math.round(Math.abs(v.speed)*3.6)+' km/h · '+s.credits+' CR · Cargo '+s.inventory.length;
 $('flight').textContent=s.mode==='air'?'ALT '+a.altitude.toFixed(1)+' m · '+Math.round(Math.abs(a.speed)*3.6)+' km/h · AIR HULL '+a.hull+'%':'VTOL '+a.mission.toUpperCase();
 const e=s.economy;$('economy').textContent='RANK '+rank(e)+' · XP '+e.xp+' · GUILD '+e.factions.guild+' · BLACK CIRCUIT '+e.factions.syndicate+' · CARGO '+s.inventory.length+'/'+CAPACITY(e)+' ['+(s.inventory.join(', ')||'empty')+'] · SALVAGE '+e.salvage.annex+'/'+e.salvage.survey;
 $('prices').textContent='Car repair '+repairPrice(e,v.hull)+' CR · VTOL repair '+repairPrice(e,a.hull)+' CR · Ammo 24 CR · Treatment 20 CR';
 updateJournal(s.story);audioHUD(s);
 $('combat').textContent='HP '+s.health+' · AMMO '+s.weapon.mag+'/'+s.weapon.reserve+' · SENTRY '+s.annex.guardHP+'/3';$('weapon').hidden=s.mode!=='ground';
 $('play').textContent=active?'Pause':s.tick?'Resume':'Start';$('play').disabled=!view||ended();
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
function drawMap(){if(!ctx)return;const s=run.state,air=s.mode==='air',scale=air?.8:3,x=p=>air?(p+64)*scale+9:(p+16)*scale+12,z=p=>air?(p+72)*scale+48:(p+36)*scale+8;
 ctx.fillStyle='#0b151d';ctx.fillRect(0,0,map.width,map.height);
 ctx.fillStyle='#263840';for(const b of world.boxes){if(b.min[1]>=1.8)continue;ctx.fillRect(x(b.min[0]),z(b.min[2]),b.size[0]*scale,b.size[2]*scale);}
 for(const [p,col] of [[GARAGE,'#eeb06d'],[DROP,'#75e5d9'],[DOOR,s.annex.doorOpen?'#75e5d9':'#d97850'],[GUARD,s.annex.guardHP?'#e05b48':'#65d6ad'],[PAD ,'#68a9df'],...(air&&s.aircraft.mission==='ready'?[[[SURVEY[0],SURVEY[2]],'#77f1d5']]:[])]){ctx.fillStyle=col;ctx.fillRect(x(p[0])-3,z(p[1])-3,6,6);}
 const a=s.aircraft;ctx.fillStyle='#68a9df';ctx.fillRect(x(a.position[0])-3,z(a.position[1])-3,6,6);
 const v=s.vehicle;ctx.save();ctx.translate(x(v.position[0]),z(v.position[1]));ctx.rotate(-v.yaw);ctx.fillStyle='#f2be78';ctx.fillRect(-3,-5,6,10);ctx.restore();
 ctx.fillStyle='#ecf7f5';ctx.beginPath();ctx.arc(x(s.position[0]),z(s.position[1]),2.5,0,2*Math.PI);ctx.fill();
 ctx.strokeStyle='#ecf7f5';ctx.beginPath();ctx.moveTo(x(s.position[0]),z(s.position[1]));ctx.lineTo(x(s.position[0])-Math.sin(s.yaw)*8,z(s.position[1])-Math.cos(s.yaw)*8);ctx.stroke();
}
function draw(){view?.draw(run.state);drawMap();}
function pause(){audio.pause();active=false;cancelAnimationFrame(frame);clock.setPaused(true);keys.clear();use=reload=action=0;hud();}
function fail(e){pause();report(String(e.message||e));}
function render(){try{draw();}catch(e){fail(e);}}
function tick(){if(ended())return;const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b)),before=run.state;
 const s=run.step([axis('KeyD','KeyA'),axis('KeyW','KeyS'),8*axis('ArrowLeft','ArrowRight'),6*axis('KeyI','KeyK'),use,Number(keys.has('Space')),Number(keys.has('KeyF')),reload,axis('KeyQ','KeyZ'),action]);use=reload=action=0;
 if(s.mode!==before.mode)keys.clear();audio.observe(before,s);if(messages[s.notice])report(messages[s.notice]);}
function loop(now){if(!active)return;try{clock.advance(Math.max(0,(now-previous)/1000),tick);previous=now;draw();hud();if(ended()){pause();report(run.state.phase==='dead'?'Courier down. Export or restart.':run.state.phase==='crashed'?'Aircraft disabled. Export or restart.':'Tick budget exhausted. Export or restart.');}else frame=requestAnimationFrame(loop);}catch(e){fail(e);}}
function graphics(){try{view=new StreetView(canvas);draw();hud();}catch(e){view?.dispose();view=null;fail(e);}}
$('play').addEventListener('pointerdown',e=>{if(active&&e.button===0&&e.isPrimary)e.preventDefault();});
$('play').onclick=()=>{if(active){pause();return;}if(!view||ended())return;importId++;active=true;clock.setPaused(false);previous=performance.now();canvas.focus();hud();frame=requestAnimationFrame(loop);};
$('reset').onclick=()=>{pause();importId++;run=new SignalLost();clock.reset();report('');render();hud();};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([run.exportRun()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='seclusion-signal-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async e=>{const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>MAX_BYTES)throw RangeError('Replay byte limit');const text=await f.text();if(token!==importId)return;const identity=JSON.parse(text)?.rules;const s=identity==='seclusion.foundation.v1'?verifyFoundation(text):identity==='seclusion.streets.v1'?verifyStreets(text):identity==='seclusion.boots.v1'?verifyBoots(text):identity==='seclusion.air.v1'?verifyAir(text):identity==='seclusion.underworld.v1'?verifyUnderworld(text):verifySignal(text);report('Verified '+s.tick+' ticks · '+(s.mission?.status??s.phase));}catch(error){if(token===importId)report(error.message);}};
const economicKeys=new Map([...Array.from({length:7},(_,i)=>['Digit'+(i+1),i+1]),['KeyH',8],['Digit8',9],['Digit9',10],['Digit0',11],['KeyT',12],['KeyB',13],['KeyN',14]]);
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyI','KeyK','KeyE','Space','KeyF','KeyR','KeyQ','KeyZ']);
window.addEventListener('keydown',e=>{if(e.code==='Escape'&&active){pause();return;}if(!active||document.activeElement!==canvas||!codes.has(e.code)&&!economicKeys.has(e.code))return;e.preventDefault();if(!e.repeat){keys.add(e.code);if(e.code==='KeyE')use=1;if(e.code==='KeyR')reload=1;if(economicKeys.has(e.code))action=economicKeys.get(e.code);}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);canvas.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();view=null;hud();report('Graphics lost. Simulation paused.');});
canvas.addEventListener('webglcontextrestored',()=>{graphics();if(view)report('Graphics restored. Resume when ready.');});
const observer=new ResizeObserver(render);observer.observe(canvas);
window.addEventListener('pagehide',e=>{pause();if(!e.persisted){audio.dispose();importId++;observer.disconnect();view?.dispose();view=null;}});
function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function install(candidate){pause();importId++;run=candidate;clock.reset();render();hud();report('Campaign restored · tick '+run.state.tick);}
function storageAction(fn){pause();importId++;try{fn();}catch(error){report(error.message);}}
$('save-local').onclick=()=>storageAction(()=>{saveLocal(localStorage,run);report('Campaign saved locally. Previous valid slot retained.');});
$('load-local').onclick=()=>storageAction(()=>install(loadLocal(localStorage)));
$('load-backup').onclick=()=>storageAction(()=>install(loadLocal(localStorage,true)));
$('migrate-local').onclick=()=>storageAction(()=>install(loadLegacy(localStorage)));
$('migrate-backup').onclick=()=>storageAction(()=>install(loadLegacy(localStorage,true)));
$('replace-damaged').onclick=()=>storageAction(()=>{if(!confirm('Archive a damaged stored slot and save the current campaign?'))return;saveLocal(localStorage,run,{recover:true});report('Campaign saved. Any damaged slot was archived.');});
$('export-save').onclick=()=>storageAction(()=>download('seclusion-campaign.json',encodeSave(run)));
$('export-stored').onclick=()=>storageAction(()=>{const key=$('stored-slot').value;if(![SLOT,BACKUP,QUARANTINE].includes(key))throw Error('Invalid slot');const raw=localStorage.getItem(key);if(raw===null)throw Error('Slot empty');download('seclusion-stored-slot.json',raw);});
$('load-save').onchange=async e=>{pause();const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>SAVE_LIMIT)throw RangeError('Save byte limit');const raw=await f.text();if(token!==importId)return;install(importCampaign(raw));}catch(error){if(token===importId)report(error.message);}};
$('audio-enable').onclick=async()=>{await audio.enable();audioHUD();};
$('audio-disable').onclick=()=>{audio.disable();audioHUD();};
function levels(){audio.setLevels(Number($('music-volume').value)/100,Number($('effects-volume').value)/100,$('mute').checked);audioHUD();}
for(const id of ['music-volume','effects-volume','mute'])$(id).addEventListener('input',levels);
$('export-track').onclick=()=>{pause();try{const id=$('track-select').value,bytes=trackWav(id),url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));const link=document.createElement('a');link.href=url;link.download='seclusion-'+id+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report('Original score exported.');}catch(error){report(error.message);}};
graphics();
