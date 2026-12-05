// SPDX-License-Identifier: Apache-2.0
import {FRAMES,SLOTS,MACHINE_ACTION_FORMAT,admitBuild,buildId,defaultBuild,machineQuote,machineStats,options} from './domain.js';
import {drawMachinePreview,machineModel} from './models.js';
import {bindPractice,COURSES} from './practice-ui.js';

const $ = id => document.getElementById(id);
const titles = {
  paint:'Paint',power:'Power module',handling:'Handling',hull:'Hull',cargo:'Storage',instruments:'Instruments',
  buy:'Buy body',refit:'Purchase refit',equip:'Deploy build',repair:'Repair',sell:'Sell body',
};
const attributes = [
  ['acceleration','Acceleration (m/s²)',60],['braking','Braking (m/s²)',60],
  ['maxSpeed','Top speed (m/s)',1],['turn','Steering response (rad/s)',60],
  ['lift','Lift (m/s)',1],['impactScale','Hull damage multiplier',1],
  ['cargoBonus','Additional cargo spaces',1],['refitPrice','Refit price (CR)',1],
];
const body = id => FRAMES.find(frame => frame.id===id);
function option(value,title){const node=document.createElement('option');node.value=value;node.textContent=title;return node;}
const title = value => value[0].toUpperCase()+value.slice(1);

export function bindMachineWorkshop({getRun,pause,transact,continueRun}) {
  const panel=$('workshop'), frame=$('machine-frame'), builds=$('machine-builds'), canvas=$('machine-preview');
  const angle=$('machine-angle'), course=$('machine-course'), message=$('machine-message');
  const practice=bindPractice($('machine-practice'));
  const listeners=new AbortController();
  const on=(el,event,handler)=>el.addEventListener(event,handler,{signal:listeners.signal});
  const slots={},buttons={};
  let selected,mesh,quoteState=null,lastSample=-Infinity,quotes={},pointer=null;

  function show(action) {
    try { const result=action(); if(result)message.textContent=result.reason??result; }
    catch(error){message.textContent=error.message;}
  }
  function redraw(){drawMachinePreview(canvas,mesh,Number(angle.value));}
  function refresh(force=false) {
    if(!panel.open)return;
    const s=getRun().state,now=performance.now();
    if(!force&&(quoteState===s||now-lastSample<250))return;
    quoteState=s;lastSample=now;
    const fleet=s.machines,kind=body(selected.frame).kind;
    const active=fleet?.active[kind],asset=fleet?.assets[selected.frame];
    const deployed=active?fleet.assets[active].equipped:defaultBuild(kind==='road'?'courier':'shuttle');
    const live=kind==='road'?s.vehicle:s.aircraft;
    const hull=active===selected.frame?live.hull:asset?.storedHull;
    $('machine-edition').textContent=fleet?'Machine Garage campaign':'Historical campaign · explicit verified continuation available';
    $('machine-continue').disabled=['dead','crashed'].includes(s.phase);
    $('machine-continue').textContent=fleet?'Continue verified machine segment':'Continue verified campaign in Machine Garage';
    $('machine-account').textContent=s.credits+' CR · '+(asset?'Owned · '+hull+' hull':'Unowned')+
      ' · Deployed: '+body(deployed.frame).title;
    const rows=$('machine-stats');rows.replaceChildren();
    const baseline=machineStats(deployed),draft=machineStats(selected);
    for(const [key,label,factor] of attributes) {
      if(key==='lift'&&kind==='road')continue;
      const tr=rows.insertRow(),th=document.createElement('th');th.scope='row';th.textContent=label;tr.append(th);
      for(const stats of [baseline,draft])tr.insertCell().textContent=String(Number((stats[key]*factor).toFixed(2)));
    }
    builds.replaceChildren(option('','Choose an owned configuration'));
    for(const build of asset?.builds??[])builds.append(option(buildId(build),SLOTS.map(k=>build[k]).join(' · ')));
    builds.value=asset?.builds.some(b=>buildId(b)===buildId(selected))?buildId(selected):'';
    builds.disabled=!asset;
    quotes={};
    for(const [op,button] of Object.entries(buttons)){
      const quote=machineQuote(s,op,selected);quotes[op]=quote;
      button.disabled=!quote.ok;
      button.textContent=titles[op]+(quote.ok?' · '+quote.total+' CR':'');
      button.title=quote.ok?'':quote.reason;
    }
  }
  function choose(raw) {
    const oldKind=selected&&body(selected.frame).kind;
    selected=admitBuild(raw);
    const nextKind=body(selected.frame).kind;
    frame.value=selected.frame;
    for(const key of SLOTS){
      const el=slots[key];el.replaceChildren(...options(selected.frame,key).map(k=>option(k,title(k))));
      el.value=selected[key];
    }
    if(oldKind!==nextKind)course.replaceChildren(...COURSES.filter(c=>c.kind===nextKind).map(c=>option(c.id,c.title)));
    $('machine-course-instructions').textContent=COURSES.find(c=>c.id===course.value)?.instructions??'';
    mesh=machineModel(selected);redraw();refresh(true);
  }
  frame.replaceChildren(...FRAMES.map(f=>option(f.id,f.title+' · '+title(f.kind))));
  for(const key of SLOTS){
    const label=document.createElement('label'),el=document.createElement('select');
    el.id='machine-'+key;label.textContent=titles[key];label.append(el);$('machine-slots').append(label);slots[key]=el;
    on(el,'change',()=>choose({...selected,[key]:el.value}));
  }
  for(const op of ['buy','refit','equip','repair','sell']){
    const button=document.createElement('button');button.id='machine-'+op;button.textContent=titles[op];buttons[op]=button;
    $('machine-transactions').append(button);
    on(button,'click',()=>show(()=>{
      const quote=quotes[op], seq=quoteState?.machines?.nextSequence;
      pause();
      if(!quote?.ok)return quote?.reason;
      const result=transact({format:MACHINE_ACTION_FORMAT,seq,op,build:selected,expectedTotal:quote.total});
      refresh(true);return result;
    }));
  }
  on(frame,'change',()=>choose(defaultBuild(frame.value)));
  on(builds,'change',()=>{const choice=getRun().state.machines?.assets[selected.frame]?.builds.find(b=>buildId(b)===builds.value);if(choice)choose(choice);});
  on($('machine-deployed'),'click',()=>{const s=getRun().state.machines;const kind=body(selected.frame).kind;choose(s?s.assets[s.active[kind]].equipped:defaultBuild(kind==='road'?'courier':'shuttle'));});
  on(angle,'input',redraw);
  on(canvas,'pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX,angle:Number(angle.value)};canvas.setPointerCapture(e.pointerId);});
  on(canvas,'pointermove',e=>{if(pointer?.id!==e.pointerId)return;angle.value=String(((pointer.angle+Math.round(e.clientX-pointer.x))%360+360)%360);redraw();});
  on(canvas,'lostpointercapture',()=>{pointer=null;});
  const presetKey=()=>'seclusion.machine-build.v1.'+$('machine-preset').value;
  on($('machine-preset-save'),'click',()=>show(()=>{localStorage.setItem(presetKey(),JSON.stringify(selected));return 'Preset saved.';}));
  on($('machine-preset-load'),'click',()=>show(()=>{const text=localStorage.getItem(presetKey());if(!text)throw Error('Preset is empty.');if(text.length>2048)throw Error('Preset size limit.');choose(JSON.parse(text));return 'Preset loaded for inspection.';}));
  on(course,'change',()=>{$('machine-course-instructions').textContent=COURSES.find(c=>c.id===course.value).instructions;});
  on($('machine-test'),'click',()=>show(()=>{pause();const seed=$('machine-seed');if(!seed.checkValidity()||seed.value==='')throw Error('Enter a seed from 0 to 4294967295.');practice.start(selected,course.value,Number(seed.value));}));
  on($('machine-continue'),'click',()=>show(()=>{pause();const result=continueRun();refresh(true);return result;}));
  on($('workshop-link'),'click',()=>{pause();panel.open=true;refresh(true);});
  on(panel,'toggle',()=>{if(panel.open){pause();refresh(true);}else practice.stop();});
  choose(defaultBuild('courier'));
  if(location.hash==='#workshop')panel.open=true;
  return {refresh, get practiceActive(){return Boolean(panel.querySelector('dialog[open]'));},
    dispose(){practice.dispose();listeners.abort();}};
}
