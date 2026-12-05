// SPDX-License-Identifier: Apache-2.0
import {fields} from '../armoury/equipment.js';
import {readDocument} from './chapter-data.js';
import {admitCampaign,availableOperations,GROUPS,serializeCampaign} from './campaign.js';
import {serializeChapter} from './chapter.js';
import {restoreChapter} from './chapter-run.js';

export const CUSTOM_PROGRESS='seclusion.foundry-progress.v2',PROGRESS_BYTES=16*1024*1024;
const saveKey=(id,faction)=>'seclusion.foundry.v2.progress.'+id+'.'+faction;
export class CampaignProgress{
  #pack;#faction;#finished=[];#pending=null;#credits=0;
  constructor(pack,faction){
    this.#pack=admitCampaign(pack);
    if(!GROUPS.includes(faction))throw Error('Choose an admitted starting faction.');
    this.#faction=faction;
  }
  get pack(){return this.#pack;}
  get faction(){return this.#faction;}
  get completed(){return this.#finished.map(r=>r.operation);}
  get credits(){return this.#credits;}
  get pending(){return this.#pending&&structuredClone(this.#pending);}
  get available(){return availableOperations(this.pack,this.faction,this.completed);}
  get ending(){
    const last=this.#finished.map(r=>this.pack.operations.find(o=>o.id===r.operation)).find(o=>o.endings[this.faction]);
    return last?.endings[this.faction]??'';
  }
  assignment(id){
    const operation=this.available.find(o=>o.id===id);
    if(!operation)throw Error('Operation unavailable or already completed.');
    return {operation,chapter:this.pack.chapters.find(c=>c.id===operation.chapter)};
  }
  #verify(id,text){
    const {chapter}=this.assignment(id),run=restoreChapter(text);
    if(serializeChapter(run.chapter)!==serializeChapter(chapter)||run.initialFaction!==this.faction||run.loadout!==null)
      throw Error('Operation replay belongs to different content, faction or equipment.');
    return run;
  }
  #record(finished,pending){
    const text=JSON.stringify({format:CUSTOM_PROGRESS,pack:this.pack,faction:this.faction,finished,pending});
    if(new TextEncoder().encode(text).length>PROGRESS_BYTES)throw RangeError('Campaign progress byte limit.');
    return text;
  }
  checkpoint(id,text){
    const run=this.#verify(id,text);
    if(run.state.phase!=='running')throw Error('Save a running operation or return to the last checkpoint.');
    const pending={operation:id,replay:JSON.parse(run.exportRun())};
    this.#record(this.#finished,pending);
    this.#pending=pending;
  }
  complete(id,text){
    const run=this.#verify(id,text);
    if(run.state.phase!=='clear'||!Number.isSafeInteger(run.state.credits)||run.state.credits<0)throw Error('Operation has no verified completion.');
    const finished=[...this.#finished,{operation:id,replay:JSON.parse(run.exportRun())}];
    this.#record(finished,null);
    this.#credits+=run.state.credits;this.#finished=finished;this.#pending=null;
    return this.#credits;
  }
  export(){return this.#record(this.#finished,this.#pending);}
  save(storage){
    const key=saveKey(this.pack.id,this.faction),prior=storage.getItem(key);
    if(prior!==null){
      const trusted=restoreCampaignProgress(prior,this.pack,this.faction);
      const old=trusted.#finished;
      if(old.length>this.#finished.length||old.some((v,i)=>JSON.stringify(v)!==JSON.stringify(this.#finished[i])))throw Error('A different local campaign history is already stored. Export before replacing it.');
    }
    const text=this.export();storage.setItem(key,text);
  }
  static load(storage,pack,faction){
    const text=storage.getItem(saveKey(pack.id,faction));if(text===null)throw Error('No saved progress for this pack and faction.');
    return restoreCampaignProgress(text,pack,faction);
  }
}
export function restoreCampaignProgress(text,pack,faction){
  const r=readDocument(text,PROGRESS_BYTES);
  if(!fields(r,['format','pack','faction','finished','pending'])||r.format!==CUSTOM_PROGRESS||
    !Array.isArray(r.finished)||r.finished.length>16)throw Error('Unsupported custom progress record.');
  if(serializeCampaign(r.pack)!==serializeCampaign(pack)||r.faction!==faction)throw Error('This progress belongs to another campaign or faction.');
  const result=new CampaignProgress(pack,faction);
  for(const row of r.finished){
    if(!fields(row,['operation','replay']))throw Error('Invalid completion segment.');
    result.complete(row.operation,JSON.stringify(row.replay));
  }
  if(r.pending!==null){
    if(!fields(r.pending,['operation','replay']))throw Error('Invalid checkpoint segment.');
    result.checkpoint(r.pending.operation,JSON.stringify(r.pending.replay));
  }
  return result;
}
