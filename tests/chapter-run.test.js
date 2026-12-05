import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {starterChapter,admitChapter} from '../src/foundry/chapter.js';
import {ChapterRun,restoreChapter,CHAPTER_TICKS} from '../src/foundry/chapter-run.js';
import {chapterWalk,finishChapter,playStarter} from '../src/lab/chapter-fixtures.js';
import {defaultBuild} from '../src/machines/domain.js';
import {standard} from '../src/armoury/equipment.js';

const idle=Array(10).fill(0),use=idle.with(4,1);
test('both typed mission branches traverse the same district, return intact and replay exactly',()=>{
 for(const faction of ['guild','circuit']){
  const run=playStarter(faction),s=run.state;
  assert.equal(s.faction,faction);assert.equal(s.decision,faction);assert.equal(s.phase,'clear');assert.equal(s.credits,faction==='guild'?45:55);
  assert.equal(s.mode,'ground');assert.equal(s.item,null);assert.equal(s.road.driver,null);assert.equal(s.air.pilot,null);
  assert.deepEqual(s.visited.slice(0,8),['briefing','recover-case','board-courier','drive-north','handoff','save-shift','board-flight','scan-mast']);
  assert.equal(restoreChapter(run.exportRun(),run.chapter).exportRun(),run.exportRun());
  const fork=restoreChapter(run.exportCheckpoint(),run.chapter);
  assert.equal(fork.state.node,'board-flight');assert.equal(fork.state.checkpoint,'save-shift');
  assert.equal(finishChapter(fork,faction).exportRun(),run.exportRun());
  assert.throws(()=>run.step(use));assert.equal(s.credits,run.state.credits);
 }
});
test('pinned inherited faction is immutable when the courier makes a new local choice',()=>{
 const l={road:defaultBuild('dray'),air:defaultBuild('tern'),equipment:standard};
 const r=finishChapter(new ChapterRun(starterChapter(),'guild',l),'circuit');
 assert.equal(r.state.road.id,'works-dray-01');assert.equal(r.state.air.id,'tern-01');
 assert.equal(r.state.inheritedFaction,'guild');assert.equal(r.state.faction,'guild');assert.equal(r.state.decision,'circuit');
 assert.equal(r.state.credits,55);assert.deepEqual(restoreChapter(r.exportRun()).loadout,l);
 assert.throws(()=>new ChapterRun(starterChapter(),'guild',{...l,road:l.air}));
});
test('mission site contact, live encounter, typed branch and equipment determine objectives',()=>{
 const raw=structuredClone(starterChapter());
 const brief=raw.nodes.find(n=>n.id==='briefing');
 raw.nodes.push({id:'secure-yard',op:'defeat',site:'service-court',label:'Clear the yard',hits:3,next:'recover-case'});brief.next='secure-yard';
 const r=new ChapterRun(admitChapter(raw));r.step(use);assert.equal(r.state.node,'briefing');
 const n=r.compiled.nodes.briefing;chapterWalk(r,r.compiled.sites[n.site].position);r.step(use);
 assert.equal(r.state.notice,n.dialogue);assert.equal(r.state.node,'secure-yard');
 for(let i=0;i<3;i++)r.step(use);assert.equal(r.state.encounterHits,0);
 finishChapter(r);assert.equal(r.state.phase,'clear');assert.ok(r.state.weapon.shots>=3);
 assert.equal(r.state.weapon.mag+r.state.weapon.reserve+r.state.weapon.shots,18);
 assert.equal(restoreChapter(r.exportRun()).state.health,r.state.health);
});
test('rejected input, mismatched content and fabricated progress never install',()=>{
 const r=new ChapterRun(starterChapter()),text=r.exportRun();
 for(const bad of [idle.with(2,128),idle.with(0,.5),idle.slice(0,9)]){assert.throws(()=>r.step(bad));assert.equal(r.exportRun(),text);}
 assert.throws(()=>r.exportCheckpoint());assert.throws(()=>{r.state.road.position[0]=0;});
 const changed=structuredClone(r.chapter);changed.title+=' revised';
 assert.throws(()=>restoreChapter(text,changed),/different chapter/);
 const forged=JSON.parse(text);forged.result.credits=500;assert.throws(()=>restoreChapter(JSON.stringify(forged)),/mismatch/);
 assert.throws(()=>restoreChapter(text.replace('"math":','"rules":"fake","math":')),/Duplicate/);
});
test('the final running tick produces a bounded terminal tape that restores exactly',()=>{
 const r=new ChapterRun(starterChapter());for(let i=0;i<CHAPTER_TICKS;i++)r.step(idle);
 assert.equal(r.state.phase,'timeout');const text=r.exportRun();assert.throws(()=>r.step(idle));
 assert.equal(restoreChapter(text).exportRun(),text);
});
