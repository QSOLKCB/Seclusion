import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,MACHINE_RULES,restoreRun} from '../src/city/state.js';
import {initialSorties,advanceSortie} from '../src/machines/sorties.js';
import {boardCar,walkTo} from '../src/lab/free-city-fixtures.js';
import {machinesReady} from '../src/lab/machine-fixtures.js';
import {C} from '../src/lab/fixture.js';

for(const kind of ['road','air']){
 test('mounted '+kind+' fire, return damage, defeat and historical replay',()=>{
  const air=kind==='air',asset=air?'aircraft':'vehicle';
  const run=air?Seclusion.continueMachines(machinesReady('air')):new Seclusion(2096,MACHINE_RULES);
  if(air){
   walkTo(run,[2.6,-23.4]);run.step(C.use);
   while(run.state.aircraft.altitude<10)run.step(C.up);
  }else boardCar(run);
  assert.equal(run.state.mode,air?'air':'street');
  const before=run.state;
  for(let i=0;i<30&&run.state.sorties[kind].hp===3;i++)run.step(C.fire);
  assert.ok(run.state.sorties[kind].hp<3);
  for(let i=0;i<64;i++)run.step(C.idle);
  assert.ok(run.state[asset].hull<before[asset].hull);
  for(let i=0;i<80&&run.state.sorties[kind].hp;i++)run.step(C.fire);
  assert.equal(run.state.sorties[kind].hp,0);
  const {hull}=run.state[asset];
  for(let i=0;i<100;i++)run.step(C.idle);
  assert.equal(run.state[asset].hull,hull);
  assert.ok(run.state.weapon.shots>before.weapon.shots);
  assert.equal(run.state.weapon.shots+run.state.weapon.mag+run.state.weapon.reserve,
   before.weapon.shots+before.weapon.mag+before.weapon.reserve);
  assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
 },30000);
}
test('mounted target behind a solid retains its health and stays dormant',()=>{
 const before=initialSorties(),wall={min:[-2,0,16],max:[2,4,17]};
 const result=advanceSortie(before,'road',[0,1.59,19],{yaw:0,pitch:0,damage:1},{boxes:[wall]});
 assert.equal(result.sorties,before);assert.equal(result.damage,0);
});
