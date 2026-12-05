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

test('a fatal road collision cancels fire on impact and while disabled, including verified old recordings',()=>{
 const oldContent='free-city.machine-garage.sorties.v1';
 const old=new Seclusion(2096,MACHINE_RULES,oldContent),run=new Seclusion(2096,MACHINE_RULES);
 boardCar(run);boardCar(old);
 const fireForward=[...C.forward];fireForward[6]=1;
 for(let impact=0;impact<8&&run.state.vehicle.hull;impact++){
  for(let t=0;t<500;t++){
   // Fire only on the fatal impact, with a full magazine and no cooldown.
   const fatal=run.state.vehicle.hull<=2&&run.state.vehicle.speed>7&&run.state.position[1]<-24.65;
   const c=fatal?fireForward:C.forward;
   run.step(c);old.step(c);
   if(run.state.notice==='impact')break;
  }
  for(let t=0;t<85&&run.state.vehicle.hull;t++){run.step(C.back);old.step(C.back);}
 }
 assert.equal(run.state.vehicle.hull,0);
 assert.equal(old.state.weapon.shots,1);
 assert.equal(run.state.weapon.shots,0);
 const mag=run.state.weapon.mag;
 for(let i=0;i<60;i++)run.step(C.fire);
 assert.equal(run.state.weapon.mag,mag);
 assert.equal(restoreRun(old.exportRun()).exportRun(),old.exportRun());
 assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
 const continued=Seclusion.continueMachines(old);
 continued.step(C.fire);
 assert.equal(continued.state.weapon.shots,old.state.weapon.shots);
 assert.throws(()=>Seclusion.continueMachines(continued,oldContent),/downgrade/);
});

test('a signal drone stops targeting the destroyed machine',()=>{
 const run=new Seclusion(2096,MACHINE_RULES);
 boardCar(run);run.step(C.fire);
 assert.ok(run.state.sorties.road.hp<3);
 for(let tick=0;tick<2000&&run.state.vehicle.hull;tick++)run.step(C.idle);
 assert.equal(run.state.vehicle.hull,0);
 const {sorties,weapon}=run.state;
 for(let tick=0;tick<100;tick++)run.step(C.fire);
 assert.deepEqual(run.state.sorties,sorties);
 assert.equal(run.state.weapon.shots,weapon.shots);
});
