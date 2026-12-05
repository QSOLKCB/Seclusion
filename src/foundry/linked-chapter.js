// SPDX-License-Identifier: Apache-2.0
import {ChapterRun,CHAPTER_TICKS} from './chapter-run.js';
import {LINKED_RULES,SOLID_LINKED_RULES,LINKED_SEGMENTS} from './linked-data.js';
import {fields} from '../armoury/equipment.js';
import {readDocument,rows} from './chapter-data.js';
import {MATH_ID} from '../free-city/math.js';

export function startLinkedChapter(chapter,config,rules=LINKED_RULES){
 if(!fields(config,['faction','loadout','carry','operationId','encounters','districts']))throw Error('Invalid linked chapter departure');
 const {faction,loadout,...link}=config;
 return new ChapterRun(chapter,faction,loadout,null,null,link,rules);
}
export const continueLinkedChapter=previous=>ChapterRun.continueLinked(previous);
export function restoreLinkedChapter(text){
 const r=readDocument(text,8*1024*1024);
 if(!fields(r,['rules','math','chapter','initialFaction','loadout','link','segments','result'])||
  !fields(r.link,['operationId','districts','carry','encounters'])||![LINKED_RULES,SOLID_LINKED_RULES].includes(r.rules)||r.math!==MATH_ID)
  throw Error('Invalid linked chapter proof');
 const segments=rows(r.segments,LINKED_SEGMENTS,'Operation segments',1);
 let run=startLinkedChapter(r.chapter,{...r.link,faction:r.initialFaction,loadout:r.loadout},r.rules);
 for(const [i,sequence] of segments.entries()){
  if(i)run=continueLinkedChapter(run);
  for(const c of rows(sequence,CHAPTER_TICKS,'Segment commands'))run.step(c);
 }
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Linked chapter proof mismatch');
 return run;
}
