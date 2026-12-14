// SPDX-License-Identifier: Apache-2.0
import {TRACKS,RATE,renderTrack,effect,enginePCM} from './score.js';
import {planTick} from './events.js';
import {SHIFT_EFFECTS,shiftEffect} from './shift-sfx.js';
export const MAX_EFFECT_VOICES=8;
const externalCues=['shot','reload','hit','hurt','error','impact','transfer','mission','trade',
 'shot-service','shot-pulse','shot-heavy','shot-signal','shot-road-pulse','shot-road-projector',
 'shot-air-pulse','shot-air-lance','hostile-down','supply-take',...SHIFT_EFFECTS];
const close=c=>{try{Promise.resolve(c.close()).catch(()=>{});}catch{}};
const gainValue=n=>Math.min(1,Math.max(0,Number.isFinite(n)?n:0));
export class MachineAudio {
 #factory;#context=null;#generation=0;#pending=null;#musicBus=null;#fxBus=null;
 #music=null;#engine=null;#voices=new Set();#trackCache=null;#engineCache=new Map();#effectCache=new Map();
 #anchor=null;#musicLevel=.35;#fxLevel=.5;#muted=false;#status='off';#disposed=false;
 constructor(factory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)()){
  this.#factory=factory;
 }
 get snapshot(){return {status:this.#status,track:this.#music?.id??'',engine:this.#engine?.id??'',voices:this.#voices.size,muted:this.#muted,musicLevel:this.#musicLevel,fxLevel:this.#fxLevel,context:this.#context?.state??'none'};}
 async enable(){
  if(this.#disposed)return false;
  if(this.#pending)return this.#pending;
  if(this.#context?.state==='running'){this.#status='ready';return true;}
  const generation=++this.#generation;
  let c=this.#context;
  try{
   if(!c){c=this.#factory();this.#context=c;this.#musicBus=c.createGain();this.#fxBus=c.createGain();this.#musicBus.connect(c.destination);this.#fxBus.connect(c.destination);this.#applyLevels();
    c.onstatechange=()=>{if(this.#context!==c)return;if(c.state!=='running'){this.pause();this.#status='suspended';}else this.#status='ready';};
   }
   this.#status='enabling';
   const pending=Promise.resolve(c.resume()).then(()=>{
    if(generation!==this.#generation||this.#context!==c)return false;
    this.#status=c.state==='running'?'ready':'suspended';return c.state==='running';
   }).catch(()=>{if(generation===this.#generation)this.#fail();return false;}).finally(()=>{if(generation===this.#generation)this.#pending=null;});
   this.#pending=pending;return pending;
  }catch{if(generation===this.#generation)this.#fail();return false;}
 }
 #applyLevels(){if(this.#musicBus)this.#musicBus.gain.value=this.#muted?0:this.#musicLevel;if(this.#fxBus)this.#fxBus.gain.value=this.#muted?0:this.#fxLevel;}
 setLevels(music,fx,muted=false){this.#musicLevel=gainValue(music);this.#fxLevel=gainValue(fx);this.#muted=Boolean(muted);this.#applyLevels();if(this.#muted)this.pause();}
 #buffer(pcm,channels,scale=1){
  const b=this.#context.createBuffer(channels,pcm.length/channels,RATE);
  for(let ch=0;ch<channels;ch++){const out=b.getChannelData(ch);for(let i=0;i<out.length;i++)out[i]=scale*pcm[i*channels+ch]/(pcm instanceof Int16Array?32768:1);}
  return b;
 }
 #stop(v){if(!v)return;v.onended=null;try{v.stop();}catch{}try{v.disconnect();}catch{}}
 #source(buffer,bus,{loop=false,offset=0,rate=1}={}){
  const c=this.#context,v=c.createBufferSource();
  try{v.buffer=buffer;v.loop=loop;v.playbackRate.value=rate;v.connect(bus);v.start(c.currentTime,offset);return v;}catch(error){this.#stop(v);throw error;}
 }
 #playEffect(id){
  if(!this.#effectCache.has(id)){
   const buffer=SHIFT_EFFECTS.includes(id)?this.#buffer(shiftEffect(id),2):this.#buffer(effect(id).renderAll(),2,.12);
   this.#effectCache.set(id,buffer);
  }
  if(this.#voices.size>=MAX_EFFECT_VOICES){const first=this.#voices.values().next().value;this.#voices.delete(first);this.#stop(first);}
  const v=this.#source(this.#effectCache.get(id),this.#fxBus);
  this.#voices.add(v);v.onended=()=>{this.#voices.delete(v);this.#stop(v);};
 }
 observe(before,after){
  if(this.#context?.state!=='running'||this.#muted||this.#status!=='ready'){this.pause();return;}
  try{
   this.#mix(planTick(before,after),after.tick);
  }catch{this.#fail();}
 }
 // Share the same bounded street loop without constructing fake campaign state.
 drive(tick,speed,track='street'){
  if(this.#context?.state!=='running'||this.#muted||this.#status!=='ready'){this.pause();return;}
  try{
   this.#mix({track,engine:'street',offsetTicks:tick%TRACKS[track].loopTicks,
    rate:.75+Math.abs(speed)/46,effects:[]},tick);
  }catch{this.#fail();}
 }
 #mix(p,tick){
   const c=this.#context;
   if(!this.#music||this.#music.id!==p.track||!this.#anchor||tick<this.#anchor.tick||Math.abs((tick-this.#anchor.tick)/60-(c.currentTime-this.#anchor.time))>.20){
    this.#stop(this.#music?.source);this.#music=null;
    if(this.#trackCache?.id!==p.track)this.#trackCache={id:p.track,buffer:this.#buffer(renderTrack(p.track),2)};
    this.#music={id:p.track,source:this.#source(this.#trackCache.buffer,this.#musicBus,{loop:true,offset:p.offsetTicks/60})};
    this.#anchor={tick,time:c.currentTime};
   }
   if(this.#engine?.id!==p.engine){
    this.#stop(this.#engine?.source);this.#engine=null;
    if(p.engine){if(!this.#engineCache.has(p.engine))this.#engineCache.set(p.engine,this.#buffer(enginePCM(p.engine),1,.16));this.#engine={id:p.engine,source:this.#source(this.#engineCache.get(p.engine),this.#fxBus,{loop:true,rate:p.rate})};}
   }
   if(this.#engine)this.#engine.source.playbackRate.value=p.rate;
   for(const id of p.effects)this.#playEffect(id);
 }
 // Other authoritative modes may request the same original, bounded effects
 // without projecting their simulation into a second city's state schema.
 effects(ids){
  if(this.#context?.state!=='running'||this.#muted||this.#status!=='ready')return;
  if(!Array.isArray(ids)||ids.length>MAX_EFFECT_VOICES)throw TypeError('Invalid sound effect events');
  const admitted=[];
  for(let i=0;i<ids.length;i++){
   const id=Object.getOwnPropertyDescriptor(ids,i)?.value;
   if(!externalCues.includes(id))throw TypeError('Invalid sound effect events');
   admitted.push(id);
  }
  try{for(const id of admitted)this.#playEffect(id);}catch{this.#fail();}
 }
 pause(){this.#stop(this.#music?.source);this.#stop(this.#engine?.source);this.#music=this.#engine=this.#anchor=null;for(const v of this.#voices)this.#stop(v);this.#voices.clear();}
 disable(){
  ++this.#generation;this.#pending=null;this.pause();const c=this.#context;this.#context=null;
  if(c){c.onstatechange=null;close(c);}for(const bus of [this.#musicBus,this.#fxBus])try{bus?.disconnect();}catch{}
  this.#musicBus=this.#fxBus=null;this.#trackCache=null;this.#engineCache.clear();this.#effectCache.clear();this.#status='off';
 }
 #fail(){this.disable();this.#status='unavailable';}
 dispose(){this.#disposed=true;this.disable();}
}
