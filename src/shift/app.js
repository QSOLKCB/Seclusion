// SPDX-License-Identifier: Apache-2.0
import {ShiftClock} from './clock.js';
import {preferences,browse} from './preferences.js';
import {TRACKS} from '../music/score.js';
import {sight} from './aim.js';
import {MachineAudio} from '../music/player.js';
import {Shift,MAX_TICKS,IMPORT_LIMIT} from './run.js';
import {saveShift,SLOT,BACKUP} from './save.js';
import {DISTRICTS,districtAt} from './world.js';
import {directions,drawMap} from './map.js';
import {drivingInput} from './controls.js';
import {drawDashboard} from './dashboard.js';
import {drawSight} from './sight.js';
import {KITS,actionCost,rejection} from './fares.js';
import {showDesk,radio} from './desk.js';
import {CAST,passengerId} from './riders.js';
import {openView} from './view.js';

const $=id=>document.getElementById(id);
const road=$('road'), menu=$('menu'), atlas=$('atlas');
const clock=new ShiftClock(), audio=new MachineAudio();
const classic=new URL(location.href).searchParams.has('classic');
const desk=$('desk'), classicHelp=$('help').textContent;
let tab='fares',crashAt=null;
const legacy=new URL(location.href).searchParams.has('night');
let run=classic?new Shift():legacy?Shift.night():Shift.afterglow(), view=null, hood=false, active=false, busy=false;
let sound=false, status='', expires=0, generation=0;
let cockpit=new URL(location.href).searchParams.get('view')==='cockpit';
const options=preferences();
const stations=['street','relay','glass','shift'];
function tune(tick){
  return options.station==='mix'?stations[Math.floor(tick/3600)%stations.length]:options.station;
}
function nextStation(){
  const field=$('station');
  field.value=stations[(stations.indexOf(tune(run.state.tick))+1)%stations.length];
  field.dispatchEvent(new Event('input'));
  flash('Radio 09 · '+TRACKS[field.value].title+(sound?'':' · Sound off'),150);
}
function padAction(id,key){
  if(id==='menu'){
    if(!busy && document.hasFocus() && !document.hidden)browse(key,toggle);
    return;
  }
  if(id==='cycle')cycle();
  else if(id==='radio')nextStation();
  else openDesk(id);
}
const input=drivingInput(road,()=>active,toggle,changeCamera,map,toggleCockpit,padAction,options);
input.setCockpit(cockpit);
function cue(e){
  if(e.kind==='trail')return 'shot-air-lance';
  if(e.kind==='shot')return e.weapon==='comet'?'shot-heavy':'cab-'+(e.weapon??'pulse');
  return e.kind==='delivery'?'cab-paid':'cab-'+e.kind;
}
const say=message=>{$('message').textContent=message;};
function flash(message,duration=100){status=message;expires=run.state.tick+duration;}

// Project only the street music and engine parameters. The simulation emits
// its own discrete cues and has no dependency on audio initialization.
function tick(command) {
  const s=run.step(input.consume(command,run.state.vehicle.speed));
  if (sound) audio.drive(s.tick,s.vehicle.speed,tune(s.tick));
  const events=s.effects.filter(e=>e.tick===s.tick);
  if(sound && events.length)audio.effects(events.slice(-8).map(cue));
  for(const e of events) {
    if(e.kind==='pickup')flash(s.offers?'“'+CAST[passengerId(s)].line+'”':'Passenger aboard · Follow the teal route',180);
    if(e.kind==='delivery')flash(s.offers?'Fare paid  +'+e.total+' CR  ·  G for garage':'Fare paid  +150 CR  ·  Hull serviced',210);
    if(e.kind==='blast' && !status)flash('Vehicle down',32);
  }
}
function draw(aftermath=0){
  if(!view)return;
  const s=run.state, v=s.vehicle, guide=directions(run.world,s);
  const camera=view.draw(s,cockpit?'cockpit':hood?'hood':'chase',aftermath);
  document.body.classList.toggle('cockpit',camera==='cockpit');
  $('combat').setAttribute('aria-pressed',String(cockpit));
  if(camera==='cockpit'){
    drawDashboard($('dashboard'),s,input.steer);
    const lock=drawSight($('sight'),s,run.world,input.aim,view.project);
    road.dataset.lock=lock??'';
    $('aim-mode').textContent=input.aim===undefined?'Assist':'Manual';
  }else road.dataset.lock='';
  radio(s,run.world);
  const el=road.dataset;
  Object.assign(el,{active,tick:s.tick,seed:run.world.seed,x:v.position[0],z:v.position[1],
    hull:v.hull,kills:s.kills,credits:s.credits,shots:s.shots,fares:s.fares,carrying:s.carrying,
    actors:s.actors.length,hostiles:s.actors.filter(a=>a.kind!=='traffic').length,camera,selected:s.selected??'',weapon:s.weapon??'pulse',aim:input.aim??'assist',hits:s.hits});
  $('bank').textContent=s.credits+' CR';
  $('tally').textContent=s.fares+(s.fares===1?' fare':' fares');
  $('order').textContent=s.roaming?'Free drive':s.carrying?'Drop off':'Pick up';
  $('stop').textContent=s.roaming?'B · Find fares':guide.stop.name;
  $('distance').hidden=!!s.roaming;
  $('bearing').parentNode.toggleAttribute('hidden',!!s.roaming);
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
  const waiting=s.afterglow && (input.firing || s.weapon==='comet') && s.nextPulse<=s.tick
    ?sight(s,run.world,input.aim).hold:'';
  $('notice').textContent=waiting||status||(seconds<=60?seconds+' s left in this shift':'');
  drawMap($('radar'),run.world,s,guide,false);
  if(atlas.open) {
    drawMap($('city'),run.world,s,guide,true);
    $('map-label').textContent=s.roaming?'Off duty · B to choose a fare':$('order').textContent+' · '+guide.stop.name+' · '+guide.distance+' m';
  }
}
function stop(){
  active=false;
  road.dataset.active=false;
  input.reset();audio.pause();clock.reset();
}
function pause(message=''){
  crashAt=null;stop();atlas.close();desk.close();
  const s=run.state;
  const stranded=s.phase==='stranded' && !run.fault;
  $('resume').hidden=stranded;
  $('tow').hidden=!stranded;
  if(stranded)$('tow').textContent='Tow · '+actionCost(s,'tow')+' CR';
  $('list').hidden=$('shop').hidden=!s.offers||!!run.fault||s.phase!=='running';
  $('rules').hidden=!s.offers;
  $('help').textContent=!s.offers?classicHelp:stranded?'Towing keeps your gear and ends any ride without pay.':
    'B for fares · G for the garage · X to switch weapons. Gold picks up, teal pays out. Buy the cab for 1,500 CR.';
  $('resume').disabled=!view||!!run.fault||s.phase!=='running';
  $('save').disabled=!!run.fault||s.phase!=='running';
  $('heading').textContent=run.fault?'Shift stopped':stranded?'Cab disabled':s.phase==='wrecked'?'Cab wrecked':
    s.phase==='complete'?'Shift complete':'Shift paused';
  say(message|| (s.phase==='running'?'':s.fares+' fares · '+s.kills+' down · '+s.credits+' CR'));
  if(!menu.open)menu.showModal();
}
function resume(){
  if(!view || busy || run.fault || run.state.phase!=='running' || document.hidden || !document.hasFocus())return;
  menu.close();atlas.close();desk.close();
  input.reset();clock.reset();active=true;
  road.dataset.active=true;road.focus();
}
function toggle(){
  if(busy)return;
  if(desk.open)resume();
  else if(atlas.open)map();
  else if(active)pause();
  else resume();
}
let mapFromMenu=false;
function map(){
  if(busy || !view || desk.open || crashAt!==null)return;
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
function openDesk(which,message=''){
  if(!run.state.offers || run.fault || busy || !view || atlas.open || run.state.phase!=='running')return;
  stop();menu.close();tab=which;
  showDesk(run.state,run.world,tab,message);
  if(!desk.open)desk.showModal();
}
function service(id){
  if(busy || run.fault || !view || !run.state.offers)return;
  const s=run.state, why=rejection(s,id);
  if(why){
    if(why==='Tracking')resume();
    else if(desk.open)$('receipt').textContent=why;
    else flash(why);
    return;
  }
  try{
    if(!run.act(id)){pause('Transaction limit reached. Export this shift or restart.');return;}
    const item=KITS[id], charge=s.credits-run.state.credits;
    status='';
    // Driving already has a scheduled draw. Submitting another whole scene
    // per equipment key can stall the clock during rapid switches.
    if(!active)draw();
    if(item){
      const note=item.name+(id==='repair'?' · Hull '+run.state.vehicle.hull:' fitted')+(charge?'  −'+charge+' CR':'');
      if(desk.open)showDesk(run.state,run.world,tab,note);
      else flash(note,65);
    }else resume();
    if(sound)audio.effects(['cab-fit']);
  }catch(error){pause(error.message);}
}
function cycle(){
  if(!active || !run.state.offers)return;
  const choices=run.state.parts.filter(id=>KITS[id].delay);
  if(choices.length===1)openDesk('garage');
  else service(choices[(choices.indexOf(run.state.weapon)+1)%choices.length]);
}
$('cycle').onclick=cycle;
$('dispatch').onclick=$('list').onclick=$('fares-tab').onclick=()=>openDesk('fares');
$('garage').onclick=$('shop').onclick=$('garage-tab').onclick=()=>openDesk('garage');
$('tow').onclick=()=>service('tow');
$('back').onclick=resume;
desk.addEventListener('click',e=>{
  const row=e.target.closest('[data-service]');
  if(row && !row.disabled)service(row.dataset.service);
});
window.addEventListener('keydown',e=>{
  if(e.repeat || e.ctrlKey || e.altKey || e.metaKey || (!active && !desk.open && !menu.open) || !run.state.offers)return;
  if(e.code==='KeyG' || e.code==='KeyB'){
    const next=e.code==='KeyG'?'garage':'fares';
    if(desk.open && tab===next)resume();else openDesk(next);
  }else if(active){
    if(e.code==='KeyX')cycle();
    if(e.code==='KeyN')nextStation();
    const id={Digit1:'pulse',Digit2:'arc',Digit3:'nova',Digit4:'comet'}[e.code];
    if(id && run.state.parts.includes(id) && id!==run.state.weapon)service(id);
  }
});

function frame(now){
  try {
    if(crashAt!==null){
      // The camera can finish a wreck while the accepted tick stays frozen.
      const age=Math.floor((now-crashAt)*.06);
      if(age>=105)pause();
      else draw(age);
    }
    const command=input.command();
    if(active){
      if(!clock.advance(now,()=>{if(run.state.phase==='running')tick(command);})){
        pause('Frame interruption. Resume to continue.');
      }else{
        draw();
        if(run.state.offers && run.state.vehicle.hull===0){
          stop();crashAt=now;
          if(sound)audio.effects(['cab-blast']);
        }else if(run.state.phase!=='running')pause();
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
    view=openView(road,candidate.world,candidate.state,options);
    run=candidate;generation++;crashAt=null;status='';clock.reset();draw();
    return true;
  }catch(error){
    run=previous;view?.dispose();view=null;
    pause('WebGL 2 unavailable. Retry 3D or return to the main menu. '+error.message);
    return false;
  }
}

function restart(remix){
  if(busy)return;
  // Keep the live GPU resources when the exact same immutable city remains
  // installed. The next frame redraws every dynamic object from tick zero.
  if(!remix && view && !run.fault){
    run.restart();generation++;crashAt=null;status='';
    resume();
    return;
  }
  const seed=remix?(run.world.seed+1)>>>0:run.world.seed;
  if(install(run.state.afterglow?Shift.afterglow(seed):run.state.offers?Shift.night(seed):new Shift(seed)))resume();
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
    if(file.size>IMPORT_LIMIT)throw Error('Shift recording too large.');
    return file.text();
  });
};
function levels(){audio.setLevels($('music').value/100,$('fx').value/100,!sound);}
$('music').oninput=$('fx').oninput=levels;
$('detail').addEventListener('input',()=>{view?.resize();draw();});
$('listen').onclick=$('sound').onclick=async()=>{
  if(sound){sound=false;audio.disable();}
  else if(await audio.enable())sound=true;
  else flash('Audio unavailable');
  levels();
  $('listen').textContent=sound?'Mute sound':'Enable sound';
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
for (const dialog of [menu,atlas,desk])dialog.oncancel=e=>{e.preventDefault();toggle();};
function blur(){if(active||atlas.open||desk.open||crashAt!==null)pause();}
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
