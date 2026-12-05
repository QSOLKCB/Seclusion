// SPDX-License-Identifier: Apache-2.0
import {HybridView,GroundClock,orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {Input,parseProfile,PROFILE_SLOT} from '../city/input.js';
import {bindPointerInput} from '../city/pointer.js';
import {MachineAudio} from '../music/player.js';
import {weaponStatus} from '../playability/resources.js';
import {RigidMesh} from '../city/rigid-mesh.js';
import {CityInstruments} from '../city/presentation.js';
import {appearance} from '../armoury/equipment.js';
import {machineModel} from '../machines/models.js';
import {actorVertices} from './linked-models.js';
import {encounterLabel} from './opposition.js';
import {finishVertices} from './material-finishes.js';
import {createRoadMesh} from './render.js';
import {ChapterRun,restoreChapter} from './chapter-run.js';

const prompts={
 interact:'E to speak',recover:'E to recover',deliver:'E to deliver',enter:'E to board',complete:'E to debrief',
 checkpoint:'E to record checkpoint',choice:'B for Guild · N for Circuit',defeat:'Aim and fire with LMB or F',
 activate:'E to activate',decode:'E to decode',return:'E to report',extract:'E to extract',
 reach:'Reach the marker', 'air-waypoint':'Fly through the marker', branch:'Checking faction',
};
export function createChapterView(canvas,run,{retain=true}={}){
 const view=new HybridView(canvas,run.compiled.scene);
 try{
  const road=createRoadMesh(view,run.chapter.city),decals=[];
  for(const box of run.compiled.world.boxes)finishVertices(decals,box,box.material);
  const finishes=view.renderer.mesh(decals);
  const meshes=Object.fromEntries(['road','air'].map(k=>[k,new RigidMesh(view.renderer,machineModel(run.builds[k]),{retain})]));
  const beacon=[],enemy=[];
  boxVertices([0,.12,0],[1,.24,1],[.95,.70,.26],beacon);
  boxVertices([0,.95,0],[.12,1.6,.12],[1,.84,.49],beacon);
  boxVertices([0,1.1,0],[.9,1.7,.9],[.76,.27,.21],enemy);
  boxVertices([0,1.62,0],[1.04,.16,1.04],[1,.63,.31],enemy);
  const actors=new Map(),residents=[];
  if(run.link){
   for(const {kind} of run.link.encounters)if(!actors.has(kind))actors.set(kind,new RigidMesh(view.renderer,actorVertices(kind),{retain}));
   for(const site of Object.values(run.compiled.sites).filter(s=>s.kind==='contact'))residents.push({site,mesh:new RigidMesh(view.renderer,actorVertices('resident'),{retain})});
  }
  const objective=new RigidMesh(view.renderer,beacon,{retain}),sentry=new RigidMesh(view.renderer,enemy,{retain});
  return {dispose:()=>view.dispose(),draw(s,camera){
   const y=s.mode==='air'?s.air.altitude:s.mode==='road'&&!run.solid?1.45:1.59;
   const aim=s.mode!=='ground'?s.mounted?.[s.mode]:null;
   view.draw([s.position[0],y,s.position[1]],orientation(s.yaw+(aim?.yaw??camera[0]),aim?.pitch??s.pitch+camera[1]),'mesh',{markers:false});
   view.renderer.draw(road);view.renderer.draw(finishes);
   for(const kind of ['road','air'])if(s.mode!==kind){
    const m=s[kind];meshes[kind].draw(m.position[0],kind==='air'?m.altitude:0,m.position[1],m.yaw);
   }
   for(const {site,mesh} of residents)mesh.draw(site.position[0],0,site.position[1],0);
   const target=run.target,node=run.compiled.nodes[s.node];
   if(s.actor&&s.phase==='running'){
    actors.get(s.actor.kind).draw(...s.actor.position,0);
   }else if(target&&s.phase==='running'){
    const mesh=node.op==='defeat'?sentry:objective;
    mesh.draw(target.position[0],target.altitude,target.position[1],0);
   }
  }};
 }catch(e){view.dispose();throw e;}
}
function download(filename,text){
 const u=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 const a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}

export function bindChapterPlayer(host,{onComplete,onEnd,onSave}={}){
 const dialog=document.createElement('dialog');dialog.className='chapter-player';dialog.setAttribute('aria-label','Chapter playtest');
 dialog.innerHTML='<h2></h2><p data-objective></p><div class="chapter-display"><canvas data-view tabindex="0" aria-label="Chapter first-person view"></canvas><canvas data-instruments aria-hidden="true" hidden></canvas><span aria-hidden="true">+</span></div><p data-readout></p><p data-navigation></p><p data-message role="status"></p><details data-controls><summary>Player controls</summary><p>Click the view to capture the mouse. WASD moves, mouse aims, LMB fires, RMB focuses, R reloads and E interacts. Escape pauses and releases the mouse. Arrows turn, I/K aim and F fires as keyboard alternatives. Space brakes. Q climbs, Z descends. Stop to disembark or land at the pad.</p><div data-buttons></div></details><div class="chapter-player-actions"><button type="button" data-play>Pause</button><button type="button" data-mouse-lock>Capture mouse</button><button type="button" data-save>Save progress</button><button type="button" data-checkpoint>Save checkpoint</button><button type="button" data-export>Export replay</button><button type="button" data-return>Return</button></div>';
 host.append(dialog);
 const el=k=>dialog.querySelector('[data-'+k+']'),play=el('play'),clock=new GroundClock();
 const listeners=new AbortController(),on=(obj,event,fn)=>obj.addEventListener(event,fn,{signal:listeners.signal});
 let canvas=el('view'),scene=null,run=null,input=null,pointer=null,active=false,unavailable=false,animation=0,controllerFrame=0,last=null,opener=null;
 const held=new Map(),buttonsDown=new Set(),overlay=el('instruments'),audio=new MachineAudio();
 const sound=document.createElement('button');sound.type='button';sound.textContent='Enable audio';sound.dataset.audio='';el('play').after(sound);
 on(sound,'click',async()=>{const enabled=await audio.enable();sound.textContent=enabled?'Audio enabled':'Retry audio';});
 let instruments=null,loadout=null,motionOverride=null;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 function destination(s){
  return s.actor?{label:encounterLabel(s.actor.kind),position:[s.actor.position[0],s.actor.position[2]],altitude:s.actor.kind==='interceptor'?s.actor.position[1]:0}:run.target;
 }
 function hud(){
  if(!run)return;
  const s=run.state,n=run.compiled.nodes[s.node],target=destination(s);
  const w=s.mode!=='ground'&&s.mounted?s.mounted[s.mode]:s.weapon,g=s.mode!=='ground'&&s.mounted?w:s.gear;
  const weaponState=weaponStatus({...s,mode:s.mode==='road'?'street':s.mode,vehicle:s.road,aircraft:s.air,sorties:{},...(s.mounted?{playability:{mounted:s.mounted}}:{})}).replace('find supplies','briefing supplies');
  Object.assign(dialog.dataset,{tick:s.tick,mode:s.mode,node:s.node,phase:s.phase,x:s.position[0],z:s.position[1],yaw:s.yaw,
   altitude:s.air.altitude,speed:s.mode==='road'?s.road.speed:s.mode==='air'?s.air.speed:0,credits:s.credits,health:s.health,
   shots:w.shots,mag:w.mag,reserve:w.reserve,reloadLeft:g.reloadLeft,actor:s.actor?.kind??'',actorHp:s.actor?.hp??'',actorX:s.actor?.position[0]??'',actorY:s.actor?.position[1]??'',actorZ:s.actor?.position[2]??'',pitch:s.pitch,roadX:s.road.position[0],roadZ:s.road.position[1],airX:s.air.position[0],airZ:s.air.position[1]});
  dialog.querySelector('h2').textContent=run.chapter.title;
  el('objective').textContent=s.phase==='clear'?s.debrief+' · '+run.earned+' credits':n.label;
  el('readout').textContent=(active?'Live':'Paused')+' · '+s.mode+' · '+s.health+' health · '+(s.mode!=='ground'&&s.mounted?'Mounted ':'')+w.mag+'/'+w.reserve+
   ' rounds · '+weaponState+(s.mode==='ground'?'':' · '+Math.round(s[s.mode].speed*10)/10+' m/s · Hull '+s[s.mode].hull+'%')+
   (s.mode==='air'?' · '+s.air.altitude.toFixed(1)+' m altitude':'')+(s.item?' · '+s.item:'');
  if(target&&s.phase==='running'){
   const dx=target.position[0]-s.position[0],dz=target.position[1]-s.position[1],yaw=Math.atan2(-dx,-dz);
   const bearing=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))*180/Math.PI;
   el('navigation').textContent=target.label+' · '+Math.round(Math.hypot(dx,dz))+' m · '+(Math.abs(bearing)<6?'ahead':Math.round(Math.abs(bearing))+'° '+(bearing>0?'left':'right'))+
    (target.altitude?' · height '+target.altitude+' m':'')+' · '+(s.actor?.kind==='interceptor'&&s.mode!=='air'?'Board the shuttle to engage the carrier':prompts[n.op]);
  }else el('navigation').textContent=s.phase==='clear'?'Chapter complete.':s.phase==='running'?prompts[n.op]:s.phase;
  play.textContent=active?'Pause':'Resume';play.disabled=s.phase!=='running'||unavailable;
  el('checkpoint').disabled=!s.checkpoint;el('checkpoint').hidden=Boolean(run.link);el('export').hidden=Boolean(run.link);
  el('save').textContent=run.link?'Save verified progress':'Save progress';
 }
 function draw(){
  if(scene&&run){
   const s=run.state;scene.draw(s,input?.camera??[0,0]);
   if(instruments){
    let mount=null,view=s;
    if(s.mode!=='ground'){
     const contact=s.actor?[s.actor.position[0],s.actor.position[2]]:null;
     mount={build:run.builds[s.mode],destination:destination(s)??{label:'Current position',position:s.position},contacts:contact?[contact]:[]};
     view={mode:s.mode,tick:s.tick,position:s.position,yaw:s.yaw,vehicle:s.road,aircraft:s.air,...(s.mounted?{playability:{mounted:s.mounted}}:{})};
    }
    instruments.draw(view,{reduced:motionOverride===null?motion.matches:motionOverride==='reduced',loadout,mount});
   }
  }
  hud();
 }
 function pause(){
  active=false;cancelAnimationFrame(animation);clock.setPaused(true);last=null;held.clear();buttonsDown.clear();pointer?.reset();input?.reset({keepHeld:true});audio.pause();hud();
 }
 function resume(){
  if(!run||unavailable||run.state.phase!=='running'||active)return;
  active=true;clock.setPaused(false);last=null;canvas.focus({preventScroll:true});hud();animation=requestAnimationFrame(frame);
 }
 function fail(e){unavailable=true;pause();el('message').textContent=e.message;}
 function pollDevices(){
  if(!run)return;
  try{
   const pad=input.poll(navigator.getGamepads?.()??[]);
   if(pad.lost){pause();el('message').textContent='Controller disconnected. Resume when ready.';}
   else if(pad.pause){if(active)pause();else resume();}
  }catch(e){pause();el('message').textContent='Controller unavailable: '+e.message;}
  controllerFrame=requestAnimationFrame(pollDevices);
 }
 function frame(now){
  if(!active)return;
  try{
   clock.advance((now-(last??now))/1000,()=>{
    if(!run||!active||run.state.phase!=='running')return;
    const before=run.state,command=input.command(before.mode==='road'?'street':before.mode,true,run.solid);
    const h=new Set(held.values()),axis=(a,b)=>Number(h.has(a))-Number(h.has(b));
    command[0]=Math.max(-1,Math.min(1,command[0]+axis('right','left')));
    command[1]=Math.max(-1,Math.min(1,command[1]+axis('forward','back')));
    command[2]=Math.max(-127,Math.min(127,command[2]+8*axis('turnLeft','turnRight')));
    command[3]=Math.max(-127,Math.min(127,command[3]+6*axis('lookUp','lookDown')));
    const s=run.step(command);
    if(instruments){
     const shotCount=value=>value.weapon.shots+Object.values(value.mounted??{}).reduce((n,w)=>n+w.shots,0);
     const impact=shotCount(s)>shotCount(before)&&before.actor&&
      (s.actor?.node===before.actor.node?s.actor.hp<before.actor.hp:s.node!==before.node);
     const hullDamage=before.mode===s.mode&&s.mode!=='ground'&&s[s.mode].hull<before[s.mode].hull;
     instruments.observe(before.mounted?{...before,playability:{mounted:before.mounted}}:before,s.mounted?{...s,playability:{mounted:s.mounted}}:s,input.precision,{impact,hullDamage});
    }
    const shots=value=>value.weapon.shots+Object.values(value.mounted??{}).reduce((n,w)=>n+w.shots,0);
    const sounds=[];
    if(shots(s)>shots(before))sounds.push('shot');
    if(s.notice==='reload-start'||s.notice==='reloaded'||s.weapon.mag>before.weapon.mag&&s.weapon.reserve<before.weapon.reserve)sounds.push('reload');
    if(before.actor&&(s.actor?.node===before.actor.node?s.actor.hp<before.actor.hp:s.node!==before.node))sounds.push('hit');
    if(s.health<before.health)sounds.push('hurt');
    if(['empty','no-reserve','cooling','reloading'].includes(s.notice)&&(command[6]||command[7])&&s.tick%12===0)sounds.push('error');
    audio.effects(sounds);
    if(before.mode!==s.mode){input.reset({keepHeld:true});held.clear();}
    if(s.notice&&s.notice!=='none')el('message').textContent=s.notice;
    if(s.phase!=='running'){
     const current=run;pause();
     if(s.phase==='clear')onComplete?.(s,current);
     if(current.link)Promise.resolve(onEnd?.(s,current)).catch(error=>{if(run===current)fail(error);});
    }
   });
   last=now;draw();
   if(!run)return;
   if(run.state.phase!=='running')pause();else if(active)animation=requestAnimationFrame(frame);
  }catch(e){fail(e);}
 }
 function install(candidate){
  // Prepare the next renderer before interrupting a running chapter. Keep the
  // caller's current run and surface if the imported replay or WebGL fails.
  const next=canvas.cloneNode(false),display=createChapterView(next,candidate);
  pause();pointer?.dispose();scene?.dispose();canvas.replaceWith(next);canvas=next;scene=display;run=candidate;unavailable=false;
  try{const raw=localStorage.getItem(PROFILE_SLOT);input=new Input(raw?parseProfile(raw):undefined);}catch{input=new Input();}
  pointer=bindPointerInput({canvas,input,active:()=>active,pause,report:message=>{el('message').textContent=message;}});
  instruments=run.link?new CityInstruments(overlay):null;overlay.hidden=!instruments;
  loadout=instruments?appearance(run.state.gear.equipped):null;
  if(instruments){
   instruments.restoreReload(run.state);
   try{motionOverride=localStorage.getItem('seclusion.motion.v1');}catch{motionOverride=null;}
  }
  if(!dialog.open){opener=document.activeElement;dialog.showModal();}
  el('message').textContent='';clock.reset();draw();cancelAnimationFrame(controllerFrame);controllerFrame=requestAnimationFrame(pollDevices);resume();return run;
 }
 function stop(){
  pause();cancelAnimationFrame(controllerFrame);pointer?.dispose();pointer=null;scene?.dispose();scene=null;run=null;input=null;instruments=null;loadout=null;overlay.hidden=true;
  if(dialog.open)dialog.close();if(opener?.isConnected)opener.focus();opener=null;
 }
 async function save(checkpoint){
  pause();try{
   const current=run,text=run.link&&onSave?null:checkpoint?run.exportCheckpoint():run.exportRun();
   el('message').textContent='Verifying progress…';
   if(onSave){if(await onSave(text,run,checkpoint?'checkpoint':'current')===false)throw Error('Save failed. Check the campaign status.');}else download(run.chapter.id+(checkpoint?'-checkpoint':'-progress')+'.json',text);
   if(run!==current)return;
   el('message').textContent=checkpoint?'Checkpoint saved.':'Progress saved.';
  }catch(e){el('message').textContent=e.message;}
 }
 on(play,'click',()=>active?pause():resume());
 on(el('mouse-lock'),'click',()=>{resume();pointer?.acquire();});
 on(el('save'),'click',()=>save(false));on(el('checkpoint'),'click',()=>save(true));
 on(el('export'),'click',()=>{pause();download(run.chapter.id+'-replay.json',run.exportRun());});
 on(el('return'),'click',stop);
 on(dialog,'cancel',e=>{e.preventDefault();pause();});
 on(dialog,'keydown',e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();pause();return;}if(active&&document.activeElement===canvas&&input.key(e.code,true,e.repeat)){e.preventDefault();e.stopPropagation();}});
 on(dialog,'keyup',e=>input?.key(e.code,false));
 on(window,'blur',()=>{if(dialog.open)pause();});
 on(window,'pagehide',stop);
 dialog.addEventListener('webglcontextlost',e=>{
  if(e.target!==canvas||!run)return;
  e.preventDefault();unavailable=true;pause();el('message').textContent='Graphics lost. Chapter paused.';
 },{capture:true,signal:listeners.signal});
 dialog.addEventListener('webglcontextrestored',e=>{
  if(e.target!==canvas||!run)return;
  try{scene?.dispose();scene=createChapterView(canvas,run);unavailable=false;draw();el('message').textContent='Graphics restored. Resume when ready.';}
  catch(error){fail(error);}
 },{capture:true,signal:listeners.signal});
 on(document,'visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
 on(window,'pointercancel',e=>{held.delete(e.pointerId);if(e.pointerType!=='mouse')input?.cancelTouch(e.pointerId);});
 const buttons={forward:'Forward',back:'Back',left:'Left',right:'Right',turnLeft:'Turn left',turnRight:'Turn right',lookUp:'Aim up',lookDown:'Aim down',
  use:'Interact',fire:'Fire',reload:'Reload',brake:'Brake',up:'Climb',down:'Descend',guild:'Guild',circuit:'Circuit'};
 for(const [name,label] of Object.entries(buttons)){
  const b=document.createElement('button');b.type='button';b.dataset.key=name;b.textContent=label;el('buttons').append(b);
  on(b,'pointerdown',e=>{
   if(!active)return;e.preventDefault();b.setPointerCapture(e.pointerId);buttonsDown.add(e.pointerId);
   if(name==='guild'||name==='circuit')input.queueAction(name==='guild'?13:14);
   else if(['use','fire','reload','brake','up','down'].includes(name))input.touch(e.pointerId,name,true);
   else held.set(e.pointerId,name);
  });
  on(b,'pointerup',e=>{input?.release(e.pointerId);held.delete(e.pointerId);buttonsDown.delete(e.pointerId);});
  on(b,'lostpointercapture',e=>{held.delete(e.pointerId);if(buttonsDown.delete(e.pointerId))input?.cancelTouch(e.pointerId);});
 }
 return {openRun(candidate){if(!(candidate instanceof ChapterRun))throw Error('Verified chapter required.');return install(candidate);},
  start:(chapter,faction='neutral',loadout=null)=>install(new ChapterRun(chapter,faction,loadout)),
  restore:(text,expectedChapter)=>install(restoreChapter(text,expectedChapter)),get run(){return run;},stop,
  dispose(){stop();audio.dispose();listeners.abort();dialog.remove();}};
}
