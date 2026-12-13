// SPDX-License-Identifier: Apache-2.0
import {Shift} from './run.js';

export const SLOT='seclusion.shift.v1';
export const BACKUP=SLOT+'.backup';

// Only rotate recordings we could actually load. Re-read both snapshots after
// asynchronous verification so a changed slot cannot silently win a race.
export async function saveShift(storage,run,current) {
  if(run.fault || run.state.phase!=='running')throw Error('Only a live shift can be saved.');
  const next=run.export(), previous=storage.getItem(SLOT), backup=storage.getItem(BACKUP);
  if(previous!==null){
    for(const [name,text] of [['shift',previous],['backup',backup]]){
      if(text===null)continue;
      try{await Shift.restoreAsync(text);}
      catch{throw Error('Invalid '+name+' retained. Export this drive to a file.');}
    }
    if(!current() || previous!==storage.getItem(SLOT) || backup!==storage.getItem(BACKUP))
      throw Error('Shift or storage changed during verification. Try again.');
    if(next===previous)return;
    storage.setItem(BACKUP,previous);
  }
  try{storage.setItem(SLOT,next);}
  catch(error){
    // Web Storage has no multi-key transaction. Undo just our rotation if
    // the larger primary write failed and our backup is still in place.
    if(previous!==null && previous!==backup){
      try{
        if(storage.getItem(BACKUP)!==previous)throw Error('Backup changed.');
        if(backup===null)storage.removeItem(BACKUP);
        else storage.setItem(BACKUP,backup);
      }catch{
        throw Error('Primary write and backup recovery both failed. Export this drive before leaving.');
      }
    }
    throw error;
  }
}
