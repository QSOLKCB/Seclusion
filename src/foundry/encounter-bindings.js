// SPDX-License-Identifier: Apache-2.0
import {fields} from '../armoury/equipment.js';
import {admitCampaign} from './campaign.js';
import {rows,identifier,readDocument} from './chapter-data.js';

export const ENCOUNTER_FORMAT='seclusion.encounter-bindings.v1';
export const ENCOUNTER_KINDS=Object.freeze(['sentry','patrol','interceptor']);
export const ENCOUNTER_BYTES=96*1024;
const by=(key)=>(a,b)=>a[key]<b[key]?-1:a[key]>b[key]?1:0;
export function admitEncounterBindings(raw,campaign) {
  const pack=admitCampaign(campaign);
  if(!fields(raw,['format','campaign','operations'])||raw.format!==ENCOUNTER_FORMAT||raw.campaign!==pack.id)
    throw Error('Invalid encounter manifest or campaign.');
  const seen=new Set();
  const operations=rows(raw.operations,16,'Encounter operations',1).map(r=>{
    if(!fields(r,['id','encounters']))throw Error('Invalid encounter operation fields.');
    const id=identifier(r.id),op=pack.operations.find(o=>o.id===id);
    if(!op||seen.has(id))throw Error('Unknown or duplicate encounter operation.');
    seen.add(id);
    const chapter=pack.chapters.find(c=>c.id===op.chapter),expected=new Set(chapter.nodes.filter(n=>n.op==='defeat').map(n=>n.id));
    const encounters=rows(r.encounters,64,'Encounter bindings').map(a=>{
      if(!fields(a,['node','kind'])||!ENCOUNTER_KINDS.includes(a.kind)||!expected.delete(a.node))
        throw Error('Each actor must bind one distinct authored defeat objective.');
      return Object.freeze({node:a.node,kind:a.kind});
    }).sort(by('node'));
    if(expected.size)throw Error('Choose an encounter kind for each defeat objective.');
    return Object.freeze({id,encounters:Object.freeze(encounters)});
  }).sort(by('id'));
  if(seen.size!==pack.operations.length)throw Error('Provide a binding row for every operation.');
  const result=Object.freeze({format:ENCOUNTER_FORMAT,campaign:pack.id,operations:Object.freeze(operations)});
  if(new TextEncoder().encode(JSON.stringify(result)).length>ENCOUNTER_BYTES)throw Error('Encounter manifest byte limit.');
  return result;
}
export function parseEncounterBindings(text,pack){return admitEncounterBindings(readDocument(text,ENCOUNTER_BYTES),pack);}
export function serializeEncounterBindings(raw,pack){return JSON.stringify(admitEncounterBindings(raw,pack));}
