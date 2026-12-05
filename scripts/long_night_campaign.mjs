// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {nightDeparture,wreckedDeparture} from '../src/lab/night-departure.js';
import {finishNightOperation} from '../src/lab/long-night-route.js';
import {openLongNight,restoreLongNight} from '../src/long-night/campaign.js';

assert.equal(Bun.version,'1.4.5');
const [mode='produce',path='.evidence/sec-208/campaign']=process.argv.slice(2);
const hash=text=>createHash('sha256').update(text).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const write=(name,text)=>writeFile(join(path,name),text,{flag:'wx'});

async function produce() {
  await mkdir(path,{recursive:true});
  const report={workload:'sec-208-integrated-campaign.v1',status:'running',commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
    worktree:git('status','--porcelain'),engine:'JavaScriptCore',bun:Bun.version,factions:[],actors:[]};
  const manifest=join(path,'manifest.json');
  await write('manifest.json',JSON.stringify(report));
  try{
    for(const faction of ['guild','circuit']){
      const original=nightDeparture(faction);
      const sourceName=faction+'-source.json';await write(sourceName,original.text);
      if(faction==='guild')await write('crashed-source.json',wreckedDeparture(original.text));
      const session=await openLongNight(original.text);
      assert.equal(session.state.credits,original.credits);
      assert.equal(session.state.sourceVersion,7);assert.deepEqual(session.state.gear.equipped,original.equipment);
      assert.deepEqual(session.state.machines.assets.tern.equipped,original.air);assert.ok(session.state.machines.assets.shuttle);
      const results={faction,creditsAtDeparture:original.credits,freeCity:original.jobs,source:{name:sourceName,sha256:hash(original.text)},operations:[]};
      report.factions.push(results);
      const seen=new Set();
      while(session.available.length){
        const next=session.available.find(o=>o.optional)??session.available[0];
        for(const kind of ['medical','ammo','road-repair','air-repair']){
          const s=session.state;
          const applicable=kind==='medical'?s.health<70:kind==='ammo'?s.weapon.mag+s.weapon.reserve<10:kind==='road-repair'?s.roadHull<50:s.airHull<50;
          if(applicable&&session.quote(kind).ok)await session.service(kind);
        }
        if(session.quote('provision',next.id).ok)await session.service('provision',next.id);
        const run=await session.start(next.id),startTick=run.state.tick,credits=session.state.credits;
        const departure=await session.export(),modes=new Set(),objectives=[],frames=new Map(),started=performance.now();
        finishNightOperation(run,faction,(n,live,stage)=>{
          modes.add(live.state.mode);
          if(stage==='engaged'&&live.state.actor&&!seen.has(live.state.actor.kind)){
            const kind=live.state.actor.kind;
            frames.set(kind,live.exportRun());seen.add(kind);
          }
          if(stage==='objective')objectives.push(n.id);
        });
        const elapsedMs=performance.now()-started;
        assert.equal(run.state.phase,'clear',next.id);
        const reward=run.earned,ticks=run.state.tick-startTick;
        await session.advance();
        assert.equal(session.state.credits,credits+reward);assert.equal(session.state.credits,session.state.earned-session.state.spent);
        assert.ok(!session.available.some(o=>o.id===next.id));
        for(const [kind,tape] of frames){
          const name=faction+'-'+kind+'-engaged.json';await write(name,tape);
          const actor={faction,kind,name,operation:next.id,sha256:hash(tape)};
          if(faction==='guild'){
            const rehearsal=await restoreLongNight(departure),proof=JSON.parse(tape);
            assert.equal(proof.segments.length,1);
            for(const cmd of proof.segments[0])rehearsal.active.step(cmd);
            assert.deepEqual(rehearsal.active.state,proof.result);
            actor.progress=faction+'-'+kind+'-live-campaign.json';
            const live=await rehearsal.export();await write(actor.progress,live);actor.progressSha256=hash(live);
          }
          report.actors.push(actor);
        }
        const text=await session.export();
        if(next.id==='lamp-nine'||session.state.ending){
          const name=faction+'-'+next.id+'-progress.json';await write(name,text);
          assert.equal(await (await restoreLongNight(text)).export(),text);
          (results.peers??=[]).push({name,sha256:hash(text)});
        }
        results.operations.push({id:next.id,optional:next.optional,title:next.title,objectives,modes:[...modes],ticks,
          simulatedSeconds:ticks/60,automatedExecutionMs:elapsedMs,reward,creditsAfter:session.state.credits});
        console.log(faction,next.id,ticks+' ticks',reward+' CR');
        await writeFile(manifest,JSON.stringify(report,null,2)+'\n');
      }
      assert.equal(seen.size,3);assert.equal(results.operations.filter(o=>o.optional).length,2);
      assert.equal(results.operations.filter(o=>!o.optional).length,6);
      assert.ok(session.state.ending);results.ending=session.state.ending;
      assert.equal(session.state.completed.length,8);
    }
    assert.notEqual(report.factions[0].ending,report.factions[1].ending);
    report.status='pass';
  }catch(error){report.status='failed';report.error=String(error);throw error;}
  finally{await writeFile(manifest,JSON.stringify(report,null,2)+'\n');}
}
if(mode==='verify'){
  const text=await readFile(path,'utf8'),session=await restoreLongNight(text);
  assert.equal(await session.export(),text);console.log(JSON.stringify({engine:'JavaScriptCore',bun:Bun.version,sha256:hash(text),
    faction:session.state.faction,completed:session.state.completed,credits:session.state.credits,ending:session.state.ending}));
}else if(mode==='produce')await produce();else throw Error('Expected produce or verify.');
