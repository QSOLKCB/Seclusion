// SPDX-License-Identifier: Apache-2.0
// Fresh official source, physical mission input, journal, cache isolation and
// single payout in each cycle. Complete story timing and GPU are separate.
import assert from 'node:assert/strict';
import {sha256 as hash,git,sourceFiles} from './long_night_evidence.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {openLongNight,restoreLongNight} from '../src/long-night/campaign.js';
import {encodeSave} from '../src/city/save.js';
import {endingSources,fittedEnding} from '../src/lab/long-night-sources.js';
import {finishNightOperation} from '../src/lab/long-night-route.js';

const args=process.argv.slice(2);
if(args.length&&(args.length!==2||args[0]!=='--cycles'||!/^\d+$/.test(args[1])))throw Error('Usage: bun run scripts/long_night_endurance.mjs [--cycles 1..1000]');
const cycles=args.length?Number(args[1]):1000;
if(Bun.version!=='1.4.5'||!Number.isSafeInteger(cycles)||cycles<1||cycles>1000)throw Error('Expected pinned Bun and 1..1000 journeys.');
const out=process.env.SECLUSION_NIGHT_OUT??'.evidence/sec-208/endurance';
mkdirSync(dirname(out),{recursive:true});mkdirSync(out);
const sources=()=>sourceFiles('scripts/long_night_endurance.mjs');
const r={format:'seclusion.long-night.endurance.v1',workload:'anchored-public-lamp-nine.v1',commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
 worktree:git('status','--porcelain'),inputs:sources(),runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},status:'running',
 cycles,completed:0,failed:0,duplicateRejections:0,payloadObserved:0,verifiedExports:0,independentRestores:0,elapsedMs:[],memory:[],scenarios:{}};
const save=()=>writeFileSync(join(out,'receipt.json'),JSON.stringify(r,null,2)+'\n');save();
let active=0;const started=performance.now();
try{
 const anchors={guild:encodeSave(fittedEnding('guild')),circuit:encodeSave(endingSources('circuit')[0])};
 const references={};
 for(let i=0;i<cycles;i++){
  active=i+1;const t=performance.now(),f=i%2?'circuit':'guild';
  const s=await openLongNight(anchors[f]),initial=s.state,run=await s.start('lamp-nine');let parcel=false;
  finishNightOperation(run,f,(_n,live,stage)=>{if(stage==='objective'&&live.state.item)parcel=true;});
  assert.ok(parcel);r.payloadObserved++;
  const earned=run.earned,tick=run.state.tick;assert.equal(run.state.phase,'clear');await s.advance();
  assert.equal(s.state.credits,initial.credits+earned);assert.ok(earned>0);
  assert.deepEqual(s.state.goods,initial.goods);assert.deepEqual(s.state.sealedCargo,initial.sealedCargo);assert.deepEqual(s.state.machines,initial.machines);
  assert.equal(s.state.item,null);await assert.rejects(s.start('lamp-nine'));r.duplicateRejections++;
  const wire=await s.export(),tape=hash(wire);r.verifiedExports++;
  if(!references[f]){references[f]=wire;r.scenarios[f]={anchor:hash(anchors[f]),tape,bytes:Buffer.byteLength(wire),ticks:tick,reward:earned,journeys:0};}
  assert.equal(wire,references[f]);
  if(i<2||i>=cycles-2||i%50<2){const restored=await restoreLongNight(wire);assert.equal(await restored.export(),wire);r.independentRestores++;}
  r.scenarios[f].journeys++;r.completed++;r.elapsedMs.push(performance.now()-t);
  if(i%25===0||i===cycles-1){r.memory.push({cycle:i+1,...process.memoryUsage()});save();}
 }
 assert.deepEqual(sources(),r.inputs);assert.equal(git('rev-parse','HEAD'),r.commit);
 r.status='pass';
}catch(error){r.status='fail';r.failed++;r.failure={cycle:active,message:String(error.stack??error)};throw error;}
finally{r.totalMs=performance.now()-started;save();console.log(JSON.stringify({status:r.status,completed:r.completed,cycles:r.cycles,ms:r.totalMs,restores:r.independentRestores,out}));}
