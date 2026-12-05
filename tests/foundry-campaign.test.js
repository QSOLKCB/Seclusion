import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {admitCampaign,parseCampaign,serializeCampaign,starterCampaign,availableOperations} from '../src/foundry/campaign.js';
import {CampaignEditor,promoteCampaign,promotedCampaign} from '../src/foundry/editor.js';
import {CampaignProgress,inspectHistoricalProgress,restoreCampaignProgress} from '../src/foundry/campaign-run.js';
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
test('both custom campaign paths verify checkpoints and pay once through chapter replay',async()=>{
 const pack=starterCampaign(),op=pack.operations[0],chapter=pack.chapters[0];
 for(const faction of ['guild','circuit']){
  const p=new CampaignProgress(pack,faction),run=await p.start(op.id),store=storage();
  run.step([0,0,0,0,0,0,0,0,0,0]);await p.checkpoint(op.id,run.exportRun());await p.save(store);
  const again=await CampaignProgress.load(store,pack,faction);assert.deepEqual(again.pending,p.pending);
  const detached=p.pending;detached.replay.initialFaction='other';assert.equal(p.pending.replay.initialFaction,faction);
  finishChapter(run,faction);await p.complete(op.id,run.exportRun());const complete=p.export();
  assert.equal(p.credits,run.state.credits);assert.ok(p.ending);await assert.rejects(()=>p.complete(op.id,run.exportRun()));
  assert.equal(p.export(),complete);await p.save(store);await assert.rejects(()=>again.save(store));
  assert.equal((await restoreCampaignProgress(complete,pack,faction)).export(),complete);assert.throws(()=>importCampaign(complete));
  const forged=JSON.parse(complete);forged.finished[0].replay.result.credits++;await assert.rejects(()=>restoreCampaignProgress(JSON.stringify(forged),pack,faction));
 }
},30000);

test('two dispatches sharing a chapter cannot reuse its completed recording',async()=>{
 const draft=structuredClone(starterCampaign()),first=draft.operations[0],second={...structuredClone(first),id:'evening',requires:[first.id]};
 first.endings={guild:'',circuit:''};draft.operations.push(second);
 const p=new CampaignProgress(admitCampaign(draft),'guild'),run=await p.start(first.id);
 finishChapter(run,'guild');await p.complete(first.id,run.exportRun());
 const baseline=p.export();
 await assert.rejects(()=>p.complete(second.id,run.exportRun()),/dispatch/);
 assert.equal(p.export(),baseline);
 const next=await p.start(second.id);assert.notEqual(next.dispatch.prior,run.dispatch.prior);
 finishChapter(next,'guild');await p.complete(second.id,next.exportRun());assert.equal(p.credits,90);
});

test('older browser session cannot overwrite a newer unfinished checkpoint',async()=>{
 const p=new CampaignProgress(starterCampaign(),'guild'),op=p.available[0].id,store=storage(),run=await p.start(op);
 const idle=[0,0,0,0,0,0,0,0,0,0];
 run.step(idle);await p.checkpoint(op,run.exportRun());await p.save(store);
 const stale=await CampaignProgress.load(store,p.pack,p.faction);
 for(let i=0;i<19;i++)run.step(idle);
 await p.checkpoint(op,run.exportRun());await p.save(store);
 await assert.rejects(()=>stale.save(store),/changed/);
 assert.equal((await CampaignProgress.load(store,p.pack,p.faction)).pending.replay.result.tick,20);
});

test('valid original Foundry II progress can be scoped by replaying it',async()=>{
 const pack=starterCampaign(),faction='guild',legacy=new ChapterRun(pack.chapters[0],faction);
 finishChapter(legacy,faction);
 const original={format:'seclusion.foundry-progress.v2',pack,faction,finished:[{operation:pack.operations[0].id,replay:JSON.parse(legacy.exportRun())}],pending:null};
 const restored=await restoreCampaignProgress(JSON.stringify(original),pack,faction);
 assert.equal(restored.credits,45);
 assert.notEqual(JSON.parse(restored.export()).format,original.format);
});

test('a separate assignment cannot erase a saved optional dispatch',async()=>{
 const draft=structuredClone(starterCampaign()),main=draft.operations[0];
 const side={...structuredClone(main),id:'optional-shift',optional:true,endings:{guild:'',circuit:''}};
 draft.operations.unshift(side);
 const p=new CampaignProgress(admitCampaign(draft),'guild'),store=storage();
 const mainRun=await p.start(main.id),sideRun=await p.start(side.id),idle=[0,0,0,0,0,0,0,0,0,0];
 sideRun.step(idle);await p.checkpoint(side.id,sideRun.exportRun());await p.save(store);
 const saved=p.export();await assert.rejects(()=>p.start(main.id),/saved assignment/);
 finishChapter(mainRun,'guild');await assert.rejects(()=>p.complete(main.id,mainRun.exportRun()),/saved assignment/);
 assert.equal((await CampaignProgress.load(store,p.pack,p.faction)).export(),saved);
 const fresh=await p.start(side.id);await assert.rejects(()=>p.checkpoint(side.id,fresh.exportRun()),/diverges/);
 assert.equal(saved,p.export());assert.throws(()=>p.abandon(main.id));
 p.abandon(side.id);await p.complete(main.id,mainRun.exportRun());await p.save(store);
 assert.deepEqual((await CampaignProgress.load(store,p.pack,p.faction)).completed,[main.id]);
});


test('original v2 progress containing a clock-rejected chapter remains verifiable in a read-only archive',async()=>{
 const text=readFileSync(new URL('./fixtures/foundry-v2-clock-progress.json',import.meta.url),'utf8'),record=JSON.parse(text);
 const archive=inspectHistoricalProgress(text);
 assert.deepEqual(archive,{id:'switchyard-campaign',title:'Switchyard dispatches',faction:'guild',completed:[],credits:0,
   pending:{operation:'first-dispatch',title:'The Lantern Shift',tick:1,credits:0}});
 assert.ok(Object.isFrozen(archive)&&Object.isFrozen(archive.pending)&&Object.isFrozen(archive.completed));
 assert.throws(()=>admitCampaign(record.pack),/tick chapter budget/);
 await assert.rejects(()=>restoreCampaignProgress(text,record.pack,record.faction),/tick chapter budget/);
 const store=storage();assert.throws(()=>promoteCampaign(store,record.pack));assert.equal(store.map.size,0);
 for(const change of [r=>{r.pending.replay.result.tick++;},r=>{r.pending.replay.result.credits=45;},
   r=>{r.pending.operation='other';},r=>{r.faction='circuit';},r=>{r.finished=[r.pending];r.pending=null;},
   r=>{r.pack.operations[0].access=['missing'];},r=>{r.pack.chapters[0].title='Different tape';}]){
   const bad=structuredClone(record);change(bad);assert.throws(()=>inspectHistoricalProgress(JSON.stringify(bad)));
 }
});

test('archived v2 credits come from unique completed recordings in dependency order',()=>{
 const draft=structuredClone(starterCampaign()),first=draft.operations[0];
 const next={...structuredClone(first),id:'evening',requires:[first.id]};
 first.endings={guild:'',circuit:''};draft.operations.push(next);
 const legacy=new ChapterRun(draft.chapters[0],'guild');finishChapter(legacy,'guild');
 const row={operation:first.id,replay:JSON.parse(legacy.exportRun())};
 const archive={format:'seclusion.foundry-progress.v2',pack:draft,faction:'guild',finished:[row],pending:null};
 const inspected=inspectHistoricalProgress(JSON.stringify(archive));
 assert.equal(inspected.completed[0].tick,legacy.state.tick);assert.equal(inspected.credits,45);
 assert.throws(()=>inspectHistoricalProgress(JSON.stringify({...archive,finished:[{...row,operation:next.id}]})),/Unavailable/);
 assert.throws(()=>inspectHistoricalProgress(JSON.stringify({...archive,finished:[row,{...row,operation:next.id}]})),/reuses/);
 assert.equal(inspectHistoricalProgress(new CampaignProgress(draft,'guild').export()),null);
});
