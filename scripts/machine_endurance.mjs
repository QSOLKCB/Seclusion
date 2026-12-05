// SPDX-License-Identifier: Apache-2.0
// Run independent public v7 ownership and control lifecycles, alternating
// fitted road and VTOL machines. The underlying verified v6 saves stay intact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {Seclusion,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave} from '../src/city/save.js';
import {machinesReady,runMachineLifecycle,MACHINE_LIFECYCLE_WORKLOAD} from '../src/lab/machine-fixtures.js';

const args=process.argv.slice(2);
if (args.length && (args.length!==2 || args[0]!=='--cycles' || !/^\d+$/.test(args[1]))) {
  throw Error('Usage: bun run scripts/machine_endurance.mjs [--cycles 1..1000]');
}
const cycles=args.length?Number(args[1]):1000;
if (!Number.isSafeInteger(cycles) || cycles<1 || cycles>1000) throw RangeError('Expected 1..1000 cycles');
if (Bun.version!=='1.4.5') throw Error('Expected pinned Bun 1.4.5');
const out=process.env.SECLUSION_MACHINE_OUT||'.evidence/sec-206/endurance';
mkdirSync(dirname(out),{recursive:true});
mkdirSync(out); // never replace previous or concurrent evidence
const digest=data=>createHash('sha256').update(data).digest('hex');
function git(...args) {
  const result=Bun.spawnSync(['git',...args],{stdout:'pipe',stderr:'pipe',timeout:10000});
  if(result.exitCode!==0) throw Error('Failed to establish git identity');
  return result.stdout.toString().trim();
}
function sourceIdentity() {
  const files=git('ls-files','-z','--cached','--others','--exclude-standard','src','vendor','scripts/machine_endurance.mjs').split('\0').filter(Boolean).sort();
  return {commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),status:git('status','--porcelain'),
    files:Object.fromEntries(files.map(file=>[file,digest(readFileSync(file))]))};
}
const started=performance.now();
const report={format:'seclusion.machine.endurance.v1',workload:MACHINE_LIFECYCLE_WORKLOAD,source:sourceIdentity(),
  runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore',platform:process.platform,arch:process.arch},
  status:'running',requested:cycles,completed:0,failed:0,rejected:{duplicatePurchase:0,occupiedSale:0,duplicateSale:0},
  cases:{},peak:{owned:0,deployed:0,controlled:0,builds:0},elapsedMs:[],memory:[{cycle:0,...process.memoryUsage()}],
  limits:['One verified public v6 predecessor for each family. Each cycle owns a fresh v7 continuation.',
    'Every cycle checks the full exported replay against its scenario reference. The first and last saves for each family undergo complete independent decoding.',
    'Bun memory samples and simulation duration describe these CPU workloads. Actual browser render/allocation observations are independent.']};
const persist=()=>writeFileSync(join(out,'receipt.json'),JSON.stringify(report,null,2)+'\n');
let activeCycle=null,stage='fixture generation';
persist();
try {
  const predecessors={},baselineTapes={},tapes={};
  for(const kind of cycles===1?['road']:['road','air']){
    const source=machinesReady(kind,kind==='road'?'guild':'circuit');
    const tape=source.exportRun(), restored=restoreRun(tape);
    assert.equal(restored.exportRun(),tape);
    baselineTapes[kind]=tape; predecessors[kind]=restored;
    writeFileSync(join(out,kind+'-predecessor.json'),tape);
    report.cases[kind]={seed:JSON.parse(tape).seed,predecessorSha256:digest(tape),completed:0,verifiedSaves:0};
  }
  for(let i=0;i<cycles;i++){
    stage='public lifecycle';activeCycle=i+1;
    const kind=i%2?'air':'road',row=report.cases[kind],begin=performance.now();
    const run=Seclusion.continueMachines(predecessors[kind]);
    const observation=runMachineLifecycle(run,kind);
    const tape=run.exportRun(),previous=tapes[kind];
    if(previous===undefined){
      tapes[kind]=tape;
      row.finalReplaySha256=digest(tape);row.scenario=observation;row.finalState=run.state;
      writeFileSync(join(out,kind+'-result.json'),tape);
    } else assert.equal(tape,previous,'All equivalent scenarios must reconstruct identical histories');
    if(previous===undefined||i+2>=cycles){
      stage='bounded save restoration';
      const save=encodeSave(run);
      assert.equal(decodeSave(save).exportRun(),tape);row.verifiedSaves++;
      row.finalSaveSha256=digest(save);
    }
    stage='cycle audit';
    for(const [key,n] of Object.entries(observation.rejected))report.rejected[key]+=n;
    report.peak.owned=Math.max(report.peak.owned,observation.peakOwned);
    report.peak.deployed=Math.max(report.peak.deployed,observation.peakDeployed);
    report.peak.builds=Math.max(report.peak.builds,observation.peakBuilds);
    report.peak.controlled=1; // Each public route asserts exclusive control, then a ground exit.
    row.completed++;report.completed++;activeCycle=null;
    report.elapsedMs.push(performance.now()-begin);
    if(report.completed%100===0){report.memory.push({cycle:report.completed,...process.memoryUsage()});persist();console.log('Machine lifecycles '+report.completed+'/'+cycles);}
  }
  stage='final integrity';
  for(const kind of Object.keys(predecessors))assert.equal(predecessors[kind].exportRun(),baselineTapes[kind]);
  assert.deepEqual(sourceIdentity(),report.source,'Candidate changed during qualification');
  report.status='pass';
} catch(error){
  if(activeCycle!==null)report.failed++;
  Object.assign(report,{status:'fail',activeCycle,stage,error:String(error.stack||error)});
  throw error;
} finally {
  report.totalElapsedMs=performance.now()-started;
  report.memory.push({cycle:report.completed,...process.memoryUsage()});
  persist();
  console.log(JSON.stringify({status:report.status,completed:report.completed,report:join(out,'receipt.json')}));
}
