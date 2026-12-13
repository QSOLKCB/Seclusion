// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {ShiftClock} from '../src/shift/clock.js';

test('Shift clock processes repeated slow frames without a false interruption or lost ticks',()=>{
  for(const frame of [10,20,100,250,500,750,1000]){
    const clock=new ShiftClock();
    let ticks=0;
    for(let now=0;now<=12000;now+=frame){
      const start=ticks;
      assert.ok(clock.advance(now,()=>ticks++));
      assert.ok(ticks-start<=60);
    }
    assert.equal(ticks,720);
  }
});

test('Shift clock bounds debt and rejects gaps or invalid time before ticking',()=>{
  const clock=new ShiftClock();
  let ticks=0;
  const step=t=>clock.advance(t,()=>ticks++);
  assert.ok(step(0));
  assert.ok(step(1500));
  assert.equal(ticks,60);
  assert.ok(step(1500));
  assert.equal(ticks,90);
  for(const t of [NaN,Infinity,-Infinity,1499,3501])assert.equal(step(t),false);
  assert.equal(ticks,90);
  clock.reset();
  assert.ok(step(8000));
  assert.equal(ticks,90);
  assert.ok(step(8100));
  assert.equal(ticks,96);
});

test('Two seconds of debt is inclusive even with a fractional frame timestamp',()=>{
  for(const offset of [0,.3,1/3,1e6+.3]){
    const clock=new ShiftClock();
    let ticks=0;
    for(const t of [0,2000,3000,3000])assert.ok(clock.advance(t+offset,()=>ticks++));
    assert.equal(ticks,180);
    assert.equal(clock.advance(5000.001+offset,()=>ticks++),false);
    assert.equal(ticks,180);
  }
});
