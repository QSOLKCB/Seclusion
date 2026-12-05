import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {admitCampaign,parseCampaign,serializeCampaign,starterCampaign,availableOperations} from '../src/foundry/campaign.js';
import {CampaignEditor,promoteCampaign,promotedCampaign} from '../src/foundry/editor.js';
import {CampaignProgress,restoreCampaignProgress} from '../src/foundry/campaign-run.js';
import {ChapterRun} from '../src/foundry/chapter-run.js';
import {finishChapter} from '../src/lab/chapter-fixtures.js';
import {importCampaign} from '../src/city/save.js';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map};};

test('campaign tracks ordered dependencies, available factions and reachable endings',()=>{
 const draft=structuredClone(starterCampaign()),intro=draft.operations[0],end=structuredClone(intro);end.id='return';end.requires=[intro.id];intro.endings={guild:'',circuit:''};
 draft.operations.push(end);
 assert.deepEqual(availableOperations(admitCampaign(draft),'guild',[]).map(o=>o.id),[intro.id]);
 assert.deepEqual(availableOperations(admitCampaign(draft),'circuit',[intro.id]).map(o=>o.id),['return']);
 for(const modify of [d=>{d.operations.reverse();},d=>{d.operations[0].optional=true;},d=>{d.operations[0].factions=['guild'];},
   d=>{d.operations[0].access=['stranded'];},d=>{d.operations[1].requires=[];},d=>{d.operations[1].endings.guild='';}]){
  const bad=structuredClone(draft);modify(bad);assert.throws(()=>admitCampaign(bad));
 }
 const text=serializeCampaign(draft);assert.equal(serializeCampaign(parseCampaign(text)),text);
 assert.throws(()=>parseCampaign(text.replace('"format":','"format":null,"format":')));
});
test('editor rejects imports atomically and promotes canonical bytes into a separate namespace',()=>{
 const editor=new CampaignEditor(),store=storage(),pack=editor.accepted,raw=editor.export();
 editor.select({collection:'sites',id:'crew-bunk'});editor.edit(d=>{d.title='Revised dispatch';});
 editor.editChapter(c=>{c.start='bogus';});assert.throws(()=>editor.validate());assert.equal(editor.accepted,pack);
 assert.throws(()=>editor.import('{"format":"no"}'));assert.equal(editor.chapter.start,'bogus');
 editor.undo();assert.equal(editor.draft.title,'Revised dispatch');assert.equal(editor.selection.id,'crew-bunk');editor.redo();assert.throws(()=>editor.validate());
 editor.revert();assert.equal(editor.export(),raw);promoteCampaign(store,pack);const before=[...store.map];
 editor.edit(d=>{d.title='Conflicting edition';});assert.throws(()=>promoteCampaign(store,editor.validate()),/different bytes/);
 assert.deepEqual([...store.map],before);assert.equal(serializeCampaign(promotedCampaign(store,pack.id)),raw);
});
test('both custom campaign paths verify checkpoints and pay once through chapter replay',()=>{
 const pack=starterCampaign(),op=pack.operations[0],chapter=pack.chapters[0];
 for(const faction of ['guild','circuit']){
  const p=new CampaignProgress(pack,faction),run=new ChapterRun(chapter,faction),store=storage();
  run.step([0,0,0,0,0,0,0,0,0,0]);p.checkpoint(op.id,run.exportRun());p.save(store);
  const again=CampaignProgress.load(store,pack,faction);assert.deepEqual(again.pending,p.pending);
  const detached=p.pending;detached.replay.initialFaction='other';assert.equal(p.pending.replay.initialFaction,faction);
  finishChapter(run,faction);p.complete(op.id,run.exportRun());const complete=p.export();
  assert.equal(p.credits,run.state.credits);assert.ok(p.ending);assert.throws(()=>p.complete(op.id,run.exportRun()));
  assert.equal(p.export(),complete);p.save(store);assert.throws(()=>again.save(store));
  assert.equal(restoreCampaignProgress(complete,pack,faction).export(),complete);assert.throws(()=>importCampaign(complete));
  const forged=JSON.parse(complete);forged.finished[0].replay.result.credits++;assert.throws(()=>restoreCampaignProgress(JSON.stringify(forged),pack,faction));
 }
},30000);
