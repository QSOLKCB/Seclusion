// SPDX-License-Identifier: Apache-2.0
import {sightLine} from './aim.js';

const AIM_DEAD_ZONE=.16;
const actions=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyF'];

export function drivingInput(road,active,toggle,view,map,combat) {
  const keys=new Set(), pointers=new Map();
  let padReady=false,aimReady=false,started=false,changed=false,fireTap=false;
  let cockpit=false,aim,tapAim,steer=0;
  const projection=()=>sightLine(road.clientWidth/(road.clientHeight||1));
  function reset(){
    keys.clear();pointers.clear();padReady=false;fireTap=false;
    aimReady=false;aim=tapAim=undefined;steer=0;
  }
  function setCockpit(enabled){
    keys.delete('KeyQ');keys.delete('KeyE');
    aimReady=false;aim=tapAim=undefined;fireTap=false;
    cockpit=enabled;
  }
  function assist(){aimReady=false;aim=undefined;}
  function point(e){
    if(!cockpit || !active() || (e.pointerType!=='mouse' && pointers.get(e.pointerId)!=='KeyF'))return;
    const {left,width,height}=road.getBoundingClientRect();
    if(width && height && Number.isFinite(e.clientX))
      aim=sightLine(width/height).aimAt(2*(e.clientX-left)/width-1);
  }
  window.addEventListener('keydown',e=>{
    if (e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Escape'){
      e.preventDefault();
      if(!e.repeat)toggle();
    }else if(e.code==='KeyM'){
      if(!e.repeat)map();
    }else if(active()){
      if(e.code==='KeyC'&&!e.repeat)view();
      if(e.code==='KeyV'&&!e.repeat)combat();
      if(cockpit && e.code==='KeyR')assist();
      if(actions.includes(e.code) || cockpit && ['KeyQ','KeyE'].includes(e.code)){
        e.preventDefault();
        if(!e.repeat)keys.add(e.code);
        if(!e.repeat&&e.code==='KeyF'){fireTap=true;tapAim=aim;}
      }
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  road.addEventListener('pointermove',point);
  for(const el of [road,...document.querySelectorAll('[data-key]')]){
    el.addEventListener('pointerdown',e=>{
      if(active() && e.button===0){
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const key=el.dataset.key??'KeyF';
        pointers.set(e.pointerId,key);
        if(el===road)point(e);
        if(key==='KeyF'){fireTap=true;tapAim=aim;}
      }
    });
    el.addEventListener('pointercancel',()=>{fireTap=false;});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      el.addEventListener(type,e=>pointers.delete(e.pointerId));
  }
  window.addEventListener('gamepaddisconnected',reset);
  function command(){
    let pad;
    try{pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.mapping==='standard');}
    catch{ /* Gamepad access can be disabled by the browser. */ }
    const down=i=>Boolean(pad?.buttons[i]?.pressed);
    const start=down(9), change=down(3);
    if(start&&!started)toggle();
    else if(active() && change && !changed)combat();
    started=start;changed=change;
    const held=new Set([...keys,...pointers.values()]);
    const stick=pad?.axes[0]??0, right=pad?.axes[2]??0;
    if(pad && !start && Math.abs(stick)<.3 && ![0,2,6,7].some(down))padReady=true;
    if(padReady && pad) {
      if(stick<-.3)held.add('KeyA');
      if(stick>.3)held.add('KeyD');
      if(cockpit && active() && Number.isFinite(right)){
        // Arm aiming separately so a held stick cannot capture the sight
        // on entry or prevent driving while in chase or hood view.
        if(down(11))assist();
        else if(Math.abs(right)<=AIM_DEAD_ZONE)aimReady=true;
        else if(aimReady){
          const u=Math.sign(right)*(Math.abs(right)-AIM_DEAD_ZONE)/(1-AIM_DEAD_ZONE);
          aim=projection().aimAt(u);
        }
      }
      for(const [i,key] of [[0,'KeyF'],[2,'Space'],[6,'KeyS'],[7,'KeyW']])if(down(i))held.add(key);
    }
    const any=(k,a)=>Number(held.has(k)||held.has(a));
    steer=any('KeyD','ArrowRight')-any('KeyA','ArrowLeft');
    return {forward:any('KeyW','ArrowUp')-any('KeyS','ArrowDown'),steer,
      fire:held.has('KeyF'),brake:held.has('Space')};
  }
  // A tap can fall wholly between animation frames. Consume it exactly once.
  // Only recorded firing commands carry a bearing. Q/E traverse at 45°/s.
  function consume(command){
    if(cockpit){
      const step=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
      if(step || aim!==undefined){
        const {limit}=projection();
        aim=Math.min(limit,Math.max(-limit,(aim??0)+3*step));
      }
    }
    if(!fireTap && !command.fire)return command;
    const bearing=fireTap?tapAim:aim;
    fireTap=false;
    return bearing===undefined?{...command,fire:true}:{...command,fire:true,aim:bearing};
  }
  return {command,reset,consume,setCockpit,assist,get aim(){return aim;},get steer(){return steer;}};
}
