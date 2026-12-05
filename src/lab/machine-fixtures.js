// SPDX-License-Identifier: Apache-2.0
// Ordinary campaign input and admitted workshop requests. The fixtures also
// serve the packaged Chromium route and the public-handoff endurance workload.
import {check,C} from './fixture.js';
import {boardCar,driveTo,visit,walkTo,fundedGarage} from './free-city-fixtures.js';
import {PAD_EXIT} from '../city/scene.js';
import {admitBuild,defaultBuild,machineQuote,MACHINE_ACTION_FORMAT} from '../machines/domain.js';

export const MACHINE_LIFECYCLE_WORKLOAD = 'sec-206-public-depot-handoff.v1';

export function machinesReady(kind='road', faction='guild') {
  const run = fundedGarage(faction);
  if (kind === 'road') {
    boardCar(run);
    driveTo(run,[0,24]);
    run.step(C.use);
    visit(run,'garage09');
    check(run.cityContext.canService(run.state,'garage09','car'),'Return the original parked car to Garage 09');
  } else if (kind === 'air') {
    visit(run,'vtol-market');
    check(run.cityContext.canService(run.state,'vtol-market','air'),'Start at the maintenance desk beside the landed craft');
  } else {
    throw TypeError('Expected a road or air route');
  }
  return run;
}
export function workshopRequest(run,op,build) {
  const quote = machineQuote(run.state,op,build);
  return {format:MACHINE_ACTION_FORMAT, seq:run.state.machines.nextSequence, op, build,
    expectedTotal:quote.ok ? quote.total : 0};
}
export function machinePurchase(run,op,build) {
  const request = workshopRequest(run,op,build);
  const result = run.machineAction(request);
  check(result.ok,op+' failed: '+result.reason);
  return request;
}
function expectUnchanged(run,request,label) {
  const state = run.state, text = run.exportRun();
  check(!run.machineAction(request).ok,label);
  check(state === run.state && text === run.exportRun(),label+' left the state and recording intact');
}
export function runMachineLifecycle(run,kind) {
  check(kind === 'road' || kind === 'air','Unknown lifecycle kind');
  const road = kind === 'road', before = run.state;
  const stock = defaultBuild(road ? 'dray' : 'tern');
  const build = admitBuild({...stock,paint:road ? 'flare' : 'jade',power:road ? 'torque' : 'vector',cargo:'rack',instruments:'scope'});
  const old = before.machines.active[kind], initialCredits = before.credits;
  const buy = machinePurchase(run,'buy',stock);
  expectUnchanged(run,buy,'Duplicate purchase refused');
  const refit = machinePurchase(run,'refit',build);
  machinePurchase(run,'equip',build);
  const deployed = run.state;
  check(deployed.machines.active[kind] === build.frame,'Selected vehicle installed');
  check(deployed.credits === initialCredits-buy.expectedTotal-refit.expectedTotal,'Purchase and refit charged exactly');
  if (road) boardCar(run);
  else {walkTo(run,PAD_EXIT);run.step(C.use);}
  const key = road ? 'vehicle' : 'aircraft', mode = road ? 'street' : 'air';
  const first = run.state;
  check(first.mode === mode && first[key][road ? 'driver' : 'pilot'] === first.player,'Control acquired');
  expectUnchanged(run,workshopRequest(run,'sell',stock),'Occupied sale refused');
  if (!road) for (let i=0;i<20;i++) run.step(C.up);
  const lift = run.state[key].altitude;
  const throttleTicks = road ? 38 : 9;
  for (let i=0;i<throttleTicks;i++) run.step(C.forward);
  const moving = run.state[key], moved = Math.hypot(moving.position[0]-first.position[0],moving.position[1]-first.position[1]);
  check(moving.speed>0 && moved>(road ? .8 : .1),'Travelled under machine propulsion');
  check(road || lift>first.aircraft.altitude+1,'VTOL climbed above its pad');
  let brakingTicks=0;
  while (run.state[key].speed!==0 && brakingTicks<60) {run.step(C.brake);brakingTicks++;}
  check(run.state[key].speed===0,'Machine came to a stop');
  if (!road) for (let i=0;i<20;i++) run.step(C.down);
  run.step(C.use);
  check(run.state.mode==='ground' && run.state[key][road?'driver':'pilot']===null,'Parked and exited');
  visit(run,road?'garage09':'vtol-market');
  const returnBuild = before.machines.assets[old].equipped;
  machinePurchase(run,'equip',returnBuild);
  const sale = machinePurchase(run,'sell',stock);
  expectUnchanged(run,sale,'Duplicate sale refused');
  const after = run.state;
  check(after.credits===initialCredits-buy.expectedTotal-refit.expectedTotal+sale.expectedTotal,'Sale paid exactly once');
  check(after.economy.earned-after.economy.spent===after.credits,'One balanced campaign ledger');
  check(!after.machines.assets[stock.frame] && after.machines.active[kind]===old,'Mandatory active machine preserved');
  check(after.aircraft.mission===before.aircraft.mission && after.story.ending===before.story.ending,'Survey and ending preserved');
  return {kind,instance:moving.id,frame:stock.frame,build,paid:buy.expectedTotal+refit.expectedTotal,returned:sale.expectedTotal,
    ticks:after.tick-before.tick,throttleTicks,brakingTicks,peakSpeed:moving.speed,distance:moved,
    peakAltitude:road?null:lift,rejected:{duplicatePurchase:1,occupiedSale:1,duplicateSale:1},
    peakOwned:Object.keys(deployed.machines.assets).length,peakDeployed:Object.keys(deployed.machines.active).length,
    peakBuilds:Object.values(deployed.machines.assets).reduce((n,asset)=>n+asset.builds.length,0)};
}
