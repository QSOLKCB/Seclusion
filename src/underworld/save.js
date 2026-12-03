// SPDX-License-Identifier: Apache-2.0
import {Underworld,restoreRun,MAX_BYTES} from './state.js';
import {verifyAir} from '../air/state.js';
export const SAVE_FORMAT='seclusion.campaign', SAVE_VERSION=1, SAVE_LIMIT=MAX_BYTES+256;
export const SLOT='seclusion.campaign.v1', BACKUP=SLOT+'.backup', QUARANTINE=SLOT+'.damaged';
const bounded=(text,limit)=>{if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)throw RangeError('Save byte limit');return JSON.parse(text);};
export function encodeSave(run){const text=JSON.stringify({format:SAVE_FORMAT,version:SAVE_VERSION,replay:JSON.parse(run.exportRun())});if(new TextEncoder().encode(text).length>SAVE_LIMIT)throw RangeError('Save byte limit');return text;}
export function decodeSave(text){
 const s=bounded(text,SAVE_LIMIT);
 if(!s||Object.getPrototypeOf(s)!==Object.prototype||Object.keys(s).length!==3||s.format!==SAVE_FORMAT||s.version!==SAVE_VERSION||!Object.hasOwn(s,'replay'))throw Error('Unsupported campaign save');
 return restoreRun(JSON.stringify(s.replay));
}
// Only the immediate predecessor is migratable; earlier replays are still verifiable.
export function migrateAir(text){
 const old=verifyAir(text),record=bounded(text,MAX_BYTES),run=new Underworld(record.seed);
 for(const c of record.commands)run.step([...c,0]);
 const {economy,...projected}=run.state;
 if(JSON.stringify(projected)!==JSON.stringify(old))throw Error('Migration changed historical state');
 return run;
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
