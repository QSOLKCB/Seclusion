// SPDX-License-Identifier: Apache-2.0
import {Seclusion,restoreRun,MAX_BYTES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES,RULES,FREE_CITY_MAX_BYTES} from './state.js';
import {importCampaign as importSignal,SLOT as LEGACY_SLOT,BACKUP as LEGACY_BACKUP} from '../signal/save.js';
import {SignalLost,restoreRun as restoreSignal} from '../signal/state.js';
export {LEGACY_SLOT,LEGACY_BACKUP};
export const SAVE_FORMAT='seclusion.campaign', SAVE_VERSION=3, SAVE_LIMIT=MAX_BYTES+256;
export const SLOT='seclusion.campaign.v3', BACKUP=SLOT+'.backup', QUARANTINE=SLOT+'.damaged';
export const ARMOURY_SLOT='seclusion.campaign.v4',PATROL_SLOT='seclusion.campaign.v5',FREE_CITY_SLOT='seclusion.campaign.v6',MACHINE_SLOT='seclusion.campaign.v7',PLAYABILITY_SLOT='seclusion.campaign.v9',GENESIS_SLOT='seclusion.campaign.v11',HOSTILE_SLOT='seclusion.campaign.v12';
const editions=Object.freeze({3:RULES,4:ARMOURY_RULES,5:PATROL_RULES,6:FREE_CITY_RULES,7:MACHINE_RULES,9:PLAYABILITY_RULES,11:GENESIS_RULES,12:HOSTILE_RULES});
const slotFor=edition=>edition===HOSTILE_RULES?HOSTILE_SLOT:edition===GENESIS_RULES?GENESIS_SLOT:edition===PLAYABILITY_RULES?PLAYABILITY_SLOT:edition===MACHINE_RULES?MACHINE_SLOT:edition===FREE_CITY_RULES?FREE_CITY_SLOT:edition===PATROL_RULES?PATROL_SLOT:edition===ARMOURY_RULES?ARMOURY_SLOT:SLOT;
export const FREE_CITY_SAVE_LIMIT=FREE_CITY_MAX_BYTES+256;
const bounded=(text,limit)=>{if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)throw RangeError('Save byte limit');return JSON.parse(text);};
export function encodeSave(run){
 const version=Number(Object.keys(editions).find(v=>editions[v]===run.edition));
 if(!version)throw Error('Unknown campaign edition');
 const text=JSON.stringify({format:SAVE_FORMAT,version,replay:JSON.parse(run.exportRun())});
 if(new TextEncoder().encode(text).length>(version>=6?FREE_CITY_SAVE_LIMIT:SAVE_LIMIT))throw RangeError('Save byte limit');
 return text;
}
export function decodeSave(text){
 const s=bounded(text,FREE_CITY_SAVE_LIMIT);
 if(!s||Object.getPrototypeOf(s)!==Object.prototype||Object.keys(s).length!==3||s.format!==SAVE_FORMAT||!Number.isInteger(s.version)||!Object.hasOwn(editions,s.version)||!Object.hasOwn(s,'replay'))throw Error('Unsupported campaign save');
 if(s.version<6&&new TextEncoder().encode(text).length>SAVE_LIMIT)throw RangeError('Historical save byte limit');
 if(editions[s.version]!==s.replay?.rules)throw Error('Save/rules mismatch');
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
 const value=bounded(text,FREE_CITY_SAVE_LIMIT);
 if(value?.format===SAVE_FORMAT&&[3,4,5,6,7,9,11,12].includes(value.version))return decodeSave(text);
 if([HOSTILE_RULES,GENESIS_RULES,PLAYABILITY_RULES,MACHINE_RULES,FREE_CITY_RULES,PATROL_RULES,ARMOURY_RULES,RULES].includes(value?.rules))return restoreRun(text);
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
function archiveDamaged(storage,raw,key){
 const archived=storage.getItem(key);
 if(archived===raw)return;
 if(archived!==null)throw Error('Damaged-slot archive contains different data; preserve it before replacing storage.');
 storage.setItem(key,raw);
}
export function saveLocal(storage,run,{recover=false}={}){
 if(run.fault)throw Error('Faulted campaign: restore or restart before writing storage');
 const primary=slotFor(run.edition),backupKey=primary+'.backup';
 const next=encodeSave(run);decodeSave(next);
 const previous=storage.getItem(primary);
 if(previous!==null){
  let valid=true;try{decodeSave(previous);}catch{valid=false;}
  if(valid){
   const backup=storage.getItem(backupKey);
   if(backup!==null){
    let backupValid=true;try{decodeSave(backup);}catch{backupValid=false;}
    if(!backupValid){
     if(!recover)throw Error('Damaged backup retained. Export it and explicitly archive before saving.');
     archiveDamaged(storage,backup,primary+'.damaged');
    }
   }
   storage.setItem(backupKey,previous);
  }
  else{
   if(!recover)throw Error('Damaged primary retained. Load backup or import a save; explicitly replace damaged slot.');
   archiveDamaged(storage,previous,primary+'.damaged');
  }
 }
 storage.setItem(primary,next);
 return next;
}
export function loadLocal(storage,backup=false,primary=SLOT){const text=storage.getItem(backup?primary+'.backup':primary);if(text===null)throw Error('No saved campaign in this slot');return decodeSave(text);}
