// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAX_RECORDING_BYTES,MAX_TICKS,Shift} from '../src/shift/run.js';
import {SLOT,BACKUP,saveShift} from '../src/shift/save.js';

const archived=readFileSync(new URL('../docs/evidence/open-streets/shift.json',import.meta.url),'utf8');
const fire={forward:1,steer:0,brake:false,fire:true};
const v1='seclusion.shift.v1', v2='seclusion.shift.v2';

test('Archived Chromium drive stays byte-identical until the first manual fire tick',async()=>{
  const run=Shift.restore(archived);
  assert.equal(run.state.tick,857);
  assert.equal(run.export(),archived);
  run.step(fire);
  const before=run.export();
  assert.equal(JSON.parse(before).rules,v1);
  // Even a bearing supplied during cooldown belongs in the input history.
  run.step({...fire,aim:0});
  run.step(fire);
  const after=run.export(), data=JSON.parse(after);
  assert.equal(data.rules,v2);
  assert.equal(data.commands,JSON.parse(before).commands+'~n6on');
  const restored=await Shift.restoreAsync(after);
  assert.equal(restored.export(),after);
  assert.deepEqual(restored.state,run.state);
  const slots=new Map([[SLOT,before],[BACKUP,archived]]);
  const storage={getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)};
  await saveShift(storage,restored,()=>true);
  assert.equal(slots.get(SLOT),after);
  assert.equal(slots.get(BACKUP),before);
  await saveShift(storage,restored,()=>true);
  assert.equal(slots.get(BACKUP),before);
},10000);

test('Manual center, assisted fire and the two windscreen limits have distinct encodings',()=>{
  const shot=(aim,token)=>{
    const run=new Shift();
    run.step(aim===undefined ? fire : {...fire,aim});
    const text=run.export();
    assert.equal(JSON.parse(text).commands,token);
    assert.equal(Shift.restore(text).export(),text);
    return run.state.effects.find(e=>e.kind==='shot').position;
  };
  assert.notDeepEqual(shot(undefined,'n'),shot(0,'~n6o'));
  assert.ok(shot(-240,'~n00')[0]<0);
  assert.ok(shot(240,'~ndc')[0]>0);
});

test('1000 recorded manual commands round trip every admitted quarter-degree',()=>{
  const run=new Shift();
  let expected='';
  for (let tick=0; tick<1000; tick++) {
    const value=tick%481;
    const command={...fire,aim:value-240};
    run.step(command);
    command.aim=999;
    expected+='~n'+value.toString(36).padStart(2,'0');
  }
  const text=run.export();
  assert.equal(JSON.parse(text).commands,expected);
  assert.deepEqual(Shift.restore(text).state,run.state);
});

test('Malformed aim is rejected before changing the run or upgrading the history',()=>{
  const run=new Shift(), before=run.export();
  for (const aim of [undefined,null,false,'1',-241,241,.25,NaN,Infinity]) {
    assert.throws(()=>run.step({...fire,aim}),/Invalid aimed fire command/);
  }
  assert.throws(()=>run.step({...fire,fire:false,aim:0}));
  assert.throws(()=>run.step({...fire,aim:0,extra:1}));
  assert.throws(()=>run.step({...fire,get aim(){throw Error('getter executed');}}),/Invalid aimed fire command/);
  assert.equal(run.export(),before);
  assert.equal(run.fault,null);
});

test('Recording version, token bounds, fire bit and decoded tick count are checked before replay',()=>{
  const run=new Shift();
  run.step({...fire,aim:0});
  const data=JSON.parse(run.export());
  const load=(commands,rules=v2,tick=1)=>Shift.restore(JSON.stringify({
    ...data,rules,commands,result:{...data.result,tick}
  }));
  for (const bad of ['n','~','~n','~n0','~N00','~n00n','~n!0','~n0~','~ndd','~nz0','~400','~nø0']) {
    assert.throws(()=>load(bad),TypeError);
  }
  assert.throws(()=>load('~n00',v1),TypeError);
  assert.throws(()=>load('~n00',v2,2),/tick count mismatch/);
  assert.throws(()=>load('~n00',v2,1.5),TypeError);
  assert.throws(()=>load('~n00'),/replay mismatch/);
});

test('Both formats enforce the same 108000 tick cap despite different byte budgets',()=>{
  assert.equal(MAX_TICKS,108000);
  assert.equal(MAX_RECORDING_BYTES,464768);
  // An invalid initial identity stops verification after decoding, so a
  // full-sized valid stream need not run 30 minutes of traffic in this test.
  const load=(rules,commands,tick)=>Shift.restore(JSON.stringify({
    ...JSON.parse(new Shift().export()),rules,commands,initial:'invalid',result:{tick}
  }));
  for (const [rules,token] of [[v1,'4'],[v2,'~ndc']]) {
    const full=token.repeat(MAX_TICKS);
    assert.throws(()=>load(rules,full,MAX_TICKS),/start mismatch/);
    assert.throws(()=>load(rules,full+token,MAX_TICKS+1),/Invalid shift history/);
    assert.throws(()=>load(rules,full+token,MAX_TICKS),/Invalid shift history/);
  }
  assert.throws(()=>load(v2,'~n00'+'4'.repeat(MAX_TICKS),MAX_TICKS),/Invalid shift command/);
  assert.throws(()=>Shift.restore(archived.padEnd(MAX_TICKS+32769)),/Invalid shift recording/);
  assert.throws(()=>Shift.restore(archived.padEnd(MAX_RECORDING_BYTES+1)),/size exceeded/);
});
