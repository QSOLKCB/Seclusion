import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {completedCampaign,prepareCity,accept,walkTo,kill} from '../src/lab/free-city-fixtures.js';
import {CityInstruments} from '../src/city/presentation.js';
import {planTick} from '../src/music/events.js';
import {C} from '../src/lab/fixture.js';

test('new encounter hits and contract activation produce bounded feedback from actual state deltas',()=>{
 const run=prepareCity(completedCampaign()),instrument=new CityInstruments({getContext:()=>null}),observed=[],step=run.step.bind(run);
 run.step=c=>{const before=run.state,after=step(c);instrument.observe(before,after,false);observed.push(planTick(before,after));return after;};
 accept(run,'recovery');assert.ok(observed.some(o=>o.effects.includes('mission')));
 walkTo(run,[-10,50]);kill(run,'recovery-guard');
 assert.ok(observed.some(o=>o.effects.includes('hit')));assert.equal(instrument.hit,run.state.tick);
 const size=observed.length;for(let i=0;i<100;i++)run.step(C.idle);
 assert.ok(observed.slice(size).every(o=>!o.effects.includes('hit')));assert.equal(run.state.encounters[0].hp,0);
 assert.equal(run.fault,null);
},10000);
