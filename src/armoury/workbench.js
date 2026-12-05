// SPDX-License-Identifier: Apache-2.0
import {FRAMES,SLOTS,label,available,FORMAT,loadout,standard,readLoadout,stats,identity,appearance} from './equipment.js';
import {instrument} from '../city/presentation.js';
import {verifyRange} from './range.js';
const $=id=>document.getElementById(id);
function option(id,title=id){const o=document.createElement('option');o.value=id;o.textContent=title;return o;}
const statNames={capacity:'Magazine (rounds)',range:'Effective range (metres)',damage:'Damage score',spread:'Spread units',handling:'Discharge interval (ticks)',reload:'Reload (ticks)',heat:'Heat per shot',cost:'Price (CR)'};
// One inspection gesture for both qualified equipment and machine previews.
export function bindPreviewRotation(canvas,slider,draw,signal){
 let pointer=null;
 const on=(el,event,fn)=>el.addEventListener(event,fn,{signal});
 on(slider,'input',draw);
 on(canvas,'pointerdown',e=>{
  pointer={id:e.pointerId,x:e.clientX,angle:Number(slider.value)};
  canvas.setPointerCapture(e.pointerId);
 });
 on(canvas,'pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  slider.value=((pointer.angle+e.clientX-pointer.x)%360+360)%360;draw();
 });
 on(canvas,'lostpointercapture',()=>{pointer=null;});
}
export function bindWorkbench({campaign,transact,enter,leave,replay,download,statistics=stats,title=label}){
 const frame=$('gear-frame'),message=$('gear-message'),canvas=$('model-preview'),ctx=canvas.getContext('2d');
 let current=standard,generation=0,last=null,prior=null;
 frame.replaceChildren(...FRAMES.map(k=>option(k,title(k))));
 function preview(){
  const w=canvas.width,h=canvas.height;ctx.fillStyle='#14232c';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#233b42';ctx.lineWidth=1;for(let x=0;x<w;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  ctx.save();ctx.translate(w*.5,(h-32)*.5);instrument(ctx,{...appearance(current),yaw:Number($('model-rotation').value)*Math.PI/180,fit:[w-40,h-54]});ctx.restore();
  ctx.fillStyle='#b7d7cd';ctx.font='bold 15px monospace';ctx.fillText(title(current.frame),12,h-14);
 }
 function compare(){
  const s=campaign(),gear=s.gear,base=gear?.equipped||standard,a=statistics(base,s),b=statistics(current,s);
  for(const item of frame.options)item.textContent=title(item.value);
  const owned=gear?.owned.some(l=>identity(l)===identity(current));
  $('gear-wallet').textContent=s.credits+' CR · '+(owned?'Owned':'Unowned')+' · Equipped: '+title(base.frame);
  const body=$('gear-stats');body.replaceChildren();
  for(const key of Object.keys(statNames)){const row=body.insertRow();row.insertCell().textContent=statNames[key];row.insertCell().textContent=a[key]??(key==='capacity'?6:'—');row.insertCell().textContent=b[key]??(key==='capacity'?6:'—');}
 }
 function update(config){
  current=loadout(config);generation++;frame.value=current.frame;
  for(const [i,slot] of SLOTS.entries()){
   const el=$('mod-'+slot);el.replaceChildren(...available(current.frame,slot).map(k=>option(k)));el.value=current.mods[i];
  }
  compare();preview();
 }
 frame.onchange=()=>update({...standard,frame:frame.value});
 for(const slot of SLOTS)$('mod-'+slot).onchange=()=>update({format:FORMAT,frame:frame.value,mods:SLOTS.map(k=>$('mod-'+k).value)});
 bindPreviewRotation(canvas,$('model-rotation'),preview);
 const action=fn=>{try{message.textContent=fn()||'';}catch(e){message.textContent=e.message;}};
 for(const op of ['purchase','equip'])$('gear-'+op).onclick=()=>action(()=>{const r=transact(op,current);compare();return r.reason;});
 $('gear-equipped').onclick=()=>update(campaign().gear?.equipped||standard);
 const preset=()=>'seclusion.loadout.v1.'+$('gear-preset').value;
 $('preset-save').onclick=()=>action(()=>{localStorage.setItem(preset(),JSON.stringify(current));return 'Preset saved.';});
 $('preset-load').onclick=()=>action(()=>{const raw=localStorage.getItem(preset());if(!raw)throw Error('Preset is empty.');update(readLoadout(raw));return 'Preset loaded.';});
 $('gear-export').onclick=()=>download('seclusion-loadout.json',JSON.stringify(current));
 $('gear-import').onchange=async e=>{const file=e.target.files[0];e.target.value='';const id=++generation;if(!file)return;try{
  if(file.size>2048)throw Error('Loadout byte limit');const raw=await file.text();if(id!==generation)return;
  update(readLoadout(raw));message.textContent='Configuration imported for inspection.';
 }catch(error){if(id===generation)message.textContent=error.message;}};
 $('range-enter').onclick=e=>action(()=>{
  const field=$('range-seed');if(!field.checkValidity()||field.value==='')throw Error('Enter a seed from 0 to 4294967295.');
  enter(current,Number(field.value),$('range-layout').value,e);return '';
 });
 $('range-return').onclick=leave;$('range-export').onclick=()=>action(()=>{const raw=replay()||last?.raw;if(!raw)throw Error('Play the range first.');download('seclusion-range.json',raw);return 'Range replay exported.';});
 $('range-import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>160000)throw Error('Range byte limit');const s=verifyRange(await f.text());message.textContent='Verified range · '+s.hits+' hits / '+s.shots+' shots · '+s.score+' points.';}catch(error){message.textContent=error.message;}};
 function remember(run){
  if(!run)return;prior=last;last={raw:run.exportRun(),card:run.scorecard};
  const line=c=>title(c.frame)+' · '+c.hits+'/'+c.shots+' hits · '+c.accuracy+'% · '+c.score+' points · '+(c.clearTicks??c.ticks)+' ticks'+(c.clearTicks?' to clear':' elapsed')+' · '+c.remaining+' units left';
  $('range-comparison').textContent='Latest: '+line(last.card)+(prior?' | Previous: '+line(prior.card):'');
 }
 $('armoury').addEventListener('toggle',()=>{if($('armoury').open)compare();});
 update(standard);return {remember,compare};
}
