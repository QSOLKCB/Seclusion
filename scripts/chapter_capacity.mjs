// SPDX-License-Identifier: Apache-2.0
// Measure the real geometry/graph admission boundary in an isolated Bun
// process. Every trial creates fresh worlds, including a nearly saturated
// pack whose last airborne objectives are behind a two-storey citywide wall.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {maximumChapterSource,blockedAirChapterSource} from '../src/lab/chapter-capacity.js';
import {compileChapter,serializeChapter,parseChapter,CHAPTER_LIMITS} from '../src/foundry/chapter.js';

if(Bun.version!=='1.4.5')throw Error('Run with pinned Bun 1.4.5');
const args=process.argv.slice(2);
if(args.length && (args.length!==2||args[0]!=='--trials'||!/^\d+$/.test(args[1])))throw Error('Usage: bun run scripts/chapter_capacity.mjs [--trials 1..30]');
const trials=args.length?Number(args[1]):12;
if(!Number.isSafeInteger(trials)||trials<1||trials>30)throw new RangeError('Expected 1..30 trials');
const out=process.env.SECLUSION_CHAPTER_CAPACITY_OUT??'.evidence/sec-207/chapter-capacity';
mkdirSync(dirname(out),{recursive:true});mkdirSync(out);
const hash=data=>createHash('sha256').update(data).digest('hex');
function git(...args){
  const p=Bun.spawnSync(['git',...args],{stdout:'pipe',stderr:'pipe'});
  if(p.exitCode)throw Error('Git identity unavailable');return p.stdout.toString().trim();
}
const files=['scripts/chapter_capacity.mjs','src/lab/chapter-capacity.js',...['','-data','-graph','-geometry','-starter','-duration'].map(s=>'src/foundry/chapter'+s+'.js'),
  'src/foundry/pack.js','src/armoury/equipment.js','src/machines/domain.js','src/city/spatial.js','src/city/flight.js',
  'vendor/fpsjs/modules/sdk/index.js','vendor/fpsjs/modules/hybrid/scene.js','vendor/fpsjs/modules/hybrid/world.js','vendor/fpsjs/modules/hybrid/floor.js'];
const source=()=>Object.fromEntries(files.map(p=>[p,hash(readFileSync(p))]));
const sha=git('rev-parse','HEAD');
const r={format:'seclusion.foundry.chapter-capacity.v1',workload:'foundry-ii-max-world-and-blocked-air.v1',status:'running',
  source:{sha,tree:git('rev-parse','HEAD^{tree}'),worktree:git('status','--porcelain'),files:source()},
  runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore',platform:process.platform,arch:process.arch},
  warmup:1,requested:trials,completed:0,samples:[],limits:CHAPTER_LIMITS,
  retention:{weakReferences:0,cleared:0},memory:{initial:process.memoryUsage()},
  scope:'CPU admission and unreachable-path refusal in this process. CPU weak-reference observations exclude browser and GPU resource lifetime.'};
function persist(){writeFileSync(join(out,'receipt.json'),JSON.stringify(r,null,2)+'\n');}
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const refs=[];
function trial(){
  const raw=maximumChapterSource(),bad=blockedAirChapterSource(),start=performance.now();
  const world=compileChapter(raw);
  const admittedMs=performance.now()-start;
  const tape=serializeChapter(world.chapter), bytes=Buffer.byteLength(tape);
  const atLimit=tape+' '.repeat(CHAPTER_LIMITS.bytes-bytes);
  const parsedAt=performance.now(),imported=parseChapter(atLimit),roundtripMs=performance.now()-parsedAt;
  assert.equal(serializeChapter(imported),tape);
  assert.throws(()=>parseChapter(atLimit+' '),/byte budget/);
  assert.equal(world.world.boxes.length,512);
  refs.push(new WeakRef(world.world),new WeakRef(world.geometry),new WeakRef(compileChapter(imported).world),new WeakRef(imported));
  const t=performance.now();let refusal;
  try{compileChapter(bad);}catch(error){refusal=error;}
  const rejectedMs=performance.now()-t;
  assert.equal(refusal?.message,'Unreachable airborne waypoint');
  const {levels,states,expanded,edgesTested,queueBytes}=refusal.cause;
  assert.equal(levels,30);assert.equal(states,64*64*30);assert.ok(expanded>states*.8&&expanded<=states);
  assert.ok(edgesTested<=states*6);assert.equal(queueBytes,states*5);
  return {admittedMs,roundtripMs,rejectedMs,bytes,id:hash(tape),blocked:{levels,states,expanded,edgesTested,queueBytes}};
}
function quantiles(values){const sorted=[...values].sort((a,b)=>a-b);return {min:sorted[0],median:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)};}
persist();
try{
  r.warmupSample=trial();
  for(let i=0;i<trials;i++){r.samples.push(trial());r.completed++;if(i%4===0)persist();}
  r.memory.beforeGC=process.memoryUsage();
  r.retention.weakReferences=refs.length;
  for(let attempt=1;attempt<=12;attempt++){
    await pause();Bun.gc(true);await pause();
    r.retention.cleared=refs.filter(ref=>ref.deref()===undefined).length;r.retention.gcRounds=attempt;
    if(r.retention.cleared===refs.length)break;
  }
  assert.equal(r.retention.cleared,refs.length,'Detached compiled worlds, geometry and reimported chapter must be collectable');
  r.memory.afterGC=process.memoryUsage();
  r.timeMs=Object.fromEntries(['admittedMs','roundtripMs','rejectedMs'].map(k=>[k,quantiles(r.samples.map(s=>s[k]))]));
  assert.deepEqual(source(),r.source.files);assert.equal(git('rev-parse','HEAD'),sha);
  r.status='pass';
}catch(error){r.status='fail';r.failure=String(error.stack??error);throw error;}
finally{persist();console.log(JSON.stringify({status:r.status,completed:r.completed,timeMs:r.timeMs,retention:r.retention,receipt:join(out,'receipt.json')}));}
