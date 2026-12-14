// SPDX-License-Identifier: Apache-2.0
import {sightLine} from './aim.js';

// Express fractional input as a density of original integer commands.
// Carry rounding error across fixed ticks only, never across a direction change.
export function steering(){
  let phase=0,dir=0;
  return (value,speed,mode)=>{
    if(mode==='direct')return Math.abs(value)>0.3?Math.sign(value):0;
    const sign=Math.sign(value);
    if(sign!==dir){phase=.5;dir=sign;}
    if(!dir)return 0;
    const fast=Math.min(1,Math.max(0,(Math.abs(speed)-18)/24));
    phase+=Math.abs(value)*(1-fast*(mode==='steady' ? .28 : .12));
    if(phase<1)return 0;
    phase-=1;
    return dir;
  };
}
const axis=(pad,n)=>{
  const v=pad?.axes?.[n];
  return Number.isFinite(v) && Math.abs(v)<=1?v:0;
};
const layouts={
 standard:[0,2,6,7], arcade:[7,2,1,0], southpaw:[0,2,6,7]
};
const actions=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyF'];

export function drivingInput(road,active,toggle,view,map,combat,action=()=>{},options={}) {
  const keys=new Set(), pointers=new Map();
  let padReady=false,aimReady=false,fireTap=false,identity=null,previous=0;
  const sample=steering();
  let cockpit=false,aim,tapAim,steer=0,firing=false;
  const projection=()=>sightLine(road.clientWidth/(road.clientHeight||1));
  function reset(){
    keys.clear();pointers.clear();firing=false;padReady=false;fireTap=false;
    sample(0,0,'balanced');previous=0;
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
  window.addEventListener('gamepaddisconnected',event=>{
    if(event.gamepad?.index===identity?.index){
      reset();identity=null;
      if(active())toggle();
    }
  });
  function command(){
    let pad;
    try{
      const pads=Array.from(navigator.getGamepads?.()??[]);
      pad=pads.find(p=>p?.mapping==='standard' && p.connected!==false &&
        (!options.device || options.device==='auto' || String(p.index)===options.device));
    }catch{ /* Gamepad access can be disabled by the browser. */ }
    if(identity?.index!==pad?.index || identity?.id!==pad?.id){
      padReady=aimReady=false;previous=0;aim=undefined;
      identity=pad && {index:pad.index,id:pad.id};
    }
    const south=options.layout==='southpaw',dead=Number(options.zone??.16);
    const stick=axis(pad,south?2:0),right=axis(pad,south?0:2);
    let mask=0;
    if(pad)for(let i=0;i<16;i++)if(pad.buttons?.[i]?.pressed)mask|=1<<i;
    const down=i=>Boolean(mask&(1<<i));
    const edge=i=>down(i) && !(previous&(1<<i));
    if(pad && !mask && Math.abs(stick)<=dead)padReady=true;
    if(padReady && mask!==previous){
      const first=[9,1,0,3,4,5,8,10,11,12,13,14,15].find(edge);
      if(first===9)toggle();
      else if(!active()){
        if(first!==undefined)action('menu',first);
      }else if(first===3)combat();
      else if(first===8)map();
      else if(first===(south?11:10))view();
      else if(first===4)action('fares');
      else if(first===5)action('garage');
      else if(first===12)action('cycle');
      else if(first===13)action('radio');
    }
    previous=mask;
    const held=new Set([...keys,...pointers.values()]);
    let analog=0;
    if(padReady && pad && active()){
      if(Math.abs(stick)>dead){
        const travel=(Math.abs(stick)-dead)/(1-dead);
        analog=options.steering==='direct'?stick:Math.sign(stick)*travel*(.7+.3*travel);
      }
      if(down(14))held.add('KeyA');
      if(down(15))held.add('KeyD');
      if(cockpit){
        if(down(south?10:11))assist();
        else if(Math.abs(right)<=dead)aimReady=true;
        else if(aimReady)aim=projection().aimAt(Math.sign(right)*(Math.abs(right)-dead)/(1-dead));
      }
      const [fire,brake,reverse,go]=layouts[options.layout]??layouts.standard;
      for(const [i,key] of [[fire,'KeyF'],[brake,'Space'],[reverse,'KeyS'],[go,'KeyW']])if(down(i))held.add(key);
    }
    const any=(k,a)=>Number(held.has(k)||held.has(a));
    steer=any('KeyD','ArrowRight')-any('KeyA','ArrowLeft') || analog;
    firing=held.has('KeyF');
    return {forward:any('KeyW','ArrowUp')-any('KeyS','ArrowDown'),steer,
      fire:firing,brake:held.has('Space')};
  }
  // A tap can fall wholly between animation frames. Consume it exactly once.
  // Only recorded firing commands carry a bearing. Q/E traverse at 45°/s.
  function consume(raw,speed=0){
    const command={...raw,steer:sample(raw.steer,speed,options.steering)};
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
  return {command,reset,consume,setCockpit,assist,get firing(){return firing;},get aim(){return aim;},get steer(){return steer;}};
}
