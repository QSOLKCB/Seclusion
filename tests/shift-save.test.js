// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Shift} from '../src/shift/run.js';
import {saveShift,SLOT,BACKUP} from '../src/shift/save.js';

const old=new Shift(2097).export(), older=new Shift(2098).export(), run=new Shift();
function store(primary=old,backup=older,fail=()=>false){
  const slots=new Map([[SLOT,primary],[BACKUP,backup]]);
  return {
    getItem:key=>slots.get(key)??null,
    setItem(key,value){
      if(fail(key,value))throw Error('Quota exceeded');
      slots.set(key,value);
    },
    removeItem:key=>slots.delete(key),
    snapshot:()=>[slots.get(SLOT),slots.get(BACKUP)??null]
  };
}
const current=()=>true;

test('Shift backup rotates verified recordings only and repeat save retains the earlier drive',async()=>{
  const storage=store();
  await saveShift(storage,run,current);
  assert.deepEqual(storage.snapshot(),[run.export(),old]);
  await saveShift(storage,run,current);
  assert.deepEqual(storage.snapshot(),[run.export(),old]);
  for(const pair of [[old,'damaged'],['damaged',older]]){
    const damaged=store(...pair);
    await assert.rejects(saveShift(damaged,run,current),/Invalid/);
    assert.deepEqual(damaged.snapshot(),pair);
  }
});

test('Shift saves preserve both slots on either failed write and report rollback failure',async()=>{
  for(const key of [SLOT,BACKUP])for(const previous of [older,null]){
    const storage=store(old,previous,k=>k===key);
    await assert.rejects(saveShift(storage,run,current),/Quota/);
    assert.deepEqual(storage.snapshot(),[old,previous]);
  }
  const full=store(old,older,(k,v)=>k===SLOT || v===older);
  await assert.rejects(saveShift(full,run,current),/recovery both failed/);
  assert.deepEqual(full.snapshot(),[old,old]);
});

test('A stale view or a concurrent update during verification cancels the shift save',async()=>{
  const storage=store();
  await assert.rejects(saveShift(storage,run,()=>false),/changed/);
  assert.deepEqual(storage.snapshot(),[old,older]);
  for(const key of [SLOT,BACKUP]){
    const other=store(),pending=saveShift(other,run,current);
    other.setItem(key,'other tab');
    await assert.rejects(pending,/changed/);
    assert.deepEqual(other.snapshot(),key===SLOT?['other tab',older]:[old,'other tab']);
  }
});
