// SPDX-License-Identifier: Apache-2.0
import {HybridView,GroundClock,orientation} from '../vendor/fpsjs/modules/sdk/index.js';
import {scene} from './scene.js';
import {Foundation,verifyRun,MAX_BYTES} from './state.js';
const $=id=>document.getElementById(id),canvas=$('view'),clock=new GroundClock(),keys=new Set();
let run=new Foundation(),view=null,active=false,frame=0,previous=0,use=0,importId=0;
const report=s=>{$('status').textContent=s;};
const ended=()=>['complete','timeout'].includes(run.state.phase);
function hud(){
 const s=run.state,target=s.phase==='recover'?scene.relays[0]:scene.exit;
 $('state').textContent=(ended()?s.phase:active?'Live':'Paused')+' · tick '+s.tick+' · '+s.mode+' · token '+s.inventory.length;
 $('objective').textContent=s.phase==='complete'?'Dispatch delivered':s.phase==='timeout'?'Time expired':(s.phase==='recover'?'Recover dispatch':'Reach checkpoint')+' · '+Math.hypot(s.position[0]-target[0],s.position[1]-target[1]).toFixed(1)+' m';
 $('play').textContent=active?'Pause':s.tick?'Resume':'Start';$('play').disabled=!view||ended();
}
function draw(){if(!view)return;const s=run.state;view.setRelays(s.inventory.length?1:0);view.draw([s.position[0],1.59,s.position[1]],orientation(s.yaw,s.pitch),'mesh');}
function pause(){active=false;cancelAnimationFrame(frame);clock.setPaused(true);keys.clear();use=0;hud();}
function fail(e){pause();report(String(e.message||e));}
function render(){try{draw();}catch(e){fail(e);}}
function tick(){if(ended())return;const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));run.step([axis('KeyD','KeyA'),axis('KeyW','KeyS'),8*axis('ArrowLeft','ArrowRight'),6*axis('KeyI','KeyK'),use]);use=0;}
function loop(now){if(!active)return;try{clock.advance(Math.max(0,(now-previous)/1000),tick);previous=now;draw();hud();if(ended()){pause();report(run.state.phase==='complete'?'Foundation route complete. Export your replay.':'Tick budget exhausted.');}else frame=requestAnimationFrame(loop);}catch(e){fail(e);}}
function graphics(){try{view=new HybridView(canvas,scene);draw();hud();}catch(e){view?.dispose();view=null;fail(e);}}
// Keep the running canvas focused through primary pointer activation of Pause.
// Otherwise the native focus transfer pauses on blur before click can toggle.
// Keyboard focus changes and all unrelated canvas/window blurs still pause.
$('play').addEventListener('pointerdown',e=>{if(active&&e.button===0&&e.isPrimary)e.preventDefault();});
$('play').onclick=()=>{if(active){pause();return;}if(!view||ended())return;active=true;clock.setPaused(false);previous=performance.now();canvas.focus();hud();frame=requestAnimationFrame(loop);};
$('reset').onclick=()=>{pause();importId++;run=new Foundation();clock.reset();report('');render();hud();};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([run.exportRun()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='seclusion-foundation-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async e=>{const token=++importId,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>MAX_BYTES)throw RangeError('Replay byte limit');const text=await f.text();if(token!==importId)return;const s=verifyRun(text);report('Verified '+s.tick+' ticks · '+s.phase);}catch(error){if(token===importId)report(error.message);}};
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyI','KeyK','KeyE']);
window.addEventListener('keydown',e=>{if(e.code==='Escape'&&active){pause();return;}if(!active||document.activeElement!==canvas||!codes.has(e.code))return;e.preventDefault();keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)use=1;});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);canvas.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();view=null;hud();report('Graphics lost. Simulation paused.');});
canvas.addEventListener('webglcontextrestored',()=>{graphics();if(view)report('Graphics restored. Resume when ready.');});
const observer=new ResizeObserver(render);observer.observe(canvas);
window.addEventListener('pagehide',e=>{pause();if(!e.persisted){importId++;observer.disconnect();view?.dispose();view=null;}});
graphics();
