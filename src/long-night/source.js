// SPDX-License-Identifier: Apache-2.0
import {decodeSave,encodeSave,FREE_CITY_SAVE_LIMIT,SAVE_FORMAT} from '../city/save.js';
import {restoreRun,RULES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES} from '../city/state.js';
import {initialGear} from '../armoury/equipment.js';
import {initialMachines,machineCapacity} from '../machines/domain.js';
import {cargoUnits} from '../free-city/domain.js';
import {readDocument} from '../foundry/chapter-data.js';

const editions=[RULES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES];
export const byteLength=text=>new TextEncoder().encode(text).length;
export async function digest(text) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export function frozen(value) {
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const next of Object.values(value))frozen(next);
    Object.freeze(value);
  }
  return value;
}
export function requireNightDeparture(s) {
  if(!['running','complete','checkpoint','timeout'].includes(s.phase)||s.finale!=='resolved'||
      !['guild','circuit'].includes(s.story.ending)||s.health<=0||s.aircraft.hull<=0)
    throw Error('Resolve the original Northern Exchange finale with a surviving courier and aircraft.');
}
export async function sourceAnchor(text) {
  const input=readDocument(text,FREE_CITY_SAVE_LIMIT),save=input?.format===SAVE_FORMAT;
  if(!save&&!editions.includes(input?.rules))throw Error('Choose an official completed city replay or save.');
  const source=save?decodeSave(text):restoreRun(text),s=source.state;
  if(s.genesis)throw Error('Genesis world progress cannot depart for Long Night yet. Keep this save; load a completed historical city or Playability save for that campaign.');
  requireNightDeparture(s);
  const record=JSON.parse(encodeSave(source)),canonical=JSON.stringify(record);
  const gear=s.gear??initialGear(),machines=s.machines??initialMachines();
  const loadout={road:machines.assets[machines.active.road].equipped,air:machines.assets[machines.active.air].equipped,equipment:gear.equipped};
  return frozen({id:await digest(canonical),version:record.version,document:record,faction:s.story.ending,startTick:s.tick,
    carry:{credits:s.credits,health:s.health,roadHull:s.vehicle.hull,airHull:s.aircraft.hull,weapon:s.weapon,gear,...(s.playability?{mounted:s.playability.mounted}:{})},
    earned:s.economy.earned,spent:s.economy.spent,economy:s.economy,loadout,machines,
    inventory:s.inventory,goods:s.freeCity?.goods??{},sealedCargo:s.freeCity?.sealedCargo??[],
    occupied:cargoUnits(s),capacity:machineCapacity(s),sourceMode:s.mode});
}
