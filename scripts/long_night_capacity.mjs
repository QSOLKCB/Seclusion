// SPDX-License-Identifier: Apache-2.0
// Real official inputs saturate either journal dimension. Keep a complete
// restorable proof and the rejection preserving its exact last state.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {openLongNight,restoreLongNight,LONG_NIGHT_LIMITS} from '../src/long-night/campaign.js';
import {endingSources} from '../src/lab/long-night-sources.js';
import {wreckAircraft} from '../src/lab/long-night-fixtures.js';
import {sha256,git,sourceFiles} from './long_night_evidence.mjs';

const mode=process.argv[2];
if(Bun.version!=='1.4.5'||!['events','bytes'].includes(mode))throw Error('Usage: pinned bun run scripts/long_night_capacity.mjs events|bytes');
const out=process.env.SECLUSION_NIGHT_CAPACITY_OUT??'.evidence/sec-208/capacity-'+mode;
mkdirSync(dirname(out),{recursive:true});mkdirSync(out);
const files=()=>sourceFiles('scripts/long_night_capacity.mjs');
const started=performance.now(),p={format:'seclusion.long-night.capacity.v1',mode,workload:'actual-night-journal-saturation.v1',
 source:{commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),worktree:git('status','--porcelain'),files:files()},
 runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},status:'running',segments:0,retries:0,
 acceptedTicks:0,samples:[],limits:LONG_NIGHT_LIMITS};
const retain=()=>writeFileSync(join(out,'receipt.json'),JSON.stringify(p,null,2)+'\n');retain();
const input=[0,0,127,127,0,0,0,0,0,0];
try{
 const source=endingSources('guild')[0].exportRun(),session=await openLongNight(source);
 const id=mode==='bytes'?'lamp-nine':'printed-shift';await session.start(id);
 const action=async op=>{
  try{await op();return true;}
  catch(error){if(!(error instanceof RangeError)||!error.message.includes('campaign journal budget'))throw error;
   p.refusal={events:session.state.events,segment:session.state.segmentIndex,operationTick:session.state.operationTick,reason:error.message};
   return false;}
 };
 for(let i=0;i<LONG_NIGHT_LIMITS.events+2;i++){
  const run=session.active;
  if(mode==='events')wreckAircraft(run);
  else while(run.state.phase==='running')run.step(input);
  p.acceptedTicks+=run.segment.ticks;
  const before=run.state;
  if(!await action(()=>session.advance())){assert.equal(session.active.state,before);break;}
  p.segments++;
  if(session.state.phase==='failed'){
   const rejected=session.active.state;
   if(!await action(()=>session.retry())){assert.equal(session.active.state,rejected);break;}
   p.retries++;
  }
  if(i%8===0){p.samples.push({events:session.state.events,ticks:p.acceptedTicks,rss:process.memoryUsage().rss});retain();}
 }
 assert.ok(p.refusal);
 let wire=await session.export();const bytes=Buffer.byteLength(wire);
 if(mode==='events')assert.equal(session.state.events,128);
 else assert.ok(bytes>LONG_NIGHT_LIMITS.bytes-2*LONG_NIGHT_LIMITS.segmentBytes&&bytes<=LONG_NIGHT_LIMITS.bytes,
  'A real near-full aggregate tape must remain exportable.');
 p.final={bytes,sha256:sha256(wire),events:session.state.events,phase:session.state.phase};
 writeFileSync(join(out,'final.json'),wire);
 const restored=await restoreLongNight(wire);assert.equal(sha256(await restored.export()),p.final.sha256);
 if(mode==='bytes'){
  // Test the exact external UTF-8 envelope limit separately from the space
  // reserved for a live 18,000-tick segment above. Padding adds no game events.
  const withPadding=wire+' '.repeat(LONG_NIGHT_LIMITS.bytes-bytes);
  assert.equal(sha256(await (await restoreLongNight(withPadding)).export()),p.final.sha256);
  await assert.rejects(restoreLongNight(withPadding+' '),/byte budget/);
  p.inputBytes={accepted:Buffer.byteLength(withPadding),rejected:Buffer.byteLength(withPadding)+1};
 }
 assert.deepEqual(files(),p.source.files);assert.equal(git('rev-parse','HEAD'),p.source.commit);
 p.status='pass';
}catch(error){p.status='fail';p.error=String(error.stack??error);throw error;}
finally{p.elapsedMs=performance.now()-started;p.memory=process.memoryUsage();retain();console.log(JSON.stringify({status:p.status,mode,final:p.final,out}));}
