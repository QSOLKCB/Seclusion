// SPDX-License-Identifier: Apache-2.0
import {CAMPAIGN_BYTES,admitCampaign,identifier,parseCampaign,serializeCampaign,starterCampaign} from './campaign.js';

export const HISTORY_LIMIT=48,HISTORY_BYTES=4*1024*1024;
const PREFIX='seclusion.foundry.v2.';
const size=text=>new TextEncoder().encode(text).length;
function immutable(value){
  if(value&&typeof value==='object'){
    Object.values(value).forEach(immutable);
    Object.freeze(value);
  }
  return value;
}
function snapshot(pack,chapter,selection){
  const text=JSON.stringify(pack),bytes=size(text);
  if(bytes>CAMPAIGN_BYTES)throw Error('Draft exceeds the campaign byte budget.');
  if(!pack.chapters.length||pack.chapters.length>12||pack.operations.length>16||pack.characters.length>32)throw Error('Draft registry limit reached.');
  return {pack:immutable(pack),chapter,selection:selection&&Object.freeze({...selection}),bytes};
}
export class CampaignEditor{
  #current;#accepted;#validatedDraft;#undo=[];#redo=[];#revision=0;
  constructor(pack=starterCampaign()){
    this.#accepted=admitCampaign(pack);
    this.#validatedDraft=this.#accepted;
    this.#current=snapshot(this.#accepted,this.#accepted.chapters[0].id,null);
  }
  get draft(){return this.#current.pack;}
  get accepted(){return this.#accepted;}
  get chapter(){return this.draft.chapters.find(c=>c.id===this.#current.chapter);}
  get selection(){return this.#current.selection;}
  get revision(){return this.#revision;}
  get canUndo(){return this.#undo.length>0;}
  get canRedo(){return this.#redo.length>0;}
  get history(){return {undo:this.#undo.length,redo:this.#redo.length,bytes:[...this.#undo,...this.#redo].reduce((n,s)=>n+s.bytes,0)};}
  select(selection){this.#current={...this.#current,selection:selection&&Object.freeze({...selection})};}
  selectChapter(id){
    if(!this.draft.chapters.some(c=>c.id===id))throw Error('Unknown open chapter.');
    this.#current={...this.#current,chapter:id,selection:null};
  }
  #push(next){
    this.#undo.push(this.#current);this.#redo=[];
    let bytes=this.history.bytes;
    while(this.#undo.length>HISTORY_LIMIT||bytes>HISTORY_BYTES)bytes-=this.#undo.shift().bytes;
    this.#current=next;this.#revision++;
  }
  edit(change){
    const candidate=structuredClone(this.draft);
    change(candidate);
    const chapter=candidate.chapters.some(c=>c.id===this.#current.chapter)?this.#current.chapter:candidate.chapters[0]?.id;
    this.#push(snapshot(candidate,chapter,chapter===this.#current.chapter?this.selection:null));
  }
  editChapter(change){
    const id=this.#current.chapter;
    this.edit(draft=>change(draft.chapters.find(c=>c.id===id)));
  }
  undo(){
    if(!this.canUndo)return false;
    this.#redo.push(this.#current);this.#current=this.#undo.pop();this.#revision++;this.#trim();return true;
  }
  redo(){
    if(!this.canRedo)return false;
    this.#undo.push(this.#current);this.#current=this.#redo.pop();this.#revision++;this.#trim();return true;
  }
  #trim(){
    while(this.history.bytes>HISTORY_BYTES){
      if(this.#undo.length)this.#undo.shift();else this.#redo.shift();
    }
  }
  validate(){
    if(this.draft===this.#validatedDraft)return this.#accepted;
    const candidate=admitCampaign(this.draft);
    this.#validatedDraft=this.draft;this.#accepted=candidate;return candidate;
  }
  import(text){
    const candidate=parseCampaign(text);
    this.#push(snapshot(candidate,candidate.chapters[0].id,null));
    this.#validatedDraft=candidate;this.#accepted=candidate;return candidate;
  }
  revert(){this.#push(snapshot(this.#accepted,this.#accepted.chapters[0].id,null));}
  export(){return serializeCampaign(this.validate());}
}
export function promoteCampaign(storage,pack){
  const canonical=serializeCampaign(pack),key=PREFIX+'pack.'+pack.id,existing=storage.getItem(key);
  if(existing!==null&&existing!==canonical)throw Error('That campaign ID is already promoted with different bytes. Change the draft ID or retain the existing copy.');
  if(existing===null)storage.setItem(key,canonical);
  return key;
}
export function promotedCampaign(storage,id){
  const key=PREFIX+'pack.'+identifier(id),text=storage.getItem(key);
  if(text===null)throw Error('No promoted campaign with that ID.');
  const pack=parseCampaign(text);
  if(pack.id!==id)throw Error('Stored pack identity does not match the selected ID.');
  return pack;
}
export function promotedIds(storage){
  const prefix=PREFIX+'pack.',ids=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(key?.startsWith(prefix))ids.push(key.slice(prefix.length));
  }
  return ids.sort();
}
