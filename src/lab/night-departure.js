// SPDX-License-Identifier: Apache-2.0
import {check} from './fixture.js';
import {freeCityPlaythrough,visit,walkTo} from './free-city-fixtures.js';
import {machinePurchase} from './machine-fixtures.js';
import {admitBuild,defaultBuild} from '../machines/domain.js';
import {Seclusion} from '../city/state.js';
import {encodeSave,decodeSave} from '../city/save.js';
import {PAD_EXIT} from '../city/scene.js';

// Carry a genuinely completed original campaign, all eight Free City jobs and
// an aircraft bought, refitted and deployed at the VTOL maintenance market.
export function nightDeparture(faction) {
  const city=freeCityPlaythrough({faction}),garage=Seclusion.continueMachines(city.run);
  visit(garage,'vtol-market');
  const stock=defaultBuild('tern');
  const equipped=admitBuild({...stock,power:'vector',paint:'jade',cargo:'rack',instruments:'scope'});
  machinePurchase(garage,'buy',stock);machinePurchase(garage,'refit',equipped);machinePurchase(garage,'equip',equipped);
  const state=garage.state;
  check(state.story.ending===faction&&state.finale==='resolved','Northern Exchange ending retained');
  check(state.freeCity.contracts.every(c=>c.status==='COMPLETED'),'City contracts survived Machine Garage');
  check(state.machines.active.air==='tern'&&state.machines.assets.shuttle,'Custom aircraft and stored original');
  check(state.economy.earned-state.economy.spent===state.credits,'City and workshop ledger balances');
  return {text:encodeSave(garage),faction,jobs:city.observations,credits:state.credits,health:state.health,
    equipment:state.gear.equipped,air:equipped,ending:state.story.ending};
}

export function wreckedDeparture(text) {
  const run=decodeSave(text);
  walkTo(run,PAD_EXIT);run.step([0,0,0,0,1,0,0,0,0,0]);
  check(run.state.mode==='air','Entered deployed aircraft');
  for(let i=0;i<3000&&run.state.phase==='running';i++)run.step([0,1,0,0,0,0,0,0,-1,0]);
  check(run.state.phase==='crashed'&&run.state.aircraft.hull===0&&run.state.finale==='resolved','Legitimate failed departure');
  return encodeSave(run);
}
