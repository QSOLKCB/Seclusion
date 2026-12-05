// SPDX-License-Identifier: Apache-2.0
import {ChapterRun} from './chapter-run.js';
import {startLinkedChapter,restoreLinkedChapter} from './linked-chapter.js';

export function startEncounterPreview(pack,operationId,bindings,faction){
  const op=pack.operations.find(o=>o.id===operationId);
  if(!op||!op.factions.includes(faction))throw Error('Choose a faction eligible for this assignment.');
  const chapter=pack.chapters.find(c=>c.id===op.chapter),base=new ChapterRun(chapter,faction);
  const encounters=chapter.nodes.filter(n=>n.op==='defeat').map(node=>{
    const kind=bindings.get(node.id);if(!kind)throw Error('Select an encounter actor for '+node.label+'.');
    return {node:node.id,kind};
  }).sort((a,b)=>a.node.localeCompare(b.node));
  return startLinkedChapter(chapter,{operationId:op.id,faction,loadout:base.builds,carry:base.carry,districts:op.access,encounters});
}
export function verifyEncounterPreview(text,expected){
  const run=restoreLinkedChapter(text);
  if(run.initialFaction!==expected.initialFaction||JSON.stringify([run.chapter,run.loadout,run.link])!==JSON.stringify([expected.chapter,expected.loadout,expected.link]))
    throw Error('This recording belongs to different playtest content, actors, equipment or faction.');
  return run;
}
