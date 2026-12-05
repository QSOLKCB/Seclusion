// SPDX-License-Identifier: Apache-2.0
import {GroundClock} from '../../vendor/fpsjs/modules/sdk/index.js';
import {Input,parseProfile,PROFILE_SLOT} from '../city/input.js';
import {MachinePractice,COURSES,verifyPractice} from './practice.js';
export {COURSES};

const padKeys = {left:'left',right:'right',throttle:'forward',reverse:'back',brake:'brake',climb:'up',descend:'down',pulse:'fire'};
function drawCourse(ctx,run) {
  const {width:w,height:h}=ctx.canvas,road=run.course.kind==='road';
  const m=run.state.machine,midZ=road?1:-40;
  const scale=Math.min(h/61,w/63);
  const plot=(x,z)=>[w/2+x*scale,h/2+(z-midZ)*scale];
  ctx.fillStyle='#111a24';ctx.fillRect(0,0,w,h);
  const box=(x,z,ww,hh,color)=>{
    const [px,py]=plot(x,z);ctx.fillStyle=color;ctx.fillRect(px,py,ww*scale,hh*scale);
  };
  if(road)box(-14,-29,28,58,'#293540');
  ctx.strokeStyle='#43515b';ctx.lineWidth=1;
  for(let i=-60;i<=60;i+=5){
    const [x,y]=plot(i,i);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);
    ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
  }
  for(const b of run.track.boxes){box(b.min[0],b.min[2],b.max[0]-b.min[0],b.max[2]-b.min[2],'#ce6e3e');}
  run.track.gates.forEach((g,i)=>{
    const active=i===run.state.stage; if(active)g=run.target;
    const [x,y]=plot(g.x,g.z),color=active?'#ffe387':i<run.state.stage?'#74948a':'#97a9b7';
    ctx.strokeStyle=color;ctx.lineWidth=active?3:1;
    ctx.beginPath();ctx.arc(x,y,scale*(g.type==='land'?1:2.1),0,Math.PI*2);ctx.stroke();
    ctx.font='bold 14px system-ui';ctx.fillStyle=color;ctx.fillText(String(i+1),x+13,y-7);
  });
  const [x,y]=plot(...m.position);
  ctx.save();ctx.translate(x,y);ctx.rotate(-m.yaw);
  ctx.fillStyle=m.hull<50?'#ff8874':'#6ef0d5';ctx.beginPath();ctx.moveTo(0,-12);
  ctx.lineTo(road?6:10,8);ctx.lineTo(0,5);ctx.lineTo(road?-6:-10,8);ctx.closePath();ctx.fill();ctx.restore();
}

export function bindPractice(host) {
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Machine test facilities');
  dialog.className='machine-course';
  dialog.innerHTML='<h2></h2><p data-instructions></p><canvas width="640" height="350" aria-label="Test course map with numbered checkpoints"></canvas><p data-instruments></p><p data-goal></p><p data-keys></p><div data-pads></div><p data-score role="status"></p><div><button type="button" data-play>Pause</button> <button type="button" data-restart>Restart course</button> <button type="button" data-return>Return to garage</button></div>';
  host.append(dialog);
  const el=selector=>dialog.querySelector(selector);
  const canvas=el('canvas'),ctx=canvas.getContext('2d');
  const play=el('[data-play]'),score=el('[data-score]'),clock=new GroundClock();
  const padBindings=new Map(),history=new Map();
  let run=null,input=null,frame=0,last=null,excludedWallSeconds=0,active=false,failed=false,opener=null,completed=false;
  const abort=new AbortController(),listen=(target,type,handler)=>target.addEventListener(type,handler,{signal:abort.signal});
  function display(){
    const s=run.state,m=s.machine,g=run.target;
    drawCourse(ctx,run);
    el('[data-instruments]').textContent='Speed '+m.speed.toFixed(1)+' m/s · Hull '+m.hull+'%'+(run.course.kind==='air'?' · Height '+m.altitude.toFixed(1)+' m':'')+' · Course time '+(s.tick/60).toFixed(1)+' s'+(excludedWallSeconds>=.1?' · Frame backlog excluded '+excludedWallSeconds.toFixed(1)+' s':'');
    el('[data-goal]').textContent=g?'Marker '+(s.stage+1)+' of '+run.track.gates.length+' · '+Math.hypot(g.x-m.position[0],g.z-m.position[1]).toFixed(1)+' m'+(run.course.kind==='air'?' · target height '+g.altitude.toFixed(1)+' m':'')+(g.type==='target'?' · '+run.scorecard.remainingCells+' cells':''):'Course complete';
    Object.assign(dialog.dataset,{phase:s.phase,tick:String(s.tick),stage:String(s.stage),x:String(m.position[0]),z:String(m.position[1]),hull:String(m.hull)});
  }
  function pause(){
    active=false;cancelAnimationFrame(frame);last=null;clock.setPaused(true);
    input?.reset({keepHeld:true});padBindings.clear();play.textContent='Resume';
  }
  function record(){
    if(completed)return;
    const card=verifyPractice(run.exportRun()),key=card.course+'/'+card.seed,prior=history.get(key);
    completed=true;
    const describe=c=>c.build.frame+' · '+c.phase+' · '+c.gates+'/'+c.total+' gates · '+(c.ticks/60).toFixed(2)+' s · '+c.topSpeed.toFixed(1)+' m/s peak · '+c.impacts+' impacts'+(c.shots?' · '+c.hits+'/'+c.shots+' pulses':'');
    score.textContent='Scorecard: '+describe(card)+(prior?' | Previous, same course and seed: '+describe(prior):'');
    if(history.size>=16&&!history.has(key))history.delete(history.keys().next().value);
    history.set(key,card);
  }
  function loop(now){
    if(!active)return;
    try{
      const elapsed=last===null?0:(now-last)/1000;last=now;
      const pad=input.poll(navigator.getGamepads?.()??[]);
      if(pad.pause||pad.lost){pause();score.textContent='Paused. Resume when ready.';return;}
      const interval=clock.advance(elapsed,()=>{
        if(run.state.phase!=='running')return;
        const command=input.command('ground'), held=new Set(padBindings.values());
        const combine=(v,a,b)=>Math.max(-1,Math.min(1,v+Number(held.has(a))-Number(held.has(b))));
        command[0]=combine(command[0],'right','left');
        command[1]=combine(command[1],'forward','back');
        command[5]=Number(Boolean(command[5]||held.has('brake')));
        command[6]=Number(Boolean(command[6]||held.has('fire')));
        command[8]=combine(command[8],'up','down');
        run.step(command);
      });
      excludedWallSeconds+=interval.dropped;
      display();
      if(run.state.phase!=='running'){pause();play.disabled=true;record();return;}
      frame=requestAnimationFrame(loop);
    }catch(error){pause();failed=true;play.disabled=true;score.textContent='Test stopped. '+error.message;}
  }
  function resume(){
    if(!run||failed||run.state.phase!=='running'||active)return;
    active=true;last=null;clock.setPaused(false);score.textContent='';play.textContent='Pause';
    frame=requestAnimationFrame(loop);
  }
  function launch(build,id,seed){
    const next=new MachinePractice(build,id,seed);
    pause();run=next;input=new Input();
    try{const raw=localStorage.getItem(PROFILE_SLOT);if(raw)input.configure(parseProfile(raw));}catch{/* Defaults remain available in restricted storage. */}
    failed=false;completed=false;excludedWallSeconds=0;play.disabled=false;
    el('h2').textContent=run.course.title;el('[data-instructions]').textContent=run.course.instructions;
    const keys=input.profile.keys;
    const label=k=>keys[k].replace('Key','');
    el('[data-keys]').textContent=[label('forward')+'/'+label('back')+' throttle',label('left')+'/'+label('right')+' steer',label('brake')+' brake',...(run.course.kind==='air'?[label('up')+'/'+label('down')+' height']:[]),...(id==='interception'?[label('fire')+' pulse']:[])].join(' · ');
    for(const button of el('[data-pads]').children)button.hidden=
      (['up','down'].includes(button.dataset.key)&&run.course.kind!=='air')||
      (button.dataset.key==='fire'&&id!=='interception');
    if(!dialog.open){opener=document.activeElement;dialog.showModal();}
    display();resume();
  }
  function stop(){
    pause();run=null;input=null;
    if(dialog.open)dialog.close();if(opener?.isConnected)opener.focus();opener=null;
  }
  for(const [name,action] of Object.entries(padKeys)){
    const button=document.createElement('button');button.type='button';button.dataset.key=action;
    button.textContent=name[0].toUpperCase()+name.slice(1);el('[data-pads]').append(button);
    listen(button,'pointerdown',e=>{
      if(!active)return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      padBindings.set(e.pointerId,action);
    });
    const release=e=>padBindings.delete(e.pointerId);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(button,event,release);
  }
  listen(dialog,'keydown',e=>{
    if(e.code==='Escape')return;
    if(active&&input.key(e.code,true,e.repeat)){e.preventDefault();e.stopPropagation();}
  });
  listen(dialog,'keyup',e=>{input?.key(e.code,false);});
  listen(window,'blur',()=>{if(dialog.open)pause();});
  listen(document,'visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
  listen(dialog,'cancel',e=>{e.preventDefault();stop();});
  listen(play,'click',()=>active?pause():resume());
  listen(el('[data-restart]'),'click',()=>{const c=run.scorecard;launch(c.build,c.course,c.seed);});
  listen(el('[data-return]'),'click',stop);
  return {start:launch,stop,dispose(){stop();abort.abort();dialog.remove();}};
}
