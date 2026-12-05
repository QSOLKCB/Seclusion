import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {TRACKS,PHRASES,RATE,SAMPLES_PER_TICK,phrase,renderTrack,trackWav,effect,EFFECTS,enginePCM} from '../src/music/score.js';
import {planTick,trackFor} from '../src/music/events.js';
import {MachineAudio,MAX_EFFECT_VOICES} from '../src/music/player.js';
import {SignalLost,verifySignal} from '../src/signal/state.js';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const idle=[0,0,0,0,0,0,0,0,0,0],use=[0,0,0,0,1,0,0,0,0,0],walk=[0,1,0,0,0,0,0,0,0,0];
const state=()=>new SignalLost().state;
function changed(s,fields){return {...s,...fields,tick:s.tick+1};}
test('five original four-phrase scores: four lanes, sample/tick identity, nonzero stereo and WAV structure',()=>{
 for(const id of Object.keys(TRACKS)){
  const t=TRACKS[id],score=phrase(id,0),pcm=score.renderAll();
  assert.equal(score.frames,t.step*16*SAMPLES_PER_TICK);assert.equal(score.channels,4);assert.ok(score.eventCount>0&&score.eventCount<=128);
  assert.ok(pcm.some(x=>x!==0));assert.ok(pcm.some((x,i)=>i%2===0&&x!==pcm[i+1]));
  const split=new Int16Array(pcm.length),cut=12345;split.set(score.renderRange(0,cut));split.set(score.renderRange(cut,score.frames-cut),cut*2);assert.deepEqual(split,pcm);
  assert.deepEqual(phrase(id,0).eventSummary(),score.eventSummary());assert.deepEqual(phrase(id,0).renderAll(),pcm);
  assert.notDeepEqual(phrase(id,0).eventSummary(),phrase(id,1).eventSummary());
  const wav=trackWav(id),v=new DataView(wav.buffer);assert.equal(Buffer.from(wav.subarray(0,4)).toString(),'RIFF');assert.equal(v.getUint16(22,true),2);assert.equal(v.getUint32(24,true),RATE);
  assert.equal(v.getUint32(40,true),t.loopTicks*SAMPLES_PER_TICK*4);assert.equal(wav.length,v.getUint32(40,true)+44);
  assert.equal(hash(wav),hash(trackWav(id)));assert.equal(PHRASES,4);
 }
});
test('synthesized effects and vehicle buffers have bounded repeatable content',()=>{
 for(const id of EFFECTS){const a=effect(id);assert.ok(a.frames<=RATE);assert.ok(a.renderAll().some(x=>x));assert.deepEqual(a.renderAll(),effect(id).renderAll());}
 for(const mode of ['street','air']){const a=enginePCM(mode);assert.equal(a.length,RATE);assert.ok(a.some(x=>x!==0));assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=.95));assert.equal(a[0],0);assert.equal(a.at(-1),0);assert.deepEqual(a,enginePCM(mode));}
 assert.notDeepEqual(enginePCM('street'),enginePCM('air'));
});
test('adaptive track precedence and state-delta events, not repeated notices',()=>{
 const a=state();assert.equal(trackFor(a),'garage');assert.equal(trackFor({...a,mode:'street'}),'street');assert.equal(trackFor({...a,mode:'air'}),'air');
 assert.equal(trackFor({...a,position:[2.6,-28],annex:{...a.annex,doorOpen:true}}),'annex');assert.equal(trackFor({...a,story:{...a.story,connected:true}}),'deck');
 const b=changed(a,{weapon:{...a.weapon,shots:1,mag:5},annex:{...a.annex,guardHP:2},health:92});
 assert.deepEqual(planTick(a,b).effects,['shot','hit','hurt']);assert.deepEqual(planTick(b,changed(b,{notice:'guard-hit'})).effects,[]);
 const c=changed(b,{mode:'street',vehicle:{...b.vehicle,hull:90,speed:6}}),p=planTick(b,c);assert.equal(p.track,'street');assert.equal(p.engine,'street');assert.equal(p.rate,1.25);assert.deepEqual(p.effects,['impact','transfer']);
 const d=changed(c,{mode:'air',aircraft:{...c.aircraft,speed:18}});assert.equal(planTick(c,d).rate,1.5);
 assert.equal(planTick(a,{...a,tick:TRACKS.garage.loopTicks}).offsetTicks,0);
});
test('1000 accepted command observations are deterministic and preserve exact gameplay replay',()=>{
 const a=new SignalLost(),b=new SignalLost(),first=[],second=[];
 for(let i=0;i<1000;i++){const cmd=i===0?use:i<20?walk:idle,prev=a.state,next=a.step(cmd);first.push(planTick(prev,next));const prevB=b.state,nextB=b.step(cmd);second.push(planTick(prevB,nextB));}
 assert.deepEqual(first,second);assert.equal(a.exportRun(),b.exportRun());assert.deepEqual(verifySignal(a.exportRun()),a.state);
});
function fake({resume=null,failStart=false}={}){
 const c={state:'suspended',currentTime:0,destination:{},sources:new Set(),created:0,closed:0,
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};},
  createBuffer(channels,len,rate){const lanes=Array.from({length:channels},()=>new Float32Array(len));return {duration:len/rate,getChannelData:i=>lanes[i]};},
  createBufferSource(){const v={playbackRate:{value:1},connect(){},disconnect(){},start(_when,offset){if(failStart)throw Error('device');assert.ok(offset>=0&&offset<this.buffer.duration);c.sources.add(this);c.created++;},stop(){c.sources.delete(this);}};return v;},
  resume(){if(resume)return resume(c);c.state='running';return Promise.resolve();},
  close(){c.closed++;c.state='closed';return Promise.resolve();}
 };return c;
}
test('audio opt-in, bounded voices, mode switch, pause, mute and disposal',async()=>{
 const c=fake(),audio=new MachineAudio(()=>c),a=state();audio.observe(a,changed(a,{}));assert.equal(c.created,0);assert.equal(await audio.enable(),true);
 let prev=a;for(let i=0;i<30;i++){const next=changed(prev,{weapon:{...prev.weapon,shots:prev.weapon.shots+1}});c.currentTime+=1/60;audio.observe(prev,next);prev=next;}
 assert.equal(audio.snapshot.track,'garage');assert.equal(audio.snapshot.voices,MAX_EFFECT_VOICES);assert.equal(c.sources.size,MAX_EFFECT_VOICES+1);
 let next=changed(prev,{mode:'street'});audio.observe(prev,next);assert.equal(audio.snapshot.track,'street');assert.equal(audio.snapshot.engine,'street');assert.ok(c.sources.size<=MAX_EFFECT_VOICES+2);
 audio.pause();assert.equal(c.sources.size,0);assert.equal(audio.snapshot.voices,0);
 audio.setLevels(.2,.4,true);audio.observe(next,changed(next,{}));assert.equal(c.sources.size,0);audio.setLevels(.2,.4,false);audio.observe(next,changed(next,{}));assert.ok(c.sources.size>0);
 c.state='suspended';c.onstatechange();assert.equal(c.sources.size,0);assert.equal(audio.snapshot.status,'suspended');
 audio.dispose();assert.equal(c.closed,1);assert.equal(c.sources.size,0);assert.equal(await audio.enable(),false);
});
test('failed initialization, failed playback and stale async resume never block gameplay',async()=>{
 const unavailable=new MachineAudio(()=>{throw Error('no device');});assert.equal(await unavailable.enable(),false);assert.equal(unavailable.snapshot.status,'unavailable');
 const c=fake({failStart:true}),bad=new MachineAudio(()=>c);await bad.enable();const r=new SignalLost(),before=r.state,after=r.step(use);bad.observe(before,after);assert.equal(bad.snapshot.status,'unavailable');assert.equal(c.sources.size,0);assert.equal(r.state.tick,1);
 let finish;const delayed=fake({resume:c=>new Promise(resolve=>{finish=()=>{c.state='running';resolve();};})}),audio=new MachineAudio(()=>delayed),pending=audio.enable();audio.disable();finish();assert.equal(await pending,false);assert.equal(audio.snapshot.context,'none');assert.equal(delayed.closed,1);
});
