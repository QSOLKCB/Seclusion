// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {RATE,SAMPLES_PER_TICK,enginePCM} from '../src/music/score.js';
import {SHIFT_EFFECTS,shiftEffect} from '../src/music/shift-sfx.js';
import {MachineAudio,MAX_EFFECT_VOICES} from '../src/music/player.js';

const rms = pcm => Math.sqrt(pcm.reduce((sum,x)=>sum+x*x,0)/pcm.length);
function peak(pcm) {
  let top = 0;
  for (const x of pcm) top = Math.max(top,Math.abs(x));
  return top;
}

test('Cab cues have independent, repeatable stereo attacks and smooth, bounded tails',()=>{
  assert.deepEqual(SHIFT_EFFECTS,['cab-pulse','cab-arc','cab-nova','cab-blast','cab-hit',
    'cab-impact','cab-incoming','cab-pickup','cab-paid','cab-fit']);
  for (const id of ['cab-unknown','shot','constructor',['cab-arc']]) assert.throws(()=>shiftEffect(id),RangeError);
  const attacks = new Set(), engine = rms(enginePCM('street'))*.16;
  let bytes = 0;
  for (const id of SHIFT_EFFECTS) {
    const pcm = shiftEffect(id);
    assert.ok(pcm instanceof Float32Array && pcm.length%2===0 && pcm.length<=RATE*2,id);
    assert.deepEqual(pcm,shiftEffect(id),id);
    assert.ok(peak(pcm)<=.068,id);
    assert.ok([pcm[0],pcm[1],pcm.at(-2),pcm.at(-1)].every(x=>x===0),id);
    const attack = pcm.subarray(0,2*RATE*.035);
    attacks.add(new Bun.CryptoHasher('sha256').update(attack).digest('hex'));
    assert.ok(rms(attack)>2*engine,id);
    assert.ok(rms(pcm.subarray(-2*RATE*.015))<rms(attack)/3,id);
    let left = 0, right = 0, product = 0;
    for (let i=0;i<pcm.length;i+=2) {
      left += pcm[i]**2;
      right += pcm[i+1]**2;
      product += pcm[i]*pcm[i+1];
    }
    // Both channels carry distinct information and survive a mono sum.
    const correlation = product/Math.sqrt(left*right);
    assert.ok(left/right>.5 && left/right<2 && correlation>0 && correlation<.995,id);
    bytes += pcm.byteLength;
  }
  assert.equal(attacks.size,SHIFT_EFFECTS.length);
  assert.ok(bytes<=1536*1024);
});

test('The three cab shots finish by their next trigger and the blast has a separate long decay',()=>{
  for (const [id,ticks] of [['cab-pulse',9],['cab-arc',5],['cab-nova',24]]) {
    const frames = shiftEffect(id).length/2;
    assert.ok(frames>(ticks-1)*SAMPLES_PER_TICK && frames<=ticks*SAMPLES_PER_TICK,id);
  }
  assert.ok(rms(shiftEffect('cab-blast').subarray(RATE))>.002);
});

// Mirror Web Audio ownership and capture the actual PCM sent to each bus.
function device() {
  return {
    state:'suspended',currentTime:0,destination:{},live:new Set(),buffers:[],
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};},
    createBuffer(channels,length,rate){
      assert.equal(rate,RATE);
      const lanes = Array.from({length:channels},()=>new Float32Array(length));
      this.buffers.push(lanes);
      return {lanes,getChannelData:i=>lanes[i]};
    },
    createBufferSource(){
      const live = this.live;
      return {playbackRate:{value:1},connect(bus){this.bus=bus;},disconnect(){this.bus=null;},
        start(){live.add(this);},stop(){live.delete(this);}};
    },
    async resume(){this.state='running';},
    async close(){this.state='closed';}
  };
}

test('Cab bursts share the FX bus, stay below full scale and free their voices on mute or teardown',async()=>{
  const c = device(), audio = new MachineAudio(()=>c);
  audio.effects(['cab-hit']);
  assert.equal(c.buffers.length,0);
  assert.ok(await audio.enable());
  audio.setLevels(1,1);
  audio.drive(1,42);
  const [music,engine] = c.live;
  let maxCue = 0;
  for (const id of SHIFT_EFFECTS) {
    audio.effects([id]);
    const v = [...c.live].at(-1);
    assert.equal(v.bus,engine.bus);
    assert.notEqual(v.bus,music.bus);
    assert.equal(v.buffer.lanes.length,2);
    const pcm = shiftEffect(id);
    for (const [ch,lane] of v.buffer.lanes.entries()) {
      assert.ok(lane.every((x,i)=>x===pcm[2*i+ch]),id);
      maxCue = Math.max(maxCue,peak(lane));
    }
  }
  // Conservative sample-domain bound even if the loudest peaks coincide.
  const bed = Math.max(...music.buffer.lanes.map(peak)) + peak(engine.buffer.lanes[0]);
  assert.ok(bed+MAX_EFFECT_VOICES*maxCue<1);
  audio.effects(Array(MAX_EFFECT_VOICES).fill('cab-blast'));
  assert.equal(audio.snapshot.voices,MAX_EFFECT_VOICES);
  assert.equal(c.live.size,MAX_EFFECT_VOICES+2);
  assert.equal(c.buffers.length,SHIFT_EFFECTS.length+2);
  const last = [...c.live].at(-1);
  last.onended();
  assert.equal(audio.snapshot.voices,MAX_EFFECT_VOICES-1);
  assert.equal(last.bus,null);
  audio.setLevels(.4,.25,true);
  audio.effects(['cab-arc']);
  assert.equal(c.live.size,0);
  audio.setLevels(.4,.25);
  audio.effects(['cab-arc']);
  assert.equal([...c.live][0].bus.gain.value,.25);
  audio.dispose();
  assert.equal(c.live.size,0);
  assert.equal(c.state,'closed');
});

test('Invalid cab batches reject before any playback and keep the enabled device usable',async()=>{
  const c = device(), audio = new MachineAudio(()=>c);
  await audio.enable();
  for (const batch of [null,['cab-hit','cab-unknown'],['door'],Array(1),Array(9).fill('cab-arc')]) {
    assert.throws(()=>audio.effects(batch),TypeError);
  }
  assert.equal(c.buffers.length,0);
  audio.effects(['cab-hit','hit']);
  assert.equal(audio.snapshot.voices,2);
  audio.pause();
  assert.equal(c.live.size,0);
  audio.dispose();
});
