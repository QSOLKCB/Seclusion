import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {FRAMES,SLOTS,options,admitBuild,buildId,defaultBuild,machineStats,initialMachines,
  machineCapacity,machineQuote,reduceMachineAction,assertMachines,MACHINE_ACTION_FORMAT} from '../src/machines/domain.js';
import {fundedGarage,boardCar,driveTo,visit} from '../src/lab/free-city-fixtures.js';
import {C} from '../src/lab/fixture.js';
import {CAPACITY} from '../src/underworld/economy.js';

const garage = fundedGarage();
const remote = garage.state;
boardCar(garage);
driveTo(garage,[0,24]);
const occupied = garage.state;
garage.step(C.use);
visit(garage,'garage09');
const parked = garage.state;
visit(garage,'vtol-market');
const hangar = garage.state;
const context = garage.cityContext;
const stateAt = s => ({...s, machines: initialMachines()});
function proposal(s,op,build,extra={}) {
  const quote=machineQuote(s,op,build);
  return reduceMachineAction(s,{format:MACHINE_ACTION_FORMAT,seq:s.machines.nextSequence,op,build,
    expectedTotal:quote.ok?quote.total:0,...extra},context);
}
const next=(s,op,build)=>{
  const q=proposal(s,op,build);
  assert.equal(q.ok,true,q.reason);
  assertMachines(q.state);
  return q.state;
};
const body=defaultBuild('dray'), fit=admitBuild({...body,hull:'plated',cargo:'rack',power:'torque',paint:'flare'});
const stock=defaultBuild('courier');

test('each catalogue build is admitted from owned canonical data and has equivalent replay serialization',()=>{
  let count=0;
  function enumerate(id,spec,index){
    if(index<SLOTS.length){
      const slot=SLOTS[index];for(const choice of options(id,slot))enumerate(id,{...spec,[slot]:choice},index+1);
    }else{
      const config=admitBuild(spec),round=admitBuild(JSON.parse(JSON.stringify(config)));
      assert.equal(buildId(config),buildId(round));assert.deepEqual(machineStats(config),machineStats(round));
      assert.ok(Object.isFrozen(config)); assert.ok(Object.isFrozen(machineStats(config)));
      assert.ok(Object.values(machineStats(config)).every(Number.isFinite));count++;
    }
  }
  for(const frame of FRAMES)enumerate(frame.id,defaultBuild(frame.id),0);
  assert.equal(count,576);
  assert.throws(()=>admitBuild({...body,power:'vector'}),/Incompatible/);
  assert.throws(()=>admitBuild({...body,power:'torque',wing:1}),TypeError);
  assert.throws(()=>admitBuild({...body,paint:'toString'}),TypeError);
  let reads=0;const raw={...body};Object.defineProperty(raw,'paint',{get(){reads++;return 'jade';}});
  assert.throws(()=>admitBuild(raw),TypeError);assert.equal(reads,0);
});

test('public predecessor, no remote swaps, stored refits and local campaign credit conservation',()=>{
  const r=stateAt(remote),bought=next(r,'buy',body);
  assert.equal(bought.credits,r.credits-75);
  assert.equal(bought.vehicle,r.vehicle);
  const tuned=next(bought,'refit',fit);
  assert.equal(tuned.machines.assets.dray.equipped.cargo,'standard');
  assert.equal(proposal(tuned,'equip',fit).ok,false);
  const s=stateAt(parked),purchased=next(next(s,'buy',body),'refit',fit);
  const selected=next(purchased,'equip',fit);
  assert.equal(selected.vehicle.position,s.vehicle.position);
  assert.equal(selected.vehicle.driver,null);
  assert.equal(selected.vehicle.id,'works-dray-01');
  assert.equal(selected.vehicle.hull,100);assert.equal(selected.machines.assets.dray.storedHull,null);
  assert.equal(selected.machines.assets.courier.storedHull,s.vehicle.hull);
  assert.equal(machineCapacity(selected),CAPACITY(s.economy)+2);
  assert.equal(proposal(selected,'sell',fit).ok,false);
  const restored=next(selected,'equip',stock);
  assert.deepEqual(restored.vehicle,s.vehicle);
  const sold=next(restored,'sell',body);
  assert.equal(sold.credits,s.credits-75-machineStats(fit).refitPrice+37);
  assert.equal(sold.credits,sold.economy.earned-sold.economy.spent);
  assert.equal(proposal(sold,'sell',body).ok,false);
  assert.equal(proposal(sold,'sell',stock).ok,false);
  for (const req of [{op:'buy',expectedTotal:74}, {op:'buy',seq:0}])
    assert.equal(proposal(sold,req.op,body,req).ok,false);
});

test('hangar exchange preserves aerial survey and parking and inaccessible/piloted conditions reject',()=>{
  const s=stateAt(hangar),tern=defaultBuild('tern'),original=defaultBuild('shuttle');
  const owned=next(s,'buy',tern),equipped=next(owned,'equip',tern);
  assert.equal(equipped.aircraft.id,'tern-01');
  assert.deepEqual(equipped.aircraft.position,s.aircraft.position);
  assert.equal(equipped.aircraft.mission,s.aircraft.mission);
  assert.equal(equipped.aircraft.altitude,s.aircraft.altitude);
  assert.equal(equipped.vehicle,s.vehicle); assert.equal(equipped.aircraft.pilot,null);
  assert.deepEqual(next(equipped,'equip',original).aircraft,s.aircraft);
  const onRoad=stateAt(parked),driving=stateAt(occupied);
  assert.equal(proposal(onRoad,'buy',tern).ok,false);
  assert.equal(proposal(driving,'buy',body).ok,false);
  assert.equal(proposal(s,'buy',body).ok,false);
});

test('full cargo, insufficient credits and faulted owner scenarios retain the accepted checkpoint',()=>{
  const s=stateAt(parked);
  const selected=next(next(next(s,'buy',body),'refit',fit),'equip',fit);
  // Explicit boundary fixture for an expanded hold; a normal game never mutates this predecessor.
  const full={...selected,freeCity:{...selected.freeCity,goods:{...selected.freeCity.goods,alloy:machineCapacity(selected)}}};
  const snapshot=JSON.stringify(full);
  assert.equal(proposal(full,'equip',stock).ok,false);
  assert.equal(JSON.stringify(full),snapshot);
  assert.equal(proposal({...s,credits:0},'buy',body).ok,false);
  assert.equal(proposal({...s,phase:'dead'},'buy',body).ok,false);
  const damaged={...selected,vehicle:{...selected.vehicle,hull:60}};
  const reserved=next(damaged,'equip',stock);
  assert.equal(reserved.machines.assets.dray.storedHull,60);
  const repaired=next(reserved,'repair',body);
  assert.equal(repaired.machines.assets.dray.storedHull,100);
  assert.equal(repaired.economy.repairs,reserved.economy.repairs+1);
  assert.equal(repaired.credits,reserved.credits-machineQuote(reserved,'repair',body).total);
  assert.throws(()=>assertMachines({...reserved,vehicle:{...reserved.vehicle,id:'works-dray-01'}}));
});
