// SPDX-License-Identifier: Apache-2.0
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {TRACKS,PHRASES,phrase,trackWav,effect,EFFECTS,enginePCM} from '../src/music/score.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=p=>Buffer.from(p.buffer,p.byteOffset,p.byteLength);
const tracks=Object.keys(TRACKS).map(id=>{const wav=trackWav(id);return {id,title:TRACKS[id].title,ticks:TRACKS[id].loopTicks,bytes:wav.length,sha256:sha(wav),phrases:Array.from({length:PHRASES},(_,i)=>phrase(id,i).eventSummary())};});
const effects=EFFECTS.map(id=>({id,sha256:sha(effect(id).wav())}));
const engines=['street','air'].map(id=>({id,sha256NativeFloat32:sha(raw(enginePCM(id)))}));
const out=process.env.SECLUSION_MUSIC_OUT||'.evidence';
mkdirSync(out,{recursive:true});
writeFileSync(out+'/machine-score.json',JSON.stringify({format:'seclusion.music-evidence.v2',runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},architecture:process.arch,tracks,effects,engines},null,2)+'\n');
console.log('Generated machine-score.json: '+tracks.length+' original tracks, '+effects.length+' effects, '+engines.length+' engine loops.');
