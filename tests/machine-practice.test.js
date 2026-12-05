// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {COURSES,MachinePractice,verifyPractice} from '../src/machines/practice.js';
import {defaultBuild,FRAMES} from '../src/machines/domain.js';
import {completeCourse} from '../src/lab/machine-course-fixtures.js';

const command=(overrides={})=>Object.assign(Array(10).fill(0),overrides);

test('both road machines and aircraft finish each compatible seeded course through public controls',()=>{
  for(const frame of FRAMES)for(const course of COURSES.filter(c=>c.kind===frame.kind))for(const seed of [0,2096,0xffffffff]){
    const run=completeCourse(defaultBuild(frame.id),course.id,seed);
    assert.equal(run.state.phase,'clear',[frame.id,course.id,seed]);
    assert.equal(run.state.impacts,0);
    const card=verifyPractice(run.exportRun());assert.deepEqual(card,run.scorecard);
    assert.equal(card.gates,card.total);
    if(course.id==='interception'){assert.equal(card.hits,2);assert.equal(card.hits+card.remainingCells,16);}
    if(course.id==='sprint'){assert.equal(run.state.machine.speed,0);assert.ok(card.topSpeed>=6);}
    if(course.id==='landing'){assert.equal(run.state.machine.speed,0);assert.ok(run.state.machine.altitude<=1.6);}
    assert.throws(()=>run.step(command()),/ended/);
  }
});

test('course admission, stationary bounds, blocked translations and exhausted pulses preserve legal state',()=>{
  const build=defaultBuild('courier');
  assert.throws(()=>new MachinePractice(build,'landing'));assert.throws(()=>new MachinePractice(build,'unknown'));
  for(const seed of [NaN,1.5,-1,2**32])assert.throws(()=>new MachinePractice(build,'sprint',seed));
  const run=new MachinePractice(build,'obstacles'),before=run.exportRun();
  assert.throws(()=>run.step(command({0:3})));assert.equal(run.exportRun(),before);
  const fwd=command({1:1});
  for(let tick=0;tick<400&&run.state.impacts===0;tick++)run.step(fwd);
  assert.ok(run.state.impacts>0);assert.equal(run.state.stage,0);
  assert.ok(run.state.machine.position[1]>16);assert.equal(run.state.machine.speed,0);
  const air=new MachinePractice(defaultBuild('tern'),'interception');
  while(air.state.phase==='running')air.step(command({6:1}));
  assert.equal(air.scorecard.phase,'ended');assert.equal(air.scorecard.shots,16);assert.equal(air.scorecard.hits,0);
  assert.equal(air.scorecard.remainingCells,0);
});

test('actual command tapes bind scorecard, pose and ordering; practice accepts only a machine build',()=>{
  const cfg=defaultBuild('courier'),run=completeCourse(cfg,'sprint',0);
  const raw=run.exportRun();
  assert.equal(completeCourse(cfg,'sprint',0).exportRun(),raw);
  for(const alter of [r=>r.scorecard.ticks++,r=>r.result.machine.position[0]++,r=>r.commands.pop(),r=>r.rules='seclusion.free-city.v1',r=>r.extra=0]){
    const record=JSON.parse(raw);alter(record);assert.throws(()=>verifyPractice(JSON.stringify(record)));
  }
  assert.throws(()=>verifyPractice(' '.repeat(180001)));
  assert.throws(()=>new MachinePractice({...cfg,credits:1000},'sprint'));
  assert.equal(Object.isFrozen(run.state.machine.position),true);
  const alternate=completeCourse(defaultBuild('dray'),'sprint',0).scorecard;
  assert.equal(alternate.seed,run.scorecard.seed);assert.equal(alternate.course,run.scorecard.course);
  assert.notEqual(alternate.ticks,run.scorecard.ticks);
});
