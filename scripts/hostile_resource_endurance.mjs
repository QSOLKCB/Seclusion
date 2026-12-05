// SPDX-License-Identifier: Apache-2.0
// Public commands and validated saves only; no state injection or test hooks.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Seclusion,HOSTILE_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave,importCampaign} from '../src/city/save.js';
const args=process.argv.slice(2),value=key=>args[args.indexOf(key)+1];
if(!args.includes('--out'))throw Error('Usage: bun scripts/hostile_resource_endurance.mjs --out NEW_DIRECTORY [--cycles 1000]');
const count=args.includes('--cycles')?Number(value('--cycles')):1000,out=resolve(value('--out'));
assert(Number.isSafeInteger(count)&&count>=1&&count<=1000);assert.equal(Bun.version,'1.4.5');assert(!existsSync(out));mkdirSync(out,{recursive:true});
const hash=data=>new Bun.CryptoHasher('sha256').update(data).digest('hex'),git=(...args)=>{const r=Bun.spawnSync(['git',...args]);assert.equal(r.exitCode,0);return r.stdout.toString().trim();};
const paths=[...new Bun.Glob('src/**/*.js').scanSync('.')].sort().concat([...new Bun.Glob('vendor/**/*.js').scanSync('.')].sort(),'scripts/hostile_resource_endurance.mjs','vendor/LOCK.json');
const producer={commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),status:git('status','--porcelain'),files:paths.map(path=>({path,sha256:hash(readFileSync(path))}))};
const report={format:'seclusion.hostile-public-resources.v1',status:'running',qualified:false,requested:count,required:1000,producer,environment:{bun:Bun.version,engine:'JavaScriptCore',platform:process.platform,arch:process.arch,executable:process.execPath},started:new Date().toISOString(),cycles:[],limitations:['This is a public simulation/save lifecycle workload, not a browser or human playthrough.','Combat opponent fixtures and complete mixed-domain missions have separate receipts.']};
const begin=performance.now(),zero=()=>Array(10).fill(0),command=patch=>Object.assign(zero(),patch),ledger=s=>({weapon:s.weapon,issued:s.playability.initialRounds+s.playability.ammoGranted+s.economy.ammoBought,collected:s.playability.collected,mounted:s.playability.mounted,kills:s.hostile.kills,loot:s.hostile.collected,reward:s.hostile.mission.rewardEarned});
function write(){writeFileSync(join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');}
write();
try{
 for(let i=0;i<count;i++){
  const seed=i,start=performance.now();let run=new Seclusion(seed,HOSTILE_RULES);
  // Garage supplies are a safe, physical recovery/preparation path in each seed.
  for(let n=0;n<80;n++){
   const [x,z]=run.state.position,dx=2.8-x,dz=21.7-z;if(Math.hypot(dx,dz)<.12)break;
   run.step(command({0:Math.abs(dx)>.07?Math.sign(dx):0,1:Math.abs(dz)>.07?-Math.sign(dz):0}));
  }
  assert(Math.hypot(run.state.position[0]-2.8,run.state.position[1]-21.7)<.12);
  run.step(command({4:1}));assert(run.state.playability.collected.includes('garage-ammo'));assert.equal(run.state.playability.ammoGranted,18);
  for(let n=0;run.state.weapon.shots<2&&n<40;n++)run.step(command({6:1}));assert.equal(run.state.weapon.shots,2);
  run.step(command({7:1}));assert(run.state.gear.reloadLeft>0);
  for(let n=0;run.state.gear.reloadLeft&&n<80;n++)run.step(zero());assert.equal(run.state.weapon.mag,12);assert.equal(run.state.weapon.reserve,64);
  const saved=encodeSave(run),restored=decodeSave(saved);assert.equal(restored.exportRun(),run.exportRun());assert.deepEqual(restored.state,run.state);
  run=restored;const before=ledger(run.state);run.step(command({4:1}));assert.deepEqual(ledger(run.state),before,'No duplicate pickup after load');
  run=Seclusion.continueHostile(run);assert.deepEqual(ledger(run.state),before,'Explicit continuation preserves resource custody');
  run.step(command({4:1}));assert.deepEqual(ledger(run.state),before,'No duplicate pickup after continuation');
  const replay=run.exportRun(),again=importCampaign(replay);assert.equal(again.exportRun(),replay);assert.deepEqual(again.state,run.state);
  assert.equal(run.state.weapon.mag+run.state.weapon.reserve+run.state.weapon.shots,78);assert.equal(run.state.credits,0);
  report.cycles.push({seed,ticks:run.state.tick,seconds:(performance.now()-start)/1000,replayBytes:new TextEncoder().encode(replay).length,replaySha256:hash(replay),stateSha256:hash(JSON.stringify(run.state)),collected:run.state.playability.collected,issued:78,shots:2,mag:12,reserve:64});
  if(i===0||i===count-1)writeFileSync(join(out,'cycle-'+i+'.json'),encodeSave(run));
  if((i+1)%100===0){write();console.log(JSON.stringify({completed:i+1,seconds:(performance.now()-begin)/1000}));}
 }
 report.status='passed';report.qualified=count===1000;
}catch(error){report.status='failed';report.error={message:error.message,stack:error.stack};throw error;}
finally{report.seconds=(performance.now()-begin)/1000;report.completed=new Date().toISOString();report.resultsSha256=hash(JSON.stringify(report.cycles));write();}
console.log(JSON.stringify({status:report.status,qualified:report.qualified,cycles:report.cycles.length,seconds:report.seconds,resultsSha256:report.resultsSha256}));
