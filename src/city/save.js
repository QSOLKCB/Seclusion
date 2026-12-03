// SPDX-License-Identifier: Apache-2.0
import {Seclusion,restoreRun,MAX_BYTES} from './state.js';
import {importCampaign as importSignal,SLOT as LEGACY_SLOT,BACKUP as LEGACY_BACKUP} from '../signal/save.js';
import {SignalLost,restoreRun as restoreSignal} from '../signal/state.js';
export {LEGACY_SLOT,LEGACY_BACKUP};
export const SAVE_FORMAT='seclusion.campaign', SAVE_VERSION=3, SAVE_LIMIT=MAX_BYTES+256;
export const SLOT='seclusion.campaign.v3', BACKUP=SLOT+'.backup', QUARANTINE=SLOT+'.damaged';
const bounded=(text,limit)=>{if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)throw RangeError('Save byte limit');return JSON.parse(text);};
export function encodeSave(run){const text=JSON.stringify({format:SAVE_FORMAT,version:SAVE_VERSION,replay:JSON.parse(run.exportRun())});if(new TextEncoder().encode(text).length>SAVE_LIMIT)throw RangeError('Save byte limit');return text;}
export function decodeSave(text){
 const s=bounded(text,SAVE_LIMIT);
 if(!s||Object.getPrototypeOf(s)!==Object.prototype||Object.keys(s).length!==3||s.format!==SAVE_FORMAT||s.version!==SAVE_VERSION||!Object.hasOwn(s,'replay'))throw Error('Unsupported campaign save');
 return restoreRun(JSON.stringify(s.replay));
}
// Old saves remain in their own slots. Migration is explicit and exact-projection gated.
function migrateRun(legacy){
 const record=JSON.parse(legacy.exportRun()),run=new Seclusion(record.seed),reference=new SignalLost(record.seed);
 function compare(){
  const {finale,...projected}=run.state;
  if(JSON.stringify(projected)!==JSON.stringify(reference.state))throw Error('City migration changed historical state at tick '+reference.state.tick+'; retain and play the original campaign at /music/.');
 }
 compare();
 for(const c of record.commands){reference.step(c);run.step(c);compare();}
 if(JSON.stringify(reference.state)!==JSON.stringify(legacy.state))throw Error('Legacy replay mismatch');
 return run;
}
export function importCampaign(text){
 const value=bounded(text,SAVE_LIMIT);
 if(value?.format===SAVE_FORMAT&&value.version===3)return decodeSave(text);
 if(value?.rules==='seclusion.city-campaign.v1')return restoreRun(text);
 if(value?.rules==='seclusion.signal.v1')return migrateRun(restoreSignal(text));
 return migrateRun(importSignal(text));
}
export function loadLegacy(storage,backup=false){
 const text=storage.getItem(backup?LEGACY_BACKUP:LEGACY_SLOT);
 if(text===null)throw Error('No SEC-006–009 save in this slot');
 return importCampaign(text);
}
// A completed archive write is durable evidence for a retry, even when
// replacing the damaged slot subsequently failed. Never overwrite other bytes.
function archiveDamaged(storage,raw){
 const archived=storage.getItem(QUARANTINE);
 if(archived===raw)return;
 if(archived!==null)throw Error('Damaged-slot archive contains different data; preserve it before replacing storage.');
 storage.setItem(QUARANTINE,raw);
}
export function saveLocal(storage,run,{recover=false}={}){
 if(run.fault)throw Error('Faulted campaign: restore or restart before writing storage');
 const next=encodeSave(run);decodeSave(next);
 const previous=storage.getItem(SLOT);
 if(previous!==null){
  let valid=true;try{decodeSave(previous);}catch{valid=false;}
  if(valid){
   const backup=storage.getItem(BACKUP);
   if(backup!==null){
    let backupValid=true;try{decodeSave(backup);}catch{backupValid=false;}
    if(!backupValid){
     if(!recover)throw Error('Damaged backup retained. Export it and explicitly archive before saving.');
     archiveDamaged(storage,backup);
    }
   }
   storage.setItem(BACKUP,previous);
  }
  else{
   if(!recover)throw Error('Damaged primary retained. Load backup or import a save; explicitly replace damaged slot.');
   archiveDamaged(storage,previous);
  }
 }
 storage.setItem(SLOT,next);
 return next;
}
export function loadLocal(storage,backup=false){const text=storage.getItem(backup?BACKUP:SLOT);if(text===null)throw Error('No saved campaign in this slot');return decodeSave(text);}
