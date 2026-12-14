// SPDX-License-Identifier: Apache-2.0
import {createChipAudio,makeChipWave,PAULA_CLOCK,CHIP_AUDIO_RATE} from '../../vendor/fpsjs/vendor/vanillajs/modules/chip-audio/index.js';
import {createVehicleVoice,defaultVehicleSound} from '../../vendor/fpsjs/vendor/vanillajs/modules/vehicle-audio/index.js';
export const RATE=CHIP_AUDIO_RATE,SAMPLES_PER_TICK=800,PHRASES=4;
const rows=[
 ['garage','Cold Boot',18,[36,36,39,34],[0,7,12,7,3,7,10,7], [0,4,8,12]],
 ['street','Neon Arteries',12,[40,43,35,38],[0,12,7,15,12,7,3,10],[0,3,6,8,10,14]],
 ['annex','Containment Breach',10,[38,38,41,37],[0,1,7,6,12,6,1,10],[0,2,4,6,8,10,12,14]],
 ['air','Above the Wall',15,[45,41,48,43],[0,7,12,14,19,14,12,7],[0,4,7,8,12,15]],
 ['relay','Midnight Relay',9,[38,34,41,36],[0,7,10,14,12,10,7,3],[0,3,4,6,8,11,12,15]],
 ['glass','Glass Harbour',16,[41,36,38,34],[7,12,14,10,3,7,0,3],[0,5,8,12,14]],
 ['shift','Double Shift',11,[33,36,40,38],[12,12,3,7,10,15,14,7],[0,2,4,7,8,10,12,14,15]],
 ['deck','Stillwater',20,[33,36,40,35],[0,3,7,12,10,7,3,14],[0,8]]
];
export const TRACKS=Object.freeze(Object.fromEntries(rows.map(([id,title,step,roots,lead,drums])=>[id,Object.freeze({id,title,step,roots:Object.freeze(roots),lead:Object.freeze(lead),drums:Object.freeze(drums),loopTicks:step*16*PHRASES})])));
const wave={
 bass:makeChipWave({wave:'triangle',frames:32}),
 lead:makeChipWave({wave:'square',frames:32,duty:92}),
 arp:makeChipWave({wave:'saw',frames:32}),
 noise:makeChipWave({wave:'noise',frames:256,seed:2096})
};
const period=(note,len)=>Math.max(124,Math.min(65535,Math.round(PAULA_CLOCK.pal/(440*2**((note-69)/12)*len))));
export function phrase(id,index){
 const t=Object.hasOwn(TRACKS,id)?TRACKS[id]:null;if(!t||!Number.isInteger(index)||index<0||index>=PHRASES)throw RangeError('Unknown phrase');
 const step=t.step*SAMPLES_PER_TICK,frames=16*step,events=[],root=t.roots[index];
 function add(channel,n,length,note,sample,volume,attack,decay,sustain,release){
  const duration=Math.min(length*step,frames-n*step);
  events.push({id:events.length+1,channel,start:n*step,duration,gate:Math.max(1,Math.floor(duration*.70)),period:period(note,sample.length),volume,attack,decay,sustain,release,loop:true,sample});
 }
 for(let n=0;n<16;n++){
  if(id==='shift'){
   if([0,3,6,8,11,14].includes(n))add(0,n,2,root+(n%8===3?12:0),wave.bass,36,1,3,9,3);
   if(n%4!==2)add(1,n,1,root+24+t.lead[(n+index)%8],wave.arp,18,1,2,6,3);
   if(n%4===2)add(2,n,2,root+19,wave.lead,14,2,2,5,2);
  }else if(id==='glass'){
   if(n%4===0)add(0,n,4,root,wave.bass,35,3,4,10,5);
   if(n%2===0)add(1,n,2,root+24+t.lead[n/2],wave.bass,29,3,4,8,4);
   if(n%2)add(2,n,1,root+12+t.lead[(n+index)%8],wave.lead,12,2,3,4,3);
  }else{
   if(n%2===0)add(0,n,2,root+(n===14?7:0),wave.bass,34,1,3,9,3);
   if(id!=='garage'||n%2===0)add(1,n,1,root+24+t.lead[(n+index*2)%8],wave.lead,19,1,2,8,2);
   if(n%4===0)add(2,n,4,root+12+(n%8===4?7:3),wave.arp,15,5,4,7,4);
  }
  if(t.drums.includes(n))add(3,n,1,n%4===0?31:47,wave.noise,n%4===0?27:15,0,1,2,1);
 }
 return createChipAudio({frames,clock:'pal',filter:id==='deck'?'led-approx':'off',events});
}
export function renderTrack(id){
 const t=Object.hasOwn(TRACKS,id)?TRACKS[id]:null;if(!t)throw RangeError('Unknown track');
 const out=new Int16Array(t.loopTicks*SAMPLES_PER_TICK*2);let offset=0;
 for(let i=0;i<PHRASES;i++){const pcm=phrase(id,i).renderAll();out.set(pcm,offset);offset+=pcm.length;}
 return out;
}
// Original short cues, [pitch, waveform, duration in ticks, volume].
const cues={
 step:[38,'noise',5,12],shot:[35,'noise',10,46],hit:[52,'square',6,27],hurt:[31,'saw',12,32],
 reload:[67,'noise',9,20],door:[43,'triangle',20,25],impact:[29,'noise',18,40],
 transfer:[55,'triangle',14,22],mission:[72,'triangle',28,30],trade:[76,'square',10,20],
 carrier:[79,'triangle',10,22],error:[40,'saw',15,26],death:[29,'triangle',36,30],
 // Append-only original HOSTILE CITY cues preserve every historical cue index.
 'shot-service':[48,'square',8,33],'shot-pulse':[66,'square',4,27],
 'shot-heavy':[27,'saw',18,44],'shot-signal':[83,'triangle',12,38],
 'shot-road-pulse':[42,'square',10,39],'shot-road-projector':[23,'saw',22,46],
 'shot-air-pulse':[59,'square',8,36],'shot-air-lance':[88,'triangle',16,42],
 'hostile-down':[47,'noise',24,31],'supply-take':[80,'triangle',14,25]
};
export const EFFECTS=Object.freeze(Object.keys(cues));
export function effect(id){
 const c=Object.hasOwn(cues,id)?cues[id]:null;if(!c)throw RangeError('Unknown cue');
 const [note,kind,ticks,volume]=c,frames=ticks*SAMPLES_PER_TICK,sample=makeChipWave({wave:kind,frames:kind==='noise'?256:32,seed:2096+EFFECTS.indexOf(id)});
 const event={id:1,channel:0,start:0,duration:frames,gate:Math.floor(frames*.55),period:period(note,sample.length),volume,attack:0,decay:2,sustain:4,release:3,loop:true,sample};
 return createChipAudio({frames,events:[event,{...event,id:2,channel:1,volume:Math.floor(volume*.7)}]});
}
// Same-runtime deterministic telemetry synthesis, reused as a bounded cosmetic loop.
// A 10ms edge window suppresses discontinuities; device playback rate follows speed.
export function enginePCM(mode){
 if(mode!=='street'&&mode!=='air')throw RangeError('Unknown engine');
 const air=mode==='air',profile={...defaultVehicleSound(),seed:air?901:902,cylinders:air?8:4,exhaustTone:air?1.5:.8,tyreGain:air?0:.10,engineGain:.24,exhaustGain:.12,shiftGain:0};
 const voice=createVehicleVoice(profile),controls={rpm:air?2400:1200,throttle:.45,load:air?0:.5,slip:0,brake:0,speed:air?12:6,gear:1},out=new Float32Array(RATE);
 for(let i=0;i<RATE;i+=8000)out.set(voice.render(controls,Math.min(8000,RATE-i)),i);
 for(let i=0;i<480;i++){const g=i/480;out[i]*=g;out[RATE-1-i]*=g;}
 out[0]=out[RATE-1]=0;return out;
}

export function trackWav(id){
 const pcm=renderTrack(id),bytes=new Uint8Array(44+pcm.byteLength),v=new DataView(bytes.buffer);
 const ascii=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
 ascii(0,'RIFF');v.setUint32(4,36+pcm.byteLength,true);ascii(8,'WAVE');ascii(12,'fmt ');
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*4,true);
 v.setUint16(32,4,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,pcm.byteLength,true);
 for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,pcm[i],true);
 return bytes;
}
