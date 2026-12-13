// SPDX-License-Identifier: Apache-2.0
import {ShiftClock} from './clock.js';
import {MachineAudio} from '../music/player.js';
import {Shift,MAX_TICKS,MAX_RECORDING_BYTES} from './run.js';
import {saveShift,SLOT,BACKUP} from './save.js';
import {DISTRICTS,districtAt} from './world.js';
import {directions,drawMap} from './map.js';
import {drivingInput} from './controls.js';
import {drawDashboard} from './dashboard.js';
import {drawSight} from './sight.js';
import {openView} from './view.js';

const $=id=>document.getElementById(id);
const road=$('road'), menu=$('menu'), atlas=$('atlas');
const clock=new ShiftClock(), audio=new MachineAudio();
let run=new Shift(), view=null, hood=false, active=false, busy=false;
let sound=false, status='', expires=0, generation=0;
let cockpit=new URL(location.href).searchParams.get('view')==='cockpit';
const input=drivingInput(road,()=>active,toggle,changeCamera,map,toggleCockpit);
input.setCockpit(cockpit);
const cues={shot:'shot-road-pulse',blast:'hostile-down',pickup:'transfer',delivery:'trade',hit:'hit',impact:'impact',incoming:'hurt'};
const say=message=>{$('message').textContent=message;};
function flash(message,duration=100){status=message;expires=run.state.tick+duration;}

// Project only the street music and engine parameters. The simulation emits
// its own discrete cues and has no dependency on audio initialization.
function tick(command) {
  const s=run.step(input.consume(command));
  if (sound) audio.drive(s.tick,s.vehicle.speed);
  const events=s.effects.filter(e=>e.tick===s.tick);
  if(sound && events.length)audio.effects(events.slice(0,8).map(e=>cues[e.kind]));
  for(const e of events) {
    if(e.kind==='pickup')flash('Passenger aboard · Follow the teal route');
    if(e.kind==='delivery')flash('Fare paid  +150 CR  ·  Hull serviced',150);
    if(e.kind==='blast' && !status)flash('Vehicle down',32);
  }
}
function draw(){
  if(!view)return;
  const s=run.state, v=s.vehicle, guide=directions(run.world,s);
  const camera=view.draw(s,cockpit?'cockpit':hood?'hood':'chase');
  document.body.classList.toggle('cockpit',cockpit);
  $('combat').setAttribute('aria-pressed',String(cockpit));
  if(cockpit){
    drawDashboard($('dashboard'),s,input.steer);
    const lock=drawSight($('sight'),s,run.world,input.aim,view.project);
    road.dataset.lock=lock??'';
    $('aim-mode').textContent=input.aim===undefined?'Assist':'Manual';
  }else road.dataset.lock='';
  const el=road.dataset;
  Object.assign(el,{active,tick:s.tick,seed:run.world.seed,x:v.position[0],z:v.position[1],
    hull:v.hull,kills:s.kills,credits:s.credits,shots:s.shots,fares:s.fares,carrying:s.carrying,
    actors:s.actors.length,hostiles:s.actors.filter(a=>a.kind!=='traffic').length,camera,aim:input.aim??'assist',hits:s.hits});
  $('bank').textContent=s.credits+' CR';
  $('tally').textContent=s.fares+(s.fares===1?' fare':' fares');
  $('order').textContent=s.carrying?'Drop off':'Pick up';
  $('stop').textContent=guide.stop.name;
  $('distance').textContent=guide.distance+' m';
  $('bearing').style.transform='rotate('+guide.bearing+'rad)';
  document.body.style.setProperty('--job',s.carrying?'var(--ice)':'var(--gold)');
  $('district').textContent=DISTRICTS[districtAt(v.position)];
  $('speed').textContent=(v.speed<0?'R ':'')+Math.round(Math.abs(v.speed)*3.6);
  $('health').style.width=v.hull+'%';
  $('health').style.background=v.hull<30?'#ff506e':'var(--ice)';
  $('hull').textContent='Hull '+v.hull;
  $('kills').textContent=s.kills+' down';
  const hit=s.effects.findLast(e=>e.kind==='impact'||e.kind==='incoming');
  $('damage').style.opacity=hit?Math.max(0,1-(s.tick-hit.tick)/18):0;
  if(s.tick>=expires)status='';
  const seconds=Math.ceil((MAX_TICKS-s.tick)/60);
  $('remaining').textContent=Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s left';
  $('notice').textContent=status||(seconds<=60?seconds+' s left in this shift':'');
  drawMap($('radar'),run.world,s,guide,false);
  if(atlas.open) {
    drawMap($('city'),run.world,s,guide,true);
    $('map-label').textContent=$('order').textContent+' · '+guide.stop.name+' · '+guide.distance+' m';
  }
}
function stop(){
  active=false;
  road.dataset.active=false;
  input.reset();audio.pause();clock.reset();
}
function pause(message=''){
  stop();atlas.close();
  const s=run.state;
  $('resume').disabled=!view||!!run.fault||s.phase!=='running';
  $('save').disabled=!!run.fault||s.phase!=='running';
  $('heading').textContent=run.fault?'Shift stopped':s.phase==='wrecked'?'Cab wrecked':
    s.phase==='complete'?'Shift complete':'Shift paused';
  say(message|| (s.phase==='running'?'':s.fares+' fares · '+s.kills+' down · '+s.credits+' CR'));
  if(!menu.open)menu.showModal();
}
function resume(){
  if(!view || busy || run.fault || run.state.phase!=='running' || document.hidden || !document.hasFocus())return;
  menu.close();atlas.close();
  input.reset();clock.reset();active=true;
  road.dataset.active=true;road.focus();
}
function toggle(){
  if(busy)return;
  if(atlas.open)map();
  else if(active)pause();
  else resume();
}
let mapFromMenu=false;
function map(){
  if(busy || !view)return;
  if(atlas.open){
    atlas.close();
    if(mapFromMenu)pause();else resume();
  } else {
    mapFromMenu=menu.open;
    stop();menu.close();atlas.showModal();draw();
  }
}
function changeCamera(){
  if(cockpit)return toggleCockpit();
  hood=!hood;road.focus();draw();
}
function toggleCockpit(){
  if(!active)return;
  cockpit=!cockpit;input.setCockpit(cockpit);
  road.focus();draw();
}
function frame(now){
  try {
    const command=input.command();
    if(active){
      if(!clock.advance(now,()=>{if(run.state.phase==='running')tick(command);})){
        pause('Frame interruption. Resume to continue.');
      }else{
        draw();
        if(run.state.phase!=='running')pause();
      }
    }
  } catch(error){
    if(!run.fault){view?.dispose();view=null;}
    pause(error.message);
  }
  requestAnimationFrame(frame);
}

function install(candidate) {
  const previous=run;
  stop();view?.dispose();view=null;
  try{
    view=openView(road,candidate.world,candidate.state);
    run=candidate;generation++;status='';clock.reset();draw();
    return true;
  }catch(error){
    run=previous;view?.dispose();view=null;
    pause('WebGL 2 unavailable. Retry 3D or return to the main menu. '+error.message);
    return false;
  }
}

function restart(remix){
  if(busy)return;
  const seed=remix?(run.world.seed+1)>>>0:run.world.seed;
  if(install(new Shift(seed)))resume();
}
async function restore(source){
  if(busy)return;
  const token=generation;
  busy=true;say('Checking recorded drive…');
  try{
    const text=await source();
    if(!text)throw Error('No saved shift here yet.');
    const candidate=await Shift.restoreAsync(text);
    if(token===generation && install(candidate))pause('Verified shift loaded.');
  }catch(error){say('Load failed. '+error.message);}
  finally{busy=false;}
}
$('save').onclick=async()=>{
  if(busy||active||run.fault)return;
  busy=true;
  const token=generation;
  try{
    say('Checking previous shift and backup…');
    await saveShift(localStorage,run,()=>token===generation);
    if(token===generation)say('Shift saved on this device.');
  }catch(error){say('Save failed. '+error.message);}
  finally{busy=false;}
};
$('load').onclick=()=>restore(()=>localStorage.getItem(SLOT));
$('backup').onclick=()=>restore(()=>localStorage.getItem(BACKUP));
$('export').onclick=()=>{
  const link=document.createElement('a');
  link.download='stillwater-'+run.world.seed+'-'+run.state.tick+'.json';
  link.href=URL.createObjectURL(new Blob([run.export()],{type:'application/json'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$('import').onclick=()=>{if(!busy)$('file').click();};
$('file').onchange=()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(file)restore(()=>{
    if(file.size>MAX_RECORDING_BYTES)throw Error('Shift recording too large.');
    return file.text();
  });
};
function levels(){audio.setLevels($('music').value/100,$('fx').value/100,!sound);}
$('music').oninput=$('fx').oninput=levels;
$('sound').onclick=async()=>{
  if(sound){sound=false;audio.disable();}
  else if(await audio.enable())sound=true;
  else flash('Audio unavailable');
  levels();
  $('sound').setAttribute('aria-pressed',String(sound));
  $('speaker').setAttribute('d',sound?'M16 8q4 4 0 8M19 5q7 7 0 14':'m16 9 6 6m0-6-6 6');
  if(active)road.focus();
};
$('combat').onclick=toggleCockpit;
$('aim-tip').onclick=()=>{input.assist();road.focus();};
$('pause').onclick=toggle;$('resume').onclick=resume;$('camera').onclick=changeCamera;
$('open-map').onclick=$('map').onclick=$('close-map').onclick=map;
$('restart').onclick=()=>restart(false);$('remix').onclick=()=>restart(true);
$('restore-view').onclick=()=>{if(!busy&&install(run))pause('3D view restored.');};
for (const dialog of [menu,atlas])dialog.oncancel=e=>{e.preventDefault();toggle();};
function blur(){if(active||atlas.open)pause();}
window.addEventListener('blur',blur);
document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
window.addEventListener('resize',()=>{view?.resize();draw();});
road.addEventListener('webglcontextlost',e=>{
  e.preventDefault();generation++;view?.dispose();view=null;pause('Graphics lost. Waiting for recovery.');
});
road.addEventListener('webglcontextrestored',()=>{if(install(run))pause('Graphics restored.');});
window.addEventListener('pagehide',e=>{
  generation++;stop();
  if(!e.persisted){view?.dispose();audio.dispose();}
});
window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
if(install(run)){
  if(new URL(location.href).searchParams.has('load')){
    pause();restore(()=>localStorage.getItem(SLOT));
  }else if(document.hasFocus())resume();
  else pause();
}
requestAnimationFrame(frame);
