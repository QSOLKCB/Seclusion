// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {CampaignEditor,HISTORY_LIMIT,HISTORY_BYTES} from '../src/foundry/editor.js';
import {parseCampaign,serializeCampaign,starterCampaign} from '../src/foundry/campaign.js';

const folder=process.argv[2]??'.evidence/sec-207/editor-endurance';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const manifest=join(folder,'receipt.json'),digest=s=>createHash('sha256').update(s).digest('hex');
const initial=starterCampaign(),editor=new CampaignEditor(initial);
const report={workload:'seclusion.editor-lifecycle.v1',commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
  worktree:git('status','--porcelain'),bun:Bun.version,cycles:1000,completed:0,rejections:0,status:'running',
  maxHistoryBytes:0,maxHistoryEntries:0,samplesMs:[],heapSamples:[]};
await mkdir(folder,{recursive:true});
await writeFile(manifest,JSON.stringify(report),{flag:'wx'});
try{
  for(let i=0;i<report.cycles;i++){
    const start=performance.now(),building=initial.chapters[0].city.buildings[0].id;
    editor.select({collection:'city.buildings',id:building});
    editor.editChapter(c=>{const b=c.city.buildings.find(b=>b.id===building);b.height=3+i%30;c.title='Shift '+(i+1);});
    const accepted=editor.validate(),canonical=editor.export();
    editor.editChapter(c=>{c.start='missing-objective';});
    assert.throws(()=>editor.validate());assert.equal(editor.accepted,accepted);report.rejections++;
    assert.ok(editor.undo());assert.equal(editor.selection.id,building);assert.equal(editor.export(),canonical);
    assert.ok(editor.redo());assert.throws(()=>editor.validate());
    assert.ok(editor.undo());const imported=editor.import(canonical);assert.equal(serializeCampaign(imported),canonical);
    assert.equal(parseCampaign(canonical).chapters[0].title,'Shift '+(i+1));
    const history=editor.history;
    assert.ok(history.undo+history.redo<=HISTORY_LIMIT&&history.bytes<=HISTORY_BYTES);
    report.maxHistoryBytes=Math.max(report.maxHistoryBytes,history.bytes);
    report.maxHistoryEntries=Math.max(report.maxHistoryEntries,history.undo+history.redo);
    report.completed++;report.samplesMs.push(performance.now()-start);
    if(report.completed%100===0){report.heapSamples.push(process.memoryUsage().heapUsed);await writeFile(manifest,JSON.stringify(report));console.log('Editor lifecycles '+report.completed+'/1000');}
  }
  report.status='pass';report.finalPackSha256=digest(editor.export());
}catch(error){report.status='failed';report.error=String(error);throw error;}
finally{await writeFile(manifest,JSON.stringify(report,null,2)+'\n');}
