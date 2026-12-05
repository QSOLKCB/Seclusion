// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {playStarter} from '../src/lab/chapter-fixtures.js';
import {restoreChapter} from '../src/foundry/chapter-run.js';
const [mode,path]=process.argv.slice(2);
assert.equal(Bun.version,'1.4.5');
const digest=t=>createHash('sha256').update(t).digest('hex');
if(mode==='produce'){
 for(const faction of ['guild','circuit']){
  const run=playStarter(faction,faction);
  for(const [kind,text] of [['complete',run.exportRun()],['checkpoint',run.exportCheckpoint()]]){
   assert.equal(restoreChapter(text).exportRun(),text);
   writeFileSync(join(path,faction+'-'+kind+'.json'),text,{flag:'wx'});
  }
 }
}else if(mode==='verify'){
 const text=readFileSync(path,'utf8'),run=restoreChapter(text);assert.equal(run.exportRun(),text);
 console.log(JSON.stringify({engine:'JavaScriptCore',bun:Bun.version,tick:run.state.tick,phase:run.state.phase,credits:run.state.credits,sha256:digest(text)}));
}else throw Error('Expected produce directory or verify replay');
