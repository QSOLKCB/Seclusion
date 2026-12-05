// SPDX-License-Identifier: Apache-2.0
// Repeatable browser inputs built solely through qualified public gameplay APIs.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fundedGarage,FREE_CITY_WORKLOAD} from '../src/lab/free-city-fixtures.js';
import {Seclusion,HOSTILE_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave,FREE_CITY_SAVE_LIMIT} from '../src/city/save.js';
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){
 const key=args[i];assert(['--out','--checkpoint-source'].includes(key)&&args[i+1]&&!Object.hasOwn(options,key),'Usage: bun scripts/hostile_ui_fixtures.mjs --out NEW_DIRECTORY [--checkpoint-source VERIFIED_SAVE_OR_REPLAY]');options[key]=args[i+1];
}
assert(options['--out'],'--out NEW_DIRECTORY is required');assert.equal(Bun.version,'1.4.5');
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(options['--out']);assert(!existsSync(out),'Output directory must be new; previous evidence is preserved.');
const hash=data=>new Bun.CryptoHasher('sha256').update(data).digest('hex');
const git=(...args)=>{const r=Bun.spawnSync(['git',...args],{cwd:root});assert.equal(r.exitCode,0,r.stderr.toString());return r.stdout.toString().trim();};
const paths=[...new Bun.Glob('src/**/*.js').scanSync(root),...new Bun.Glob('vendor/**/*.js').scanSync(root),'vendor/LOCK.json','scripts/hostile_ui_fixtures.mjs'].sort();
const producer={commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),status:git('status','--porcelain'),sourceFiles:paths.map(path=>({path,sha256:hash(readFileSync(join(root,path)))})),inheritedPublicRoute:{identity:FREE_CITY_WORKLOAD,path:'src/lab/free-city-fixtures.js',entry:'fundedGarage()'}};
const report={format:'seclusion.hostile-ui-fixtures.v1',status:'running',producer,environment:{bun:Bun.version,engine:'JavaScriptCore',platform:process.platform,arch:process.arch,executable:process.execPath},started:new Date().toISOString(),operations:[],fixtures:[],limitations:['These are verified public simulation histories for browser import, not browser execution or owner gameplay acceptance.','No state, pose, credits, ammunition or result records are injected.']};
mkdirSync(out,{recursive:true});const manifest=()=>writeFileSync(join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');manifest();
const inventory=r=>{const segments=[];for(let p=r;p;p=p.anchor){const operations={};let ticks=0;for(const c of p.commands){if(Array.isArray(c))ticks++;else{const key=(c.format??'equipment')+':'+c.op;operations[key]=(operations[key]??0)+1;}}segments.unshift({rules:p.rules,seed:p.seed,segment:p.segment??null,startTick:p.startTick??0,resultTick:p.result.tick,phase:p.result.phase,tickCommands:ticks,operations,commandsSha256:hash(JSON.stringify(p.commands))});}return segments;};
function emit(name,run){
 const text=encodeSave(run),restored=decodeSave(text);assert.equal(restored.exportRun(),run.exportRun(),'Fixture must reconstruct exactly.');writeFileSync(join(out,name),text);
 report.fixtures.push({name,bytes:new TextEncoder().encode(text).length,sha256:hash(text),rules:run.edition,tick:run.state.tick,phase:run.state.phase,mag:run.state.weapon.mag,reserve:run.state.weapon.reserve,reloadLeft:run.state.gear.reloadLeft,credits:run.state.credits,position:run.state.position,history:inventory(JSON.parse(run.exportRun()))});manifest();
}
const begin=performance.now();
try{
 const run=fundedGarage(),config={format:'seclusion.loadout.v1',frame:'heavy',mods:['open','stock','standard','balanced']},zero=()=>Array(10).fill(0),command=patch=>Object.assign(zero(),patch);
 report.operations.push({op:'fundedGarage',route:FREE_CITY_WORKLOAD,faction:'guild'});
 assert.equal(run.equipment('purchase',config).ok,true);assert.equal(run.equipment('equip',config).ok,true);report.operations.push({op:'equipment',actions:['purchase','equip'],loadout:config});
 run.step(command({7:1}));for(let i=0;i<35;i++)run.step(zero());assert.equal(run.state.weapon.mag,6);assert.equal(run.state.gear.reloadLeft,0);report.operations.push({op:'tickInputs',purpose:'complete historical heavy reload',runs:[{command:command({7:1}),count:1},{command:zero(),count:35}]});
 emit('heavy.json',run);
 const original=run.exportRun(),continued=Seclusion.continueHostile(run);assert.equal(run.exportRun(),original);assert.equal(continued.state.weapon.mag,4);assert.equal(continued.state.weapon.mag+continued.state.weapon.reserve,run.state.weapon.mag+run.state.weapon.reserve);
 report.operations.push({op:'continueHostile',purpose:'explicit capacity-safe continuation of the loaded historical fixture'});emit('continued-heavy.json',continued);
 run.step(command({6:1}));run.step(command({7:1}));assert.ok(run.state.gear.reloadLeft>0);report.operations.push({op:'tickInputs',purpose:'historical reload in progress',runs:[{command:command({6:1}),count:1},{command:command({7:1}),count:1}]});emit('heavy-reloading.json',run);
 if(options['--checkpoint-source']){
  const path=resolve(options['--checkpoint-source']);assert(statSync(path).size<=FREE_CITY_SAVE_LIMIT,'Checkpoint source exceeds the save byte limit.');const text=readFileSync(path,'utf8'),data=JSON.parse(text);let record=data.replay??data,depth=0;
  while(record&&record.result?.phase!=='checkpoint'){assert(++depth<=8,'Checkpoint ancestry limit');record=record.anchor;}
  assert(record&&record.rules===HOSTILE_RULES,'Source contains no current-edition checkpoint.');
  const checkpoint=restoreRun(JSON.stringify(record));assert.equal(checkpoint.state.phase,'checkpoint');assert.equal(checkpoint.segment.ticks,checkpoint.segment.limit);
  report.operations.push({op:'restoreVerifiedCheckpoint',input:path,sha256:hash(text),selectedRules:record.rules,selectedTick:checkpoint.state.tick,sourceAnchorDepth:depth});emit('public-checkpoint.json',checkpoint);
 }
 report.status='passed';
}catch(error){report.status='failed';report.error={message:error.message,stack:error.stack};throw error;}
finally{report.seconds=(performance.now()-begin)/1000;report.completed=new Date().toISOString();manifest();}
console.log(JSON.stringify({status:report.status,producer:producer.commit,fixtures:report.fixtures.map(f=>({name:f.name,sha256:f.sha256})),seconds:report.seconds}));
