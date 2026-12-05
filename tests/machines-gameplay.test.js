import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,restoreRun,MACHINE_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave,MACHINE_SLOT,FREE_CITY_SLOT} from '../src/city/save.js';
import {machinesReady,runMachineLifecycle,workshopRequest,machinePurchase} from '../src/lab/machine-fixtures.js';
import {defaultBuild,machineCapacity,admitBuild,assertMachines} from '../src/machines/domain.js';

import {CITY_ACTION_FORMAT,cargoUnits} from '../src/free-city/domain.js';

for (const [kind,faction] of [['road','guild'],['air','circuit']]) {
  test('public Machine Garage '+kind+' lifecycle preserves the '+faction+' campaign and restores the full v7 save',()=>{
    const predecessor = machinesReady(kind,faction);
    const original = predecessor.exportRun(),run = Seclusion.continueMachines(predecessor);
    assert.equal(run.edition,MACHINE_RULES);
    assert.equal(run.state.credits,predecessor.state.credits);
    assert.equal(run.state.story.ending,faction);
    const observations=runMachineLifecycle(run,kind);
    assert.ok(observations.brakingTicks>0 && observations.distance>0);
    assert.equal(original,predecessor.exportRun());
    assert.deepEqual(run.state.freeCity.contracts,predecessor.state.freeCity.contracts);
    assert.deepEqual(run.state.inventory,predecessor.state.inventory);
    assert.deepEqual(run.state.gear,predecessor.state.gear);
    assert.equal(JSON.parse(encodeSave(run)).version,7);
    assert.notEqual(MACHINE_SLOT,FREE_CITY_SLOT);
    assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
    assert.equal(decodeSave(encodeSave(run)).exportRun(),run.exportRun());
    const replay=JSON.parse(run.exportRun());
    replay.result.credits++;
    assert.throws(()=>restoreRun(JSON.stringify(replay)));
  },30000);
}
test('unknown machine configuration, unavailable station and changed price preserve the accepted v7 record',()=>{
  const run=Seclusion.continueMachines(machinesReady('road'));
  const before=run.exportRun(), frame=defaultBuild('dray'),request=workshopRequest(run,'buy',frame);
  assert.throws(()=>run.machineAction({...request,build:{...frame,handling:'impossible'}}));
  assert.equal(run.machineAction({...request,expectedTotal:0}).ok,false);
  assert.equal(run.machineAction(workshopRequest(run,'buy',defaultBuild('tern'))).ok,false);
  assert.equal(run.exportRun(),before);
},10000);

test('purchased cargo uses the same stock and wallet and prevents a loaded machine downgrade across continuation',()=>{
  const run=Seclusion.continueMachines(machinesReady('road'));
  const dray=defaultBuild('dray'), rack=admitBuild({...dray,cargo:'rack'});
  machinePurchase(run,'buy',dray);
  machinePurchase(run,'refit',rack);
  machinePurchase(run,'equip',rack);
  const from=run.state, siteId='garage09',commodityId='alloy';
  const quantity=machineCapacity(from)-cargoUnits(from);
  assert.ok(quantity>=2);
  const quote=run.quote(siteId,commodityId,quantity,'buy');
  assert.ok(quote.ok,quote.reason);
  assert.equal(run.cityAction({format:CITY_ACTION_FORMAT,seq:from.freeCity.nextSequence,
    op:'buy',siteId,commodityId,quantity,expectedTotal:quote.total}).ok,true);
  const loaded=run.state;
  assert.equal(loaded.credits,from.credits-quote.total);
  assert.equal(loaded.freeCity.stocks[siteId][commodityId],from.freeCity.stocks[siteId][commodityId]-quantity);
  assert.equal(cargoUnits(loaded),machineCapacity(loaded));
  const rejected=workshopRequest(run,'equip',defaultBuild('courier'));
  assert.equal(run.machineAction(rejected).ok,false);
  assert.equal(run.state,loaded);
  const continued=Seclusion.continueMachines(decodeSave(encodeSave(run)));
  assert.deepEqual(continued.state.machines,loaded.machines);
  assert.deepEqual(continued.state.freeCity.goods,loaded.freeCity.goods);
  assert.equal(continued.machineAction(rejected).ok,false);
  assert.throws(()=>Seclusion.continueFreeCity(continued));
  assert.equal(decodeSave(encodeSave(continued)).exportRun(),continued.exportRun());
  const bad=JSON.parse(continued.exportRun());
  bad.anchor.result.machines.active.road='courier';
  assert.throws(()=>restoreRun(JSON.stringify(bad)));
  assert.throws(()=>assertMachines({...loaded,vehicle:{...loaded.vehicle,id:'invalid'}}),/INV-GAR-003/);
},20000);
