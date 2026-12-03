// SPDX-License-Identifier: Apache-2.0
import {GroundClock} from '../../vendor/fpsjs/modules/sdk/index.js';
import {Boots,verifyBoots,MAX_BYTES} from './state.js';
import {GARAGE,DROP,DOOR,GUARD,world} from './scene.js';
import {StreetView} from './view.js';
import {verifyRun as verifyFoundation} from '../state.js';
import {verifyStreets} from '../streets/state.js';
const $=id=>document.getElementById(id),canvas=$('view'),map=$('map'),ctx=map.getContext('2d'),clock=new GroundClock(),keys=new Set();
let run=new Boots(),view=null,active=false,frame=0,previous=0,use=0,reload=0,importId=0;
const report=s=>{$('status').textContent=s;},ended=()=>run.state.phase!=='running';
const messages={'door-open':'Annex unlocked. Neutralise the sentry.','guard-hit':'Sentry hit.','guard-down':'Sentry disabled. Recover the relay core.','guard-attack':'Sentry fire — health reduced.','core-recovered':'Relay core recovered. Return to your car.','annex-complete':'Annex recovered. Vehicle control restored.','reloaded':'Magazine replenished.','empty':'Magazine empty. Press R to reload.','shot':'Discharge.',accepted:'Contract accepted. Board your vehicle.',entered:'Vehicle control engaged.',exited:'On foot. Vehicle remains parked.',delivered:'Dispatch delivered. 150 credits received.',impact:'Impact — check hull integrity.',disabled:'Vehicle disabled. Restart to retry.', 'blocked-exit':'Exit blocked. Move to an open area.', 'stop-first':'Stop the vehicle before interacting.', 'out-of-reach':'Nothing within reach.'};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function hud(){
 const s=run.state,v=s.vehicle,m=s.mission.status;
 const el=$('state');el.textContent=(ended()?s.phase.toUpperCase():active?'Live':'Paused')+' · tick '+s.tick+' · '+s.mode.toUpperCase();
 Object.assign(el.dataset,{tick:s.tick,mode:s.mode,speed:v.speed,z:s.position[1],contract:m,credits:s.credits,notice:s.notice,x:s.position[0],carZ:v.position[1],annex:s.annex.status,guard:s.annex.guardHP,health:s.health,mag:s.weapon.mag,reserve:s.weapon.reserve,shots:s.weapon.shots});
 $('objective').textContent=m==='available'?'Accept dispatch at garage · '+dist(s.position,GARAGE).toFixed(1)+' m':m==='carrying'?(s.mode==='ground'?'Board vehicle · '+dist(s.position,v.position).toFixed(1)+' m':'Checkpoint · '+dist(s.position,DROP).toFixed(1)+' m'):s.annex.status==='locked'?(s.mode==='street'?'Park and exit · Relay Annex':'Open annex door · '+dist(s.position,DOOR).toFixed(1)+' m'):s.annex.status==='breach'?(s.annex.guardHP?'Disable sentry · F fires':'Recover relay core · '+dist(s.position,GUARD).toFixed(1)+' m'):s.annex.status==='recovered'?'Return to vehicle · '+dist(s.position,v.position).toFixed(1)+' m':'Annex recovered · free roam';
 $('vehicle').textContent='HULL '+v.hull+'% · '+Math.round(Math.abs(v.speed)*3.6)+' km/h · '+s.credits+' CR · Cargo '+s.inventory.length;
 $('combat').textContent='HP '+s.health+' · AMMO '+s.weapon.mag+'/'+s.weapon.reserve+' · SENTRY '+s.annex.guardHP+'/3';$('weapon').hidden=s.mode!=='ground';
 $('play').textContent=active?'Pause':s.tick?'Resume':'Start';$('play').disabled=!view||ended();
 $('cockpit').hidden=s.mode!=='street';
}
function drawMap(){if(!ctx)return;const s=run.state,scale=3,x=p=>(p+16)*scale+12,z=p=>(p+36)*scale+8;
 ctx.fillStyle='#0b151d';ctx.fillRect(0,0,map.width,map.height);
 ctx.fillStyle='#263840';for(const b of world.boxes){if(b.min[1]>=1.8)continue;ctx.fillRect(x(b.min[0]),z(b.min[2]),b.size[0]*scale,b.size[2]*scale);}
 for(const [p,col] of [[GARAGE,'#eeb06d'],[DROP,'#75e5d9'],[DOOR,s.annex.doorOpen?'#75e5d9':'#d97850'],[GUARD,s.annex.guardHP?'#e05b48':'#65d6ad']]){ctx.fillStyle=col;ctx.fillRect(x(p[0])-3,z(p[1])-3,6,6);}
 const v=s.vehicle;ctx.save();ctx.translate(x(v.position[0]),z(v.position[1]));ctx.rotate(-v.yaw);ctx.fillStyle='#f2be78';ctx.fillRect(-3,-5,6,10);ctx.restore();
 ctx.fillStyle='#ecf7f5';ctx.beginPath();ctx.arc(x(s.position[0]),z(s.position[1]),2.5,0,2*Math.PI);ctx.fill();
 ctx.strokeStyle='#ecf7f5';ctx.beginPath();ctx.moveTo(x(s.position[0]),z(s.position[1]));ctx.lineTo(x(s.position[0])-Math.sin(s.yaw)*8,z(s.position[1])-Math.cos(s.yaw)*8);ctx.stroke();
}
function draw(){view?.draw(run.state);drawMap();}
function pause(){active=false;cancelAnimationFrame(frame);clock.setPaused(true);keys.clear();use=reload=0;hud();}
function fail(e){pause();report(String(e.message||e));}
function render(){try{draw();}catch(e){fail(e);}}
function tick(){if(ended())return;const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b)),before=run.state.mode;
 const s=run.step([axis('KeyD','KeyA'),axis('KeyW','KeyS'),8*axis('ArrowLeft','ArrowRight'),6*axis('KeyI','KeyK'),use,Number(keys.has('Space')),Number(keys.has('KeyF')),reload]);use=reload=0;
 if(s.mode!==before)keys.clear();if(messages[s.notice])report(messages[s.notice]);}
function loop(now){if(!active)return;try{clock.advance(Math.max(0,(now-previous)/1000),tick);previous=now;draw();hud();if(ended()){pause();report(run.state.phase==='dead'?'Courier down. Export or restart.':'Tick budget exhausted. Export or restart.');}else frame=requestAnimationFrame(loop);}catch(e){fail(e);}}
function graphics(){try{view=new StreetView(canvas);draw();hud();}catch(e){view?.dispose();view=null;fail(e);}}
$('play').addEventListener('pointerdown',e=>{if(active&&e.button===0&&e.isPrimary)e.preventDefault();});
$('play').onclick=()=>{if(active){pause();return;}if(!view||ended())return;active=true;clock.setPaused(false);previous=performance.now();canvas.focus();hud();frame=requestAnimationFrame(loop);};
$('reset').onclick=()=>{pause();importId++;run=new Boots();clock.reset();report('');render();hud();};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([run.exportRun()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='seclusion-boots-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async e=>{const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>MAX_BYTES)throw RangeError('Replay byte limit');const text=await f.text();if(token!==importId)return;const identity=JSON.parse(text)?.rules;const s=identity==='seclusion.foundation.v1'?verifyFoundation(text):identity==='seclusion.streets.v1'?verifyStreets(text):verifyBoots(text);report('Verified '+s.tick+' ticks · '+(s.mission?.status??s.phase));}catch(error){if(token===importId)report(error.message);}};
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyI','KeyK','KeyE','Space','KeyF','KeyR']);
window.addEventListener('keydown',e=>{if(e.code==='Escape'&&active){pause();return;}if(!active||document.activeElement!==canvas||!codes.has(e.code))return;e.preventDefault();if(!e.repeat){keys.add(e.code);if(e.code==='KeyE')use=1;if(e.code==='KeyR')reload=1;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);canvas.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();view=null;hud();report('Graphics lost. Simulation paused.');});
canvas.addEventListener('webglcontextrestored',()=>{graphics();if(view)report('Graphics restored. Resume when ready.');});
const observer=new ResizeObserver(render);observer.observe(canvas);
window.addEventListener('pagehide',e=>{pause();if(!e.persisted){importId++;observer.disconnect();view?.dispose();view=null;}});
graphics();
