// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {route,WORKLOAD,SEED,CYCLES,C,action,invariants} from '../src/lab/fixture.js';
import {SignalLost,restoreRun} from '../src/signal/state.js';
import {encodeSave,decodeSave,saveLocal,loadLocal,importCampaign,SLOT,BACKUP,QUARANTINE,LEGACY_SLOT} from '../src/signal/save.js';
import {Underworld} from '../src/underworld/state.js';
import {encodeSave as legacySave} from '../src/underworld/save.js';
import {planTick} from '../src/music/events.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
const out=process.env.SECLUSION_LAB_OUT||'.evidence/containment';mkdirSync(out,{recursive:true});
const report={format:'seclusion.containment.endurance.v2',workload:WORKLOAD,seed:SEED,runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},platform:process.platform,architecture:process.arch,status:'running',cases:[]};
function persist(){writeFileSync(out+'/endurance.json',JSON.stringify(report,null,2)+'\n');}
function test(name,fn){const start=performance.now();try{const details=fn();report.cases.push({name,status:'pass',elapsedMs:performance.now()-start,...details});}catch(e){report.cases.push({name,status:'fail',elapsedMs:performance.now()-start,error:String(e.stack||e)});report.status='fail';persist();throw e;}persist();}
let tape,normal;
test('cross-domain endurance and replay',()=>{
 const events=createHash('sha256');const a=route({cycles:CYCLES,onStep:(before,after)=>events.update(JSON.stringify(planTick(before,after))+'\n')});
 tape=a.run.exportRun();const b=route({cycles:CYCLES});assert.equal(b.run.exportRun(),tape);assert.equal(restoreRun(tape).exportRun(),tape);
 assert.equal(a.counts.road,CYCLES);assert.equal(a.counts.air,CYCLES);writeFileSync(out+'/endurance-run.json',tape);
 return {cycles:a.counts,duplicateRewardAttempts:CYCLES,ticks:a.run.state.tick,replaySha256:sha(tape),audioEventSha256:events.digest('hex')};
});
test('save continuation and legacy migration',()=>{
 normal=route().run;const saved=encodeSave(normal),copy=decodeSave(saved);assert.equal(copy.exportRun(),normal.exportRun());
 normal.step(C.idle);copy.step(C.idle);assert.equal(copy.exportRun(),normal.exportRun());
 const old=new Underworld(SEED);old.step(C.use);for(let i=0;i<20;i++)old.step(C.forward);old.step(C.use);
 const migration=importCampaign(legacySave(old)),{story,...projection}=migration.state;assert.deepEqual(projection,old.state);assert.equal(story.logs,1);
 return {saveSha256:sha(saved),migratedTicks:old.state.tick};
});
test('storage write fault matrix',()=>{
 const first=new SignalLost(SEED),valid=encodeSave(first);first.step(C.use);const next=encodeSave(first);
 const scenarios=[{name:'normal',initial:[[SLOT,valid],[BACKUP,valid]],recover:false,writes:[BACKUP,SLOT]},
 {name:'primary',initial:[[SLOT,'broken-primary'],[BACKUP,valid]],recover:true,writes:[QUARANTINE,SLOT]},
 {name:'backup',initial:[[SLOT,valid],[BACKUP,'broken-backup']],recover:true,writes:[QUARANTINE,BACKUP,SLOT]}];
 const results=[];
 for(const s of scenarios)for(const key of s.writes){
  const data=new Map([...s.initial,[LEGACY_SLOT,'legacy bytes']]);let fail=true;
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail&&k===key)throw Error('injected storage failure');data.set(k,v);}};
  assert.throws(()=>saveLocal(storage,first,{recover:s.recover}),/injected/);
  assert.equal(data.get(SLOT),s.initial[0][1]);assert.equal(data.get(LEGACY_SLOT),'legacy bytes');
  const good=[data.get(SLOT),data.get(BACKUP)].filter(v=>v===valid);assert.ok(good.length);
  fail=false;saveLocal(storage,first,{recover:s.recover});assert.equal(data.get(SLOT),next);assert.equal(loadLocal(storage).exportRun(),first.exportRun());
  if(s.recover)assert.equal(data.get(QUARANTINE),s.name==='primary'?'broken-primary':'broken-backup');
  results.push({scenario:s.name,failedWrite:key,retry:'pass'});
 }
 return {faults:results};
});
test('seeded malformed input and replay mutations',()=>{
 const run=new SignalLost(SEED),original=run.exportRun();let seed=SEED;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(let i=0;i<1000;i++){
  const c=[...C.idle],slot=random()%10;c[slot]=[NaN,Infinity,999,-999,null,'1'][random()%6];
  assert.throws(()=>run.step(c));assert.equal(run.exportRun(),original);
 }
 const originalRecord=JSON.parse(normal.exportRun());
 const mutations=[r=>r.result.credits++,r=>r.result.weapon.mag++,r=>r.result.vehicle.driver=null,r=>r.result.story.ending='circuit',r=>r.engine='unknown',r=>r.commands[0][0]=99,r=>r.commands.push([0]),r=>r.rules='unknown'];
 for(const mutate of mutations){const r=structuredClone(originalRecord);mutate(r);assert.throws(()=>restoreRun(JSON.stringify(r)));}
 invariants(run.state);return {invalidCommands:1000,replayMutations:mutations.length};
});
report.status='pass';persist();console.log(JSON.stringify(report,null,2));
