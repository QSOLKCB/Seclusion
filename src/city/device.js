// SPDX-License-Identifier: Apache-2.0
import {Input,DEFAULT,parseProfile,PROFILE_SLOT} from './input.js';
import {bindPointerInput} from './pointer.js';
export function bindInput({canvas,active,pause,toggle,report,mode,mountedWeapons=()=>false}){
 const $=id=>document.getElementById(id),input=new Input(),abort=new AbortController(),signal=abort.signal;
 const on=(target,name,fn,options={})=>target.addEventListener(name,fn,{...options,signal});
 let frame=0,disposed=false;const pointers=new Map();
 const pointer=bindPointerInput({canvas,input,active,pause,report});
 function showDevice(){const el=$('input-state');el.dataset.ready=String(input.ready);el.textContent=input.device?'Standard controller · '+input.profile.profile+(input.ready?' · Ready':' · Release controls'):'Keyboard / mouse'+(input.profile.touch?' / touch':'');}
 function show(){const p=input.profile;$('touch-controls').hidden=!p.touch;$('profile-json').value=JSON.stringify(p,null,2);$('profile-kind').value=p.profile;$('touch-enabled').checked=p.touch;$('sensitivity').value=p.sensitivity;$('invert-y').checked=p.invertY;$('vehicle-look').value=p.vehicleLook;}
 let recovery='';
 try{const raw=localStorage.getItem(PROFILE_SLOT);if(raw!==null)input.configure(parseProfile(raw));}catch(e){recovery='Stored controls rejected. Defaults active. '+e.message;report(recovery);}
 show();
 function apply(p){pause();input.configure(p);show();try{if(recovery){const raw=localStorage.getItem(PROFILE_SLOT);if(raw!==null)localStorage.setItem(PROFILE_SLOT+'.recovery',raw);recovery='';}localStorage.setItem(PROFILE_SLOT,JSON.stringify(input.profile));}catch(e){report('Profile active; local save failed: '+e.message);}}
 on($('profile-apply'),'click',()=>{try{apply(parseProfile($('profile-json').value));report('Control profile applied.');}catch(e){report(e.message);}});
 on($('profile-kind'),'change',()=>apply({...input.profile,profile:$('profile-kind').value}));
 on($('touch-enabled'),'change',()=>apply({...input.profile,touch:$('touch-enabled').checked}));
 on($('sensitivity'),'change',()=>apply({...input.profile,sensitivity:Number($('sensitivity').value)}));
 on($('invert-y'),'change',()=>apply({...input.profile,invertY:$('invert-y').checked}));
 on($('vehicle-look'),'change',()=>apply({...input.profile,vehicleLook:$('vehicle-look').value}));
 on($('profile-default'),'click',()=>apply(DEFAULT));
 on(window,'keydown',e=>{if(e.code==='Escape'&&active()){pause();return;}if(!active()||document.activeElement!==canvas)return;if(input.key(e.code,true,e.repeat))e.preventDefault();});
 on(window,'keyup',e=>input.key(e.code,false));
 on($('mouse-lock'),'click',()=>{if(!active())toggle();pointer.acquire();});
 on(window,'pointercancel',e=>input.cancelTouch(e.pointerId));
 for(const el of document.querySelectorAll('[data-stick],[data-touch]')){
  const update=e=>{const r=el.getBoundingClientRect();input.stick(e.pointerId,el.dataset.stick,(e.clientX-r.left-r.width/2)/(r.width/2),(e.clientY-r.top-r.height/2)/(r.height/2));};
  on(el,'pointerdown',e=>{if(!active())return;e.preventDefault();el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,el);if(el.dataset.stick)update(e);else input.touch(e.pointerId,el.dataset.touch,true);});
  on(el,'pointermove',e=>{if(active()&&el.dataset.stick&&el.hasPointerCapture(e.pointerId))update(e);});
  on(el,'pointerup',e=>{pointers.delete(e.pointerId);input.release(e.pointerId);});
  for(const name of ['pointercancel','lostpointercapture'])on(el,name,e=>{if(pointers.delete(e.pointerId))input.cancelTouch(e.pointerId);});
 }
 for(const el of document.querySelectorAll('[data-select]'))on(el,'pointerdown',e=>{e.preventDefault();const n=input.selection+Number(el.dataset.select);input.select(n<1?14:n>14?1:n);});
 on($('action-select'),'change',()=>input.select(Number($('action-select').value)));
 on($('action-execute'),'pointerdown',e=>{if(active())e.preventDefault();});
 on($('action-execute'),'click',()=>{if(active())input.queueAction(input.selection);else report('Start or resume before executing a game action.');});
 function poll(){
  if(disposed)return;
  try{const p=input.poll(navigator.getGamepads?.()??[]);if(p.lost&&active()){pause();report('Controller disconnected. Resume when ready.');}else if(p.pause)toggle();
   $('action-select').value=String(input.selection);showDevice();
   $('touch-fire').textContent=(mode()==='ground'||mountedWeapons())?'Fire':'Thrust: move stick';$('touch-lift').hidden=mode()!=='air';
  }catch(e){input.reset();showDevice();report('Controller unavailable: '+e.message);}
  frame=requestAnimationFrame(poll);
 }
 frame=requestAnimationFrame(poll);
 return {input,acquire:pointer.acquire,resetMode(){input.reset({keepHeld:true});showDevice();},reset(){pointer.reset();input.reset({keepHeld:true});showDevice();for(const [id,el] of pointers){if(el.hasPointerCapture(id))el.releasePointerCapture(id);}pointers.clear();},dispose(){disposed=true;cancelAnimationFrame(frame);pointer.dispose();abort.abort();input.reset();}};
}
