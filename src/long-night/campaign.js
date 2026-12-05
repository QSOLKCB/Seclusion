// SPDX-License-Identifier: Apache-2.0
import {fields,identity} from '../armoury/equipment.js';
import {invariant,InvariantError} from '../city/invariants.js';
import {rows} from '../foundry/chapter-data.js';
import {readJournal} from './journal.js';
import {availableOperations} from '../foundry/campaign.js';
import {startLinkedChapter,continueLinkedChapter} from '../foundry/linked-chapter.js';
import {LINKED_RULES,SOLID_LINKED_RULES,admitMounted} from '../foundry/linked-data.js';
import {officialContent} from './content.js';
import {sourceAnchor,byteLength,digest} from './source.js';
import {dispatchRequirements,supply} from './services.js';

export const LONG_NIGHT_FORMAT='seclusion.long-night.v8',LONG_NIGHT_SLOT='seclusion.campaign.v8.long-night';
export const PLAYABLE_NIGHT_FORMAT='seclusion.long-night.v10',PLAYABLE_NIGHT_SLOT='seclusion.campaign.v10.long-night';
export const LONG_NIGHT_LIMITS=Object.freeze({bytes:32*1024*1024,events:128,segmentBytes:1024*1024,ticks:18000,segmentsPerOperation:8});
const trusted=Symbol('verified official campaign');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const recordDigest=value=>digest(JSON.stringify(value));

function segmentInput(run,commands) {
  rows(commands,LONG_NIGHT_LIMITS.ticks,'Operation command rows');
  const old=run.commands;
  if(commands.length<old.length||!old.every((v,i)=>same(v,commands[i])))throw Error('Operation input diverges from the verified checkpoint.');
  for(let i=old.length;i<commands.length;i++)run.step(commands[i]);
}
function liveIdentity(run) {
  return {segment:run.segment.index,startTick:run.segment.startTick,commands:run.commands,state:run.state};
}
export class LongNight {
  #content;#source;#carry;#earned;#spent;#events=[];#bytes;#tip;#completed=[];#provisioned=[];#assigned=null;
  #operation=null;#active=null;#initial=null;#segments=[];#failed=false;#busy=false;#fault=null;#format;

  constructor(token,content,source,format=LONG_NIGHT_FORMAT) {
    if(token!==trusted)throw Error('Use a verified Long Night continuation.');
    if(![LONG_NIGHT_FORMAT,PLAYABLE_NIGHT_FORMAT].includes(format)||(format===PLAYABLE_NIGHT_FORMAT)!==Boolean(source.carry.mounted))throw Error('Long Night rules do not match the verified city departure.');
    this.#format=format;
    this.#content=content;this.#source=source;this.#carry=source.carry;
    this.#earned=source.earned;this.#spent=source.spent;
    this.#tip=source.id;this.#bytes=byteLength(JSON.stringify(source.document))+1024;
  }
  get pack(){return this.#content.pack;}
  get format(){return this.#format;}
  get slot(){return this.#format===PLAYABLE_NIGHT_FORMAT?PLAYABLE_NIGHT_SLOT:LONG_NIGHT_SLOT;}
  originalCity(){return JSON.stringify(this.#source.document);}
  get fault(){return this.#fault??this.#active?.fault??null;}
  get active(){return this.#active;}
  get operation(){return this.#operation;}
  get available(){if(this.#active)return Object.freeze([]);return Object.freeze(availableOperations(this.pack,this.#source.faction,this.#completed).filter(o=>!this.#assigned||this.#assigned===o.id));}
  get state() {
    const run=this.#active,s=run?.state,c=run?.carry??this.#carry,source=this.#source;
    const ending=this.#completed.map(id=>this.pack.operations.find(o=>o.id===id)).find(o=>o.endings[source.faction])?.endings[source.faction]??'';
    const phase=this.#failed?'failed':s?.phase??(ending&&!this.available.length?'ended':'briefing');
    return Object.freeze({phase,faction:source.faction,ending,credits:c.credits,health:c.health,roadHull:c.roadHull,airHull:c.airHull,
      weapon:c.weapon,gear:c.gear,...(c.mounted?{mounted:c.mounted}:{}),machines:source.machines,inventory:source.inventory,goods:source.goods,sealedCargo:source.sealedCargo,
      cargoUnits:source.occupied,cargoCapacity:source.capacity,item:s?.item??null,completed:Object.freeze([...this.#completed]),
      operationId:this.#operation?.id??this.#assigned,segmentIndex:run?.segment.index??null,operationTick:s?.tick??0,
      checkpoint:s?.checkpoint??null,earned:this.#earned+(run?.earned??0),spent:this.#spent,provisioned:Object.freeze([...this.#provisioned]),
      sourceVersion:source.version,sourceTick:source.startTick,sourceMode:source.sourceMode,events:this.#events.length});
  }
  async #exclusive(fn) {
    if(this.fault)throw this.fault;
    if(this.#busy)throw Error('Another Long Night transition is being verified.');
    this.#busy=true;
    try{return await fn();}
    catch(error){if(error instanceof InvariantError)this.#fault=error;throw error;}
    finally{this.#busy=false;}
  }
  #eligible(id) {
    const op=this.available.find(o=>o.id===id);
    if(!op)throw Error('Operation unavailable, already completed or assigned to another dispatch.');
    return op;
  }
  #ready(id) {
    const op=this.#eligible(id),c=this.#carry,chapter=this.pack.chapters.find(ch=>ch.id===op.chapter);
    const needed=dispatchRequirements(chapter,c,this.#source.faction,this.#content.descriptors[id]??[],Boolean(c.mounted));
    if(c.health===0)throw Error('Visit the medical service or request the briefing allotment before departure.');
    if(needed.road&&c.roadHull===0)throw Error('This operation needs a working road vehicle. Request repair or the briefing allotment.');
    if(needed.air&&c.airHull===0)throw Error('This operation needs a working aircraft. Request repair or the briefing allotment.');
    if(needed.rounds>c.weapon.mag+c.weapon.reserve)throw Error('This operation needs at least '+needed.rounds+' rounds. Request ammunition or the briefing allotment.');
    if(c.mounted&&needed.mountedRounds>c.mounted.air.mag+c.mounted.air.reserve)throw Error('This operation needs mounted ammunition. Request mounted rounds or the briefing allotment.');
    return op;
  }
  quoteStart(id) {
    try{if(this.fault)throw this.fault;this.#ready(id);return Object.freeze({ok:true,reason:'Ready for dispatch.'});}
    catch(error){return Object.freeze({ok:false,reason:error.message});}
  }
  #newRun(op,carry) {
    const chapter=this.pack.chapters.find(c=>c.id===op.chapter);
    return startLinkedChapter(chapter,{operationId:op.id,faction:this.#source.faction,loadout:this.#source.loadout,
      carry,districts:op.access,encounters:this.#content.descriptors[op.id]??[]},this.#format===PLAYABLE_NIGHT_FORMAT?SOLID_LINKED_RULES:LINKED_RULES);
  }
  async #append(payload,reserve,commit) {
    const row={seq:this.#events.length,previous:this.#tip,...payload};
    const text=JSON.stringify(row),size=byteLength(text)+1;
    // Reserve a complete live segment before a new operation/segment is exposed.
    if(this.#events.length+1+(reserve?1:0)>LONG_NIGHT_LIMITS.events||
       this.#bytes+size+(reserve?LONG_NIGHT_LIMITS.segmentBytes:0)>LONG_NIGHT_LIMITS.bytes)throw new RangeError('Long Night campaign journal budget reached.');
    const tip=await digest(text);
    commit();this.#events.push(text);this.#bytes+=size;this.#tip=tip;
  }
  start(id) {
    return this.#exclusive(async()=>{
      if(this.#active)throw Error('Finish or retry the active operation first.');
      const op=this.#ready(id),run=this.#newRun(op,this.#carry);
      await this.#append({type:'dispatch',operation:id,chapter:op.chapter},true,()=>{
        this.#operation=op;this.#initial=this.#carry;this.#active=run;this.#segments=[];this.#failed=false;this.#assigned=null;
      });
      return run;
    });
  }
  #supply(kind,operationId) {
    if(this.#active||!this.available.length)throw Error('Return to an available briefing before requesting supplies.');
    if(kind==='provision'){
      this.#eligible(operationId);
      if(this.#provisioned.includes(operationId))throw Error('Briefing allotment already received.');
    }else if(operationId!==null)throw Error('Paid services do not reserve an operation.');
    return supply(kind,this.#carry,this.#source.economy,this.#format===PLAYABLE_NIGHT_FORMAT);
  }
  quote(kind,operationId=null) {
    try {
      if(this.fault)throw this.fault;
      const {cost,carry}=this.#supply(kind,operationId),c=this.#carry;
      const changes=Object.freeze({reserve:carry.weapon.reserve-c.weapon.reserve,health:carry.health-c.health,
        roadHull:carry.roadHull-c.roadHull,airHull:carry.airHull-c.airHull,...(c.mounted?{
          roadRounds:carry.mounted.road.reserve-c.mounted.road.reserve,airRounds:carry.mounted.air.reserve-c.mounted.air.reserve}:{} )});
      return Object.freeze({ok:true,cost,reason:'Available at briefing.',changes});
    }catch(error){return Object.freeze({ok:false,cost:error.cost??null,reason:error.message});}
  }
  service(kind,operationId=null) {
    return this.#exclusive(async()=>{
      const {carry,cost}=this.#supply(kind,operationId);
      await this.#append({type:'service',service:kind,operation:operationId,cost,after:await recordDigest(carry)},true,()=>{
        this.#carry=carry;this.#spent+=cost;
        if(kind==='provision'){this.#assigned=operationId;this.#provisioned.push(operationId);}
      });
      return this.state;
    });
  }
  async #playRow(snapshot) {
    return {operation:this.#operation.id,chapter:this.#operation.chapter,segment:snapshot.segment,startTick:snapshot.startTick,
      commands:snapshot.commands,after:await recordDigest(snapshot.state)};
  }
  async #advance() {
    const run=this.#active;
    if(!run||this.#failed)throw Error('No uncommitted operation boundary.');
    const phase=run.state.phase;
    if(!['checkpoint','clear','failed','timeout'].includes(phase))throw Error('Reach a completed, failed or full operation segment.');
    const snapshot=liveIdentity(run),row=await this.#playRow(snapshot);
    const more=phase==='checkpoint'&&snapshot.segment+1<LONG_NIGHT_LIMITS.segmentsPerOperation;
    const type=more?'segment':phase==='clear'?'clear':'failure';
    const next=more?continueLinkedChapter(run):null;
    const carry=run.carry;
    const ammo=w=>w.mag+w.reserve+w.shots;
    invariant(Number.isSafeInteger(run.earned)&&run.earned>=0&&carry.credits===this.#initial.credits+run.earned&&
      (phase==='clear'||run.earned===0),'INV-LN-LEDGER-001','Only a verified operation clear can pay its chapter reward');
    invariant(ammo(carry.weapon)===ammo(this.#initial.weapon)&&carry.weapon.shots>=this.#initial.weapon.shots&&
      same(carry.gear.owned,this.#initial.gear.owned)&&identity(carry.gear.equipped)===identity(this.#initial.gear.equipped),
      'INV-LN-ASSET-001','Owned equipment and issued ammunition must carry through each segment');
    invariant([carry.health,carry.roadHull,carry.airHull].every(n=>Number.isInteger(n)&&n>=0&&n<=100),
      'INV-LN-LIFE-001','Bounded health and deployed machine durability');
    if(carry.mounted){
      admitMounted(carry.mounted);
      invariant(['road','air'].every(k=>carry.mounted[k].granted===this.#initial.mounted[k].granted&&carry.mounted[k].shots>=this.#initial.mounted[k].shots),
        'INV-LN-MOUNTED-001','Mounted rounds retain separate ownership through an operation');
    }
    await this.#append({type,...row},more,()=>{
      this.#segments.push(row.commands);
      if(more)this.#active=next;
      else if(type==='clear'){
        this.#completed.push(this.#operation.id);this.#earned+=run.earned;this.#carry=carry;
        this.#active=null;this.#initial=null;this.#operation=null;this.#segments=[];
      }else this.#failed=true;
    });
    return this.#active;
  }
  advance(){return this.#exclusive(()=>this.#advance());}
  #restorePrefix(segment,ticks) {
    let run=this.#newRun(this.#operation,this.#initial);
    for(let i=0;i<=segment;i++){
      const commands=this.#segments[i],count=i===segment?ticks:commands.length;
      for(let j=0;j<count;j++)run.step(commands[j]);
      if(i<segment)run=continueLinkedChapter(run);
    }
    return run;
  }
  async #retry() {
    if(!this.#failed)throw Error('Retry requires a verified failed operation.');
    let run=this.#newRun(this.#operation,this.#initial),latest={segment:0,ticks:0,node:null};
    for(let i=0;i<this.#segments.length;i++){
      const commands=this.#segments[i];
      for(let t=0;t<commands.length;t++){
        const before=run.state.checkpoint;run.step(commands[t]);
        if(run.state.checkpoint&&run.state.checkpoint!==before)latest={segment:i,ticks:t+1,node:run.state.checkpoint};
      }
      if(i+1<this.#segments.length)run=continueLinkedChapter(run);
    }
    const restored=this.#restorePrefix(latest.segment,latest.ticks);
    await this.#append({type:'retry',operation:this.#operation.id,checkpoint:latest,after:await recordDigest(restored.state)},true,()=>{
      this.#active=restored;this.#failed=false;this.#segments=this.#segments.slice(0,latest.segment);
    });
    return restored;
  }
  retry(){return this.#exclusive(async()=>{
    if(!this.#failed&&['failed','timeout'].includes(this.#active?.state.phase))await this.#advance();
    return this.#retry();
  });}
  withdraw(){
    return this.#exclusive(async()=>{
      const run=this.#active,op=this.#operation;
      if(!run||run.state.phase==='clear')throw Error('Withdrawal requires an unfinished assignment.');
      const snapshot=liveIdentity(run);
      // A sealed failure already owns the complete command tape.
      const row=this.#failed?{operation:op.id,chapter:op.chapter,commands:null}:await this.#playRow(snapshot);
      await this.#append({type:'withdraw',...row},false,()=>{
        if(run.state!==snapshot.state)throw Error('Operation advanced during withdrawal. Try again.');
        this.#carry=this.#initial;this.#assigned=this.#provisioned.includes(op.id)?op.id:null;
        this.#active=null;this.#operation=null;this.#initial=null;this.#segments=[];this.#failed=false;
      });
      return this.state;
    });
  }
  async #document() {
    const snap=this.#active&&!this.#failed?liveIdentity(this.#active):null;
    const summary=this.state;
    const pending=snap?{previous:this.#tip,...await this.#playRow(snap)}:null;
    const head=JSON.stringify({format:this.#format,content:this.#content.id,anchor:this.#source.document});
    const tail=JSON.stringify({tip:this.#tip,pending,result:await recordDigest(summary)});
    // These pieces are canonical JSON produced by our own accepted events.
    // Writing sealed rows directly avoids retaining or rebuilding old arrays.
    const text=head.slice(0,-1)+',"events":['+this.#events.join(',')+'],'+tail.slice(1);
    if(byteLength(text)>LONG_NIGHT_LIMITS.bytes)throw new RangeError('Long Night export exceeds its byte budget.');
    return text;
  }
  export(){return this.#exclusive(()=>this.#document());}
  checkpoint(){return this.export();}

  static async restore(text) {
    const parsed=readJournal(text,LONG_NIGHT_LIMITS),raw=parsed.header;
    if(![LONG_NIGHT_FORMAT,PLAYABLE_NIGHT_FORMAT].includes(raw.format))throw Error('Unsupported Long Night progress.');
    const content=await officialContent();
    if(raw.content!==content.id)throw Error('Progress belongs to different official content.');
    const self=new LongNight(trusted,content,await sourceAnchor(JSON.stringify(raw.anchor)),raw.format);
    for(const span of raw.events){
      const e=parsed.event(span);
      if(e?.seq!==self.#events.length||e.previous!==self.#tip)throw Error('Missing or stale campaign predecessor.');
      if(e.type==='dispatch')await self.start(e.operation);
      else if(e.type==='service')await self.service(e.service,e.operation);
      else if(e.type==='retry')await self.retry();
      else if(e.type==='withdraw'){
        if(e.commands!==null)self.#feed(e);
        await self.withdraw();
      }
      else if(['segment','clear','failure'].includes(e.type)){
        self.#feed(e);await self.advance();
      }else throw Error('Unknown campaign event.');
      if(JSON.stringify(e)!==self.#events.at(-1))throw Error('Campaign event does not match verified play.');
    }
    if(raw.tip!==self.#tip)throw Error('Campaign history hash mismatch.');
    if(raw.pending!==null){
      if(!fields(raw.pending,['previous','operation','chapter','segment','startTick','commands','after'])||raw.pending.previous!==self.#tip||self.#failed)throw Error('Invalid live checkpoint predecessor.');
      self.#feed(raw.pending);
      if(await recordDigest(self.active.state)!==raw.pending.after)throw Error('Live checkpoint result mismatch.');
    }else if(self.#active&&!self.#failed)throw Error('Missing active operation input.');
    if(await recordDigest(self.state)!==raw.result)throw Error('Campaign result did not reconstruct.');
    return self;
  }
  #feed(row) {
    const r=this.#active;
    if(!r||this.#failed||row.operation!==this.#operation.id||row.chapter!==this.#operation.chapter||
      row.segment!==r.segment.index||row.startTick!==r.segment.startTick)throw Error('Wrong operation, chapter or segment predecessor.');
    segmentInput(r,row.commands);
  }
  #extends(prior,text) {
    if(prior.#format!==this.#format||prior.#source.id!==this.#source.id||prior.#content.id!==this.#content.id||prior.#events.length>this.#events.length||
      !prior.#events.every((row,i)=>row===this.#events[i]))return false;
    if(!prior.#active||prior.#failed)return true;
    const old=prior.#active,sealed=this.#events[prior.#events.length];
    const next=sealed?JSON.parse(sealed):readJournal(text,LONG_NIGHT_LIMITS).header.pending;
    if(!next||next.previous!==prior.#tip||next.operation!==prior.#operation.id||next.chapter!==prior.#operation.chapter||
        next.segment!==old.segment.index||next.startTick!==old.segment.startTick||!Array.isArray(next.commands))return false;
    const commands=old.commands;
    return next.commands.length>=commands.length&&commands.every((row,i)=>same(row,next.commands[i]));
  }
  async save(storage,{recover=false}={}) {
    const work=()=>this.#exclusive(async()=>{
      const slot=this.slot,raw=storage.getItem(slot),backupKey=slot+'.backup',backup=storage.getItem(backupKey);
      const text=await this.#document();
      let primaryValid=false,backupValid=false;
      if(raw!==null){
        let prior;
        try{prior=await LongNight.restore(raw);primaryValid=true;}catch{if(!recover)throw Error('Damaged Long Night save retained; use backup or export.');}
        if(primaryValid&&!this.#extends(prior,text))throw Error('A newer or different Long Night history is already stored.');
      }
      if(backup!==null){
        let prior;
        try{prior=await LongNight.restore(backup);backupValid=true;}catch{if(!recover)throw Error('Damaged Long Night backup retained.');}
        if(!primaryValid&&backupValid&&!this.#extends(prior,text))throw Error('A newer or different Long Night backup is already stored.');
      }
      if(storage.getItem(slot)!==raw||storage.getItem(backupKey)!==backup)throw Error('Long Night storage changed during verification.');
      const writes=[[slot,raw,text]];
      if(primaryValid&&raw!==text)writes.push([backupKey,backup,raw]);
      const damaged=raw!==null&&!primaryValid?raw:backup!==null&&!backupValid?backup:null;
      if(damaged!==null){
        const key=slot+'.damaged',prior=storage.getItem(key);
        if(prior!==null&&prior!==damaged)throw Error('A different damaged Long Night record is already archived.');
        writes.push([key,prior,damaged]);
      }
      const committed=[];
      try{
        for(const [key,old,value] of writes){
          if(old===value)continue;
          storage.setItem(key,value);committed.push([key,old]);
        }
      }catch(error){
        for(const [key,old] of committed.reverse()){
          if(old===null)storage.removeItem(key);else storage.setItem(key,old);
        }
        throw error;
      }
      return text;
    });
    return globalThis.navigator?.locks&&storage===globalThis.localStorage
      ?navigator.locks.request(this.slot,work):work();
  }
}
export async function openLongNight(anchorText){
  const source=await sourceAnchor(anchorText);
  return new LongNight(trusted,await officialContent(),source,source.carry.mounted?PLAYABLE_NIGHT_FORMAT:LONG_NIGHT_FORMAT);
}
export function restoreLongNight(text){return LongNight.restore(text);}
export function loadLongNight(storage,backup=false,slot=null){
  const suffix=backup?'.backup':'';
  if(slot!==null&&![LONG_NIGHT_SLOT,PLAYABLE_NIGHT_SLOT].includes(slot))throw Error('Unknown Long Night slot');
  const selected=slot??(storage.getItem(PLAYABLE_NIGHT_SLOT+suffix)!==null?PLAYABLE_NIGHT_SLOT:LONG_NIGHT_SLOT);
  const raw=storage.getItem(selected+suffix);
  if(raw===null)throw Error('No Long Night save in this slot.');
  return restoreLongNight(raw);
}
