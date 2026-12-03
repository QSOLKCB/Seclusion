// SPDX-License-Identifier: Apache-2.0
import {SignalLost,restoreRun,MAX_BYTES} from './state.js';
import {decodeSave as decodeLegacy,migrateAir as migrateLegacyAir,SLOT as LEGACY_SLOT,BACKUP as LEGACY_BACKUP} from '../underworld/save.js';
import {restoreRun as restoreLegacy} from '../underworld/state.js';
export {LEGACY_SLOT,LEGACY_BACKUP};
export const SAVE_FORMAT='seclusion.campaign', SAVE_VERSION=2, SAVE_LIMIT=MAX_BYTES+256;
export const SLOT='seclusion.campaign.v2', BACKUP=SLOT+'.backup', QUARANTINE=SLOT+'.damaged';
const bounded=(text,limit)=>{if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)throw RangeError('Save byte limit');return JSON.parse(text);};
export function encodeSave(run){const text=JSON.stringify({format:SAVE_FORMAT,version:SAVE_VERSION,replay:JSON.parse(run.exportRun())});if(new TextEncoder().encode(text).length>SAVE_LIMIT)throw RangeError('Save byte limit');return text;}
export function decodeSave(text){
 const s=bounded(text,SAVE_LIMIT);
 if(!s||Object.getPrototypeOf(s)!==Object.prototype||Object.keys(s).length!==3||s.format!==SAVE_FORMAT||s.version!==SAVE_VERSION||!Object.hasOwn(s,'replay'))throw Error('Unsupported campaign save');
 return restoreRun(JSON.stringify(s.replay));
}
// Reconstruct with the prior verifier first; compare all legacy state fields.
function migrateRun(legacy){
 const record=JSON.parse(legacy.exportRun()),run=new SignalLost(record.seed);
 for(const c of record.commands)run.step(c);
 const {story,...projected}=run.state;
 if(JSON.stringify(projected)!==JSON.stringify(legacy.state))throw Error('Migration changed historical state');
 return run;
}
export function migrateAir(text){return migrateRun(migrateLegacyAir(text));}
export function migrateUnderworld(text){return migrateRun(restoreLegacy(text));}
export function migrateSave(text){return migrateRun(decodeLegacy(text));}
export function importCampaign(text){
 const value=bounded(text,SAVE_LIMIT);
 if(value?.rules==='seclusion.air.v1')return migrateAir(text);
 if(value?.rules==='seclusion.underworld.v1')return migrateUnderworld(text);
 if(value?.format===SAVE_FORMAT&&value.version===1)return migrateSave(text);
 return decodeSave(text);
}
export function loadLegacy(storage,backup=false){
 const text=storage.getItem(backup?LEGACY_BACKUP:LEGACY_SLOT);
 if(text===null)throw Error('No SEC-005 save in this slot');
 return migrateSave(text);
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
