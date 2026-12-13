// SPDX-License-Identifier: Apache-2.0
const actions=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyF'];

export function drivingInput(road,active,toggle,view,map) {
  const keys=new Set(), pointers=new Map();
  let padReady=false,started=false,fireTap=false;
  function reset(){keys.clear();pointers.clear();padReady=false;fireTap=false;}
  window.addEventListener('keydown',e=>{
    if (e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Escape'){
      e.preventDefault();
      if(!e.repeat)toggle();
    }else if(e.code==='KeyM'){
      if(!e.repeat)map();
    }else if(active()){
      if(e.code==='KeyC'&&!e.repeat)view();
      if(actions.includes(e.code)){
        e.preventDefault();
        if(!e.repeat)keys.add(e.code);
        if(!e.repeat&&e.code==='KeyF')fireTap=true;
      }
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  for(const el of [road,...document.querySelectorAll('[data-key]')]){
    el.addEventListener('pointerdown',e=>{
      if(active() && e.button===0){
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const key=el.dataset.key??'KeyF';
        pointers.set(e.pointerId,key);
        if(key==='KeyF')fireTap=true;
      }
    });
    el.addEventListener('pointercancel',()=>{fireTap=false;});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      el.addEventListener(type,e=>pointers.delete(e.pointerId));
  }
  window.addEventListener('gamepaddisconnected',reset);
  function command(){
    const held=new Set([...keys,...pointers.values()]);
    let pad;
    try{pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.mapping==='standard');}
    catch{ /* Gamepad access can be disabled by the browser. */ }
    const down=i=>Boolean(pad?.buttons[i]?.pressed);
    const start=down(9);
    if(start&&!started)toggle();
    started=start;
    const stick=pad?.axes[0]??0;
    if(pad && !start && Math.abs(stick)<.3 && ![0,2,6,7].some(down))padReady=true;
    if(padReady && pad) {
      if(stick<-.3)held.add('KeyA');
      if(stick>.3)held.add('KeyD');
      for(const [i,key] of [[0,'KeyF'],[2,'Space'],[6,'KeyS'],[7,'KeyW']])if(down(i))held.add(key);
    }
    const any=(k,a)=>Number(held.has(k)||held.has(a));
    return {forward:any('KeyW','ArrowUp')-any('KeyS','ArrowDown'),
      steer:any('KeyD','ArrowRight')-any('KeyA','ArrowLeft'),
      fire:held.has('KeyF'),brake:held.has('Space')};
  }
  // A short click can fall wholly between animation frames. Consume it
  // exactly once on a simulation tick, independently of held inputs.
  function consume(command){
    if(!fireTap)return command;
    fireTap=false;
    return {...command,fire:true};
  }
  return {command,reset,consume};
}
