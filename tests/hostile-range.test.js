// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {RangeRun,RANGE,RANGE_HOSTILE,verifyRange} from '../src/armoury/range.js';
import {standard} from '../src/armoury/equipment.js';
import {hostileWeaponStats} from '../src/hostile/equipment.js';
const command=patch=>Object.assign(Array(10).fill(0),patch);
test('current practice uses the actual distinct combat profiles without changing the old range',()=>{
 const old=new RangeRun(standard);assert.equal(old.state.weapon.mag,6);assert.equal(JSON.parse(old.exportRun()).rules,RANGE);
 const results={};
 for(const frame of ['service','pulse','heavy','signal']){
  const config={...standard,frame},profile=hostileWeaponStats(config),run=new RangeRun(config,2096,'calibration',RANGE_HOSTILE);
  assert.equal(run.state.weapon.mag,profile.capacity);
  for(let n=0;n<3;n++)run.step(command({3:100})); // An empty sky direction leaves the targets intact.
  for(let n=0;n<60;n++)run.step(command({6:1}));
  results[frame]=run.state.weapon.shots;
  run.step(command({7:1}));for(let n=0;n<profile.reload;n++)run.step(command({}));
  assert.equal(run.state.weapon.mag,profile.capacity);assert.equal(run.state.weapon.mag+run.state.weapon.reserve+run.state.weapon.shots,profile.capacity+48);
  assert.deepEqual(verifyRange(run.exportRun()),run.scorecard);
  const changed=JSON.parse(run.exportRun());changed.scorecard.remaining++;assert.throws(()=>verifyRange(JSON.stringify(changed)),/mismatch/);
 }
 assert.ok(results.pulse>results.service&&results.service>results.heavy);
 assert.equal(old.state.weapon.mag+old.state.weapon.reserve,30);
});
