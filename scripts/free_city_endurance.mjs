// SPDX-License-Identifier: Apache-2.0
// Independent bounded lifecycle scenarios, not 1,000 jobs in a single ledger.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {Seclusion,restoreRun,FREE_CITY_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave} from '../src/city/save.js';
import {CITY_ACTION_FORMAT,cargoUnits} from '../src/free-city/domain.js';
import {fundedGarage,job} from '../src/lab/free-city-fixtures.js';
import {C} from '../src/lab/fixture.js';

const args=process.argv.slice(2);
if(args.length!==0&&(args.length!==2||args[0]!=='--cycles'||!/^\d+$/.test(args[1])))throw Error('Usage: bun run scripts/free_city_endurance.mjs [--cycles 1..1000]');
const cycles=args.length?Number(args[1]):1000;
if(!Number.isSafeInteger(cycles)||cycles<1||cycles>1000)throw RangeError('Cycles must be 1..1000');
const out=process.env.SECLUSION_FREE_CITY_OUT||'.evidence/sec-205/endurance';mkdirSync(out,{recursive:true});
const sha=text=>createHash('sha256').update(text).digest('hex');
function git(...argv){const r=Bun.spawnSync(['git',...argv],{stdout:'pipe',stderr:'pipe'});if(r.exitCode)throw Error('Git identity failed');return r.stdout.toString().trim();}
const sourceFiles=[...new Set(git('ls-files','--cached','--others','--exclude-standard','src').split('\n').filter(Boolean)),'scripts/free_city_endurance.mjs'].sort();
const sourceHashes=()=>Object.fromEntries(sourceFiles.map(file=>[file,sha(readFileSync(file))]));
const identity=()=>({repository:'QSOLKCB/Seclusion',commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),status:git('status','--porcelain','--untracked-files=normal'),sources:sourceHashes()});
const begin=performance.now(),report={format:'seclusion.free-city.endurance.v1',milestone:'SEC-205',workload:'sec-205-public-cancel-trade.v1',classification:'EXECUTED',status:'running',identity:identity(),runtime:{name:'Bun',version:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},environment:{platform:process.platform,architecture:process.arch},requestedCycles:cycles,completedCycles:0,failedCycles:0,contractCompletions:0,contractCancellations:0,rejectedOperations:{duplicate:0,insufficientCredits:0},peak:{activeContracts:0,sealedCargo:0,cargoUnits:0,activeMissionActors:0,patrolEntities:0,encounterEntities:0},elapsedMs:[],memory:[{cycle:0,...process.memoryUsage()}],limitations:['Independent scenarios start from one verified admitted predecessor; no contract reset is admitted in a ledger.','Bun memory and elapsed observations do not measure Chromium rendering or native GPU performance.','This workload verifies cancellation and trade lifecycles; successful end-to-end contracts are a separate public-input workload.']};
let activeCycle=null,stage='baseline';
function persist(){writeFileSync(out+'/endurance.json',JSON.stringify(report,null,2)+'\n');}
function action(run,op,extra){const request={format:CITY_ACTION_FORMAT,seq:run.state.freeCity.nextSequence,op,...extra};assert.equal(run.cityAction(request).ok,true);return request;}
function observe(run){const s=run.state;for(const [key,value] of Object.entries({activeContracts:s.freeCity.contracts.filter(c=>c.status==='ACTIVE'||c.status==='ACCEPTED').length,sealedCargo:s.freeCity.sealedCargo.length,cargoUnits:cargoUnits(s),activeMissionActors:s.encounters.filter(n=>n.status==='active').length,patrolEntities:s.patrols.length,encounterEntities:s.encounters.length}))report.peak[key]=Math.max(report.peak[key],value);}
persist();
try{
 const generated=fundedGarage(),baseline=restoreRun(generated.exportRun()),baselineText=baseline.exportRun();
 assert.equal(baselineText,generated.exportRun());assert.ok(baseline.cityContext.canReach(baseline.state,'garage09'));assert.equal(baseline.state.credits,336);
 writeFileSync(out+'/baseline-run.json',baselineText);report.baseline={sha256:sha(baselineText),tick:baseline.state.tick,credits:baseline.state.credits,segment:baseline.segment};
 // Separate public initial scenario provides a legitimate insufficient-credit
 // boundary without injecting a negative or arbitrary balance into the ledger.
 const poor=new Seclusion(2096,FREE_CITY_RULES);for(let i=0;i<43;i++)poor.step([1,0,0,0,0,0,0,0,0,0]);
 assert.ok(poor.cityContext.canReach(poor.state,'garage09'));assert.equal(poor.state.credits,0);const poorTape=poor.exportRun();assert.equal(restoreRun(poorTape).exportRun(),poorTape);
 report.insufficientBaseline={sha256:sha(poorTape),tick:poor.state.tick,credits:0};writeFileSync(out+'/insufficient-run.json',poorTape);
 let finalRun;
 for(let cycle=0;cycle<cycles;cycle++){
  activeCycle=cycle+1;stage='cycle';
  const start=performance.now(),run=Seclusion.continueFreeCity(baseline),initial=run.state;
  const accepted=action(run,'accept',{contractId:job(run,'courier').id});assert.equal(job(run,'courier').status,'ACCEPTED');observe(run);
  const beforeDuplicate=run.exportRun();assert.equal(run.cityAction(accepted).ok,false);assert.equal(run.exportRun(),beforeDuplicate);report.rejectedOperations.duplicate++;
  run.step(C.use);assert.equal(job(run,'courier').status,'ACTIVE');assert.equal(run.state.freeCity.sealedCargo.length,1);observe(run);
  action(run,'cancel',{contractId:job(run,'courier').id});assert.equal(job(run,'courier').status,'CANCELLED');assert.equal(run.state.freeCity.sealedCargo.length,0);assert.equal(run.state.credits,initial.credits);report.contractCancellations++;
  const buy=run.quote('garage09','alloy',2,'buy');assert.equal(buy.ok,true);action(run,'buy',{siteId:'garage09',commodityId:'alloy',quantity:2,expectedTotal:buy.total});observe(run);
  assert.equal(run.state.freeCity.goods.alloy,2);const sell=run.quote('garage09','alloy',2,'sell');assert.equal(sell.ok,true);action(run,'sell',{siteId:'garage09',commodityId:'alloy',quantity:2,expectedTotal:sell.total});
  assert.equal(run.state.freeCity.goods.alloy,0);assert.deepEqual(run.state.freeCity.stocks,initial.freeCity.stocks);assert.equal(run.state.credits,initial.credits-buy.total+sell.total);assert.equal(buy.total-sell.total,8);
  assert.deepEqual(run.state.inventory,initial.inventory);assert.deepEqual(run.state.gear,initial.gear);assert.deepEqual(run.state.economy.factions,initial.economy.factions);assert.equal(run.state.economy.xp,initial.economy.xp);assert.equal(run.state.freeCity.nextSequence,initial.freeCity.nextSequence+4);
  const quote=poor.quote('garage09','alloy',1,'buy'),reject=poor.cityAction({format:CITY_ACTION_FORMAT,seq:poor.state.freeCity.nextSequence,op:'buy',siteId:'garage09',commodityId:'alloy',quantity:1,expectedTotal:quote.total});
  assert.equal(reject.ok,false);assert.equal(reject.reason,'Insufficient credits.');assert.equal(poor.exportRun(),poorTape);report.rejectedOperations.insufficientCredits++;
  // Each cycle verifies the full predecessor chain and v6 save restoration.
  const tape=run.exportRun(),restored=decodeSave(encodeSave(run));assert.equal(restored.exportRun(),tape);assert.equal(sha(tape),sha(restored.exportRun()));
  if(finalRun)assert.equal(tape,finalRun.exportRun(),'Equivalent isolated workloads remain deterministic');
  finalRun=run;report.completedCycles++;report.elapsedMs.push(performance.now()-start);activeCycle=null;
  if((cycle+1)%100===0){report.memory.push({cycle:cycle+1,...process.memoryUsage()});persist();console.log('Free City cycles '+report.completedCycles+'/'+cycles);}
 }
 stage='final-integrity';
 assert.equal(baseline.exportRun(),baselineText,'Repeated continuations preserve their predecessor');
 report.final={sha256:sha(finalRun.exportRun()),state:finalRun.state,segment:finalRun.segment};writeFileSync(out+'/final-run.json',finalRun.exportRun());
 report.identityAfter=identity();assert.deepEqual(report.identityAfter.sources,report.identity.sources,'Source changed during experiment; rerun required');assert.equal(report.identityAfter.commit,report.identity.commit);
 report.status='pass';report.totalElapsedMs=performance.now()-begin;report.memory.push({cycle:cycles,...process.memoryUsage()});persist();console.log(JSON.stringify({status:report.status,completedCycles:report.completedCycles,contractCancellations:report.contractCancellations,rejectedOperations:report.rejectedOperations,totalElapsedMs:report.totalElapsedMs,report:out+'/endurance.json'}));
}catch(error){if(activeCycle!==null)report.failedCycles++;report.failedStage=stage;report.failedCycle=activeCycle;report.status='fail';report.error=String(error.stack||error);report.totalElapsedMs=performance.now()-begin;persist();throw error;}
