// SPDX-License-Identifier: Apache-2.0
import {fields} from '../armoury/equipment.js';
import {readDocument} from './chapter-data.js';
import {admitCampaign,availableOperations,GROUPS,readRecordedCampaign,serializeCampaign} from './campaign.js';
import {ChapterRun,restoreChapter} from './chapter-run.js';

export const CUSTOM_PROGRESS='seclusion.foundry-progress.v3',PROGRESS_BYTES=16*1024*1024;
const ORIGINAL_PROGRESS='seclusion.foundry-progress.v2';
const saveKey=(id,faction)=>'seclusion.foundry.v2.progress.'+id+'.'+faction;
async function sha(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export class CampaignProgress{
  #pack;#faction;#finished=[];#pending=null;#credits=0;#prior;#stored=null;#generation=0;
  constructor(pack,faction){
    this.#pack=admitCampaign(pack);
    if(!GROUPS.includes(faction))throw Error('Choose an admitted starting faction.');
    this.#faction=faction;this.#prior=sha(JSON.stringify([CUSTOM_PROGRESS,faction,serializeCampaign(this.#pack)]));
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
  async #dispatch(id){
    const {operation}=this.assignment(id);
    return {campaign:this.pack.id,operation:id,prior:await this.#prior,districts:operation.access};
  }
  #checkPending(id){
    if(this.#pending&&this.#pending.operation!==id)throw Error('Resume or abandon the saved assignment first.');
  }
  abandon(id){
    if(!this.#pending||this.#pending.operation!==id)throw Error('No matching saved assignment.');
    this.#pending=null;this.#generation++;
  }
  async start(id){
    this.#checkPending(id);
    const {chapter}=this.assignment(id);
    return new ChapterRun(chapter,this.faction,null,await this.#dispatch(id));
  }
  async #verify(id,text){
    this.#checkPending(id);
    const {chapter}=this.assignment(id),run=restoreChapter(text,chapter);
    if(this.#pending){
      const saved=this.#pending.replay.commands,current=JSON.parse(text).commands;
      if(current.length<saved.length||saved.some((c,i)=>JSON.stringify(c)!==JSON.stringify(current[i])))
        throw Error('Recording diverges from the saved assignment. Resume or abandon it first.');
    }
    if(run.initialFaction!==this.faction||run.loadout!==null||JSON.stringify(run.dispatch)!==JSON.stringify(await this.#dispatch(id)))
      throw Error('Operation replay belongs to different dispatch, progress, faction or equipment.');
    return run;
  }
  #record(finished,pending){
    const text=JSON.stringify({format:CUSTOM_PROGRESS,pack:this.pack,faction:this.faction,finished,pending});
    if(new TextEncoder().encode(text).length>PROGRESS_BYTES)throw RangeError('Campaign progress byte limit.');
    return text;
  }
  async checkpoint(id,text){
    const generation=this.#generation,run=await this.#verify(id,text);
    if(run.state.phase!=='running')throw Error('Save a running operation or return to the last checkpoint.');
    const pending={operation:id,replay:JSON.parse(run.exportRun())};
    this.#record(this.#finished,pending);
    if(this.#generation!==generation)throw Error('Campaign changed during checkpoint verification.');
    this.#pending=pending;this.#generation++;
  }
  async complete(id,text){
    const generation=this.#generation,run=await this.#verify(id,text);
    if(run.state.phase!=='clear'||!Number.isSafeInteger(run.state.credits)||run.state.credits<0)throw Error('Operation has no verified completion.');
    const finished=[...this.#finished,{operation:id,replay:JSON.parse(run.exportRun())}];
    this.#record(finished,null);
    const prior=await sha(JSON.stringify(finished.at(-1)));
    if(this.#generation!==generation)throw Error('Campaign changed during completion verification.');
    this.#generation++;this.#prior=prior;
    this.#credits+=run.state.credits;this.#finished=finished;this.#pending=null;
    return this.#credits;
  }
  export(){return this.#record(this.#finished,this.#pending);}
  async save(storage){
    const key=saveKey(this.pack.id,this.faction);
    const write=()=>{
      const text=this.export(),previous=storage.getItem(key);
      if(previous!==text&&previous!==this.#stored)throw Error('The local campaign changed. Export your progress or resume the saved history.');
      if(previous!==text)storage.setItem(key,text);
      this.#stored=text;
    };
    if(globalThis.navigator?.locks)await navigator.locks.request(key,write);else write();
  }
  static async load(storage,pack,faction){
    const text=storage.getItem(saveKey(pack.id,faction));if(text===null)throw Error('No saved progress for this pack and faction.');
    const run=await restoreCampaignProgress(text,pack,faction);run.#stored=text;return run;
  }

}
function readProgress(text){
  const r=readDocument(text,PROGRESS_BYTES);
  if(!fields(r,['format','pack','faction','finished','pending'])||![CUSTOM_PROGRESS,ORIGINAL_PROGRESS].includes(r.format)||
    !Array.isArray(r.finished)||r.finished.length>16)throw Error('Unsupported custom progress record.');
  return r;
}
export async function restoreCampaignProgress(text,pack,faction){
  const r=readProgress(text);
  if(serializeCampaign(r.pack)!==serializeCampaign(pack)||r.faction!==faction)throw Error('This progress belongs to another campaign or faction.');
  const result=new CampaignProgress(pack,faction);
  const archived=new Set();
  async function admittedText(row){
    const text=JSON.stringify(row.replay);
    if(r.format===CUSTOM_PROGRESS)return text;
    if(archived.has(text))throw Error('Old history reuses a completed recording. Original bytes retained.');
    archived.add(text);
    const {chapter}=result.assignment(row.operation),historical=restoreChapter(text,chapter),scoped=await result.start(row.operation);
    if(historical.dispatch||historical.initialFaction!==faction||historical.loadout!==null)throw Error('Invalid old assignment.');
    for(const c of row.replay.commands)scoped.step(c);
    if(JSON.stringify(historical.state)!==JSON.stringify(scoped.state))throw Error('Historical assignment used an inaccessible district.');
    return scoped.exportRun();
  }
  for(const row of r.finished){
    if(!fields(row,['operation','replay']))throw Error('Invalid completion segment.');
    await result.complete(row.operation,await admittedText(row));
  }
  if(r.pending!==null){
    if(!fields(r.pending,['operation','replay']))throw Error('Invalid checkpoint segment.');
    await result.checkpoint(r.pending.operation,await admittedText(r.pending));
  }
  return result;
}

// Historical inspection exposes only verified summaries. Its pack and reconstructed
// runs never become an editor draft, a live dispatch or a source of local credits.
export function inspectHistoricalProgress(text){
  const record=readProgress(text);
  if(record.format!==ORIGINAL_PROGRESS)return null;
  const pack=readRecordedCampaign(record.pack),faction=record.faction;
  if(!GROUPS.includes(faction))throw Error('Unknown historical campaign faction.');
  const finished=new Set(),recordings=new Set();
  function verify(row,phase){
    if(!fields(row,['operation','replay']))throw Error('Invalid historical assignment record.');
    const operation=pack.operations.find(o=>o.id===row.operation);
    if(!operation||finished.has(operation.id)||!operation.factions.includes(faction)||
      !operation.requires.every(id=>finished.has(id)))throw Error('Unavailable historical assignment.');
    const chapter=pack.chapters.find(c=>c.id===operation.chapter);
    const run=restoreChapter(JSON.stringify(row.replay),chapter);
    if(run.dispatch||run.initialFaction!==faction||run.loadout!==null||run.state.phase!==phase)
      throw Error('Historical recording does not match its assignment.');
    const canonical=run.exportRun();
    if(recordings.has(canonical))throw Error('Historical progress reuses a recording.');
    recordings.add(canonical);
    return Object.freeze({operation:operation.id,title:operation.title,tick:run.state.tick,credits:run.state.credits});
  }
  const completed=record.finished.map(row=>{
    const summary=verify(row,'clear');
    finished.add(summary.operation);
    return summary;
  });
  const pending=record.pending===null?null:verify(record.pending,'running');
  return Object.freeze({id:pack.id,title:pack.title,faction,completed:Object.freeze(completed),pending,
    credits:completed.reduce((total,row)=>total+row.credits,0)});
}
