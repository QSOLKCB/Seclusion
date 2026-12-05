// SPDX-License-Identifier: Apache-2.0
// Actual bounded journal saturation, not a mocked byte counter.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {Seclusion,restoreRun,FREE_CITY_MAX_BYTES,MAX_TICKS} from '../src/city/state.js';
import {fundedGarage} from '../src/lab/free-city-fixtures.js';
import {identity} from '../src/armoury/equipment.js';
const out=process.env.SECLUSION_HISTORY_OUT||'.evidence/sec-205/history-stress';mkdirSync(out,{recursive:true});
const git=(...args)=>{const r=Bun.spawnSync(['git',...args],{stdout:'pipe',stderr:'pipe'});if(r.exitCode)throw Error('Git identity failed');return r.stdout.toString().trim();};
const hash=x=>createHash('sha256').update(x).digest('hex');
const sources=()=>Object.fromEntries([...git('ls-files','--cached','--others','--exclude-standard','src').split('\n').filter(p=>p.endsWith('.js')), 'scripts/free_city_history_stress.mjs'].map(p=>[p,hash(readFileSync(p))]));
const report={format:'seclusion.free-city.history-stress.v1',workload:'sec-205-real-byte-limit.v1',repository:'QSOLKCB/Seclusion',milestone:'SEC-205',commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),worktreeStatus:git('status','--porcelain'),sources:sources(),runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},status:'running',segments:[],acceptedTicks:0,acceptedTransactions:0};
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2)+'\n');save();
const started=performance.now(),funded=fundedGarage();
assert.equal(funded.equipment('purchase',{format:'seclusion.loadout.v1',frame:'service',mods:['open','oxide','standard','balanced']}).ok,true);
let run=Seclusion.continueFreeCity(funded),rejected=false,localCount=0;
function attempt(command,isTick){
 const before=run.state;
 try{if(isTick){run.step(command);report.acceptedTicks++;}else{assert.equal(run.equipment('equip',before.gear.owned.find(item=>identity(item)!==identity(before.gear.equipped))).ok,true);report.acceptedTransactions++;}localCount++;}
 catch(error){
  if(!(error instanceof RangeError)||!error.message.includes('Replay byte budget'))throw error;
  assert.equal(run.state,before);assert.equal(run.fault,null);rejected=true;
  report.rejection={segment:run.segment.index,tick:run.state.tick,operation:isTick?'tick':'equipment',reason:error.message};
 }
}
try{
 for(let segment=run.segment.index;segment<8&&!rejected;segment++){
  localCount=0;
  for(let i=0;i<4096&&!rejected;i++)attempt(null,false);
  if(!rejected){const before=run.exportRun();assert.equal(run.equipment('equip',run.state.gear.equipped).ok,false);assert.equal(run.exportRun(),before);}
  for(let i=0;i<MAX_TICKS&&!rejected;i++)attempt([0,0,127,127,0,0,0,0,0,0],true);
  report.segments.push({index:run.segment.index,ticks:run.segment.ticks,records:localCount,bytes:new TextEncoder().encode(run.exportRun()).length});save();
  if(!rejected&&segment<7)run=Seclusion.continueFreeCity(run);
 }
 assert.equal(rejected,true,'The aggregate byte cap must reject before the eight-segment count is exhausted');
 const tape=run.exportRun(),size=new TextEncoder().encode(tape).length,record=JSON.parse(tape);
 assert.equal(record.commands.length,localCount);assert.ok(size<=FREE_CITY_MAX_BYTES&&size>FREE_CITY_MAX_BYTES-1024);
 assert.equal(restoreRun(tape).exportRun(),tape,'Full admitted predecessor chain reconstructs at the real byte boundary');
 assert.deepEqual(sources(),report.sources,'Source changed during stress qualification');
 report.status='pass';report.final={bytes:size,sha256:hash(tape),tick:run.state.tick,segment:run.segment,credits:run.state.credits};
 writeFileSync(out+'/final-run.json',tape);
}catch(error){report.status='fail';report.error=String(error.stack||error);throw error;}
finally{report.elapsedMs=performance.now()-started;report.memory=process.memoryUsage();save();console.log(JSON.stringify({status:report.status,ticks:report.acceptedTicks,transactions:report.acceptedTransactions,report:out+'/manifest.json'}));}
