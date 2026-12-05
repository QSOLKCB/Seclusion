// SPDX-License-Identifier: Apache-2.0
// Original game-only machine configurations. All positions and movement belong
// to the city's two deployed actors. A stored machine contains no active pose.
import {fields} from '../armoury/equipment.js';
import {CAPACITY,repairPrice} from '../underworld/economy.js';
import {cargoUnits} from '../free-city/domain.js';
import {invariant} from '../city/invariants.js';

export const MACHINE_BUILD_FORMAT = 'seclusion.machine-build.v1';
export const MACHINE_ACTION_FORMAT = 'seclusion.machine-action.v1';
export const SLOTS = Object.freeze(['paint', 'power', 'handling', 'hull', 'cargo', 'instruments']);
const BUILD_FIELDS = ['format', 'frame', ...SLOTS];
const ACTION_FIELDS = ['format', 'seq', 'op', 'build', 'expectedTotal'];
const MAX_BUILDS = 12;
const MAX_OPERATIONS = 32768;

function frame(id, title, kind, instance, price, acceleration, braking, maxSpeed, turn, lift, impactScale, cargoBonus) {
  return Object.freeze({id, title, kind, instance, price, acceleration, braking, maxSpeed, turn, lift, impactScale, cargoBonus});
}
export const FRAMES = Object.freeze([
  frame('courier', 'Courier 09', 'road', 'courier-car-01', 0, .12, .5, 9, .030, 0, 1, 0),
  frame('dray', 'Works Dray', 'road', 'works-dray-01', 75, .105, .62, 8, .026, 0, .76, 1),
  frame('shuttle', 'Pad Shuttle', 'air', 'vtol-09', 0, .3, 1, 18, .035, 8, 1, 0),
  frame('tern', 'Lamplight Tern', 'air', 'tern-01', 95, .38, .82, 21, .042, 9, 1.18, 0),
]);
const catalogue = new Map(FRAMES.map(body => [body.id, body]));
const parts = {
  paint: {graphite: 0, flare: 4, jade: 4},
  power: {stock: 0, torque: 14, vector: 16},
  handling: {balanced: 0, agile: 10, stable: 8},
  hull: {standard: 0, plated: 18},
  cargo: {standard: 0, rack: 12},
  instruments: {dial: 0, scope: 6},
};
export function options(frameId, slot) {
  const body = catalogue.get(frameId);
  if (!body || !SLOTS.includes(slot)) throw new TypeError('Unknown machine frame or slot');
  if (slot === 'power') return ['stock', body.kind === 'road' ? 'torque' : 'vector'];
  return Object.keys(parts[slot]);
}
const allBuilds = new Map();
export function admitBuild(raw) {
  if (!fields(raw, BUILD_FIELDS) || raw.format !== MACHINE_BUILD_FORMAT || !catalogue.has(raw.frame)) {
    throw new TypeError('Invalid machine build');
  }
  const result = {format: MACHINE_BUILD_FORMAT, frame: raw.frame};
  for (const slot of SLOTS) {
    if (!options(raw.frame, slot).includes(raw[slot])) throw new TypeError('Incompatible machine ' + slot);
    result[slot] = raw[slot];
  }
  return Object.freeze(result);
}
export function defaultBuild(frameId) {
  if (!allBuilds.has(frameId)) {
    allBuilds.set(frameId, admitBuild({format: MACHINE_BUILD_FORMAT, frame: frameId, paint: 'graphite', power: 'stock',
      handling: 'balanced', hull: 'standard', cargo: 'standard', instruments: 'dial'}));
  }
  return allBuilds.get(frameId);
}
export function buildId(build) { return [build.frame, ...SLOTS.map(slot => build[slot])].join('/'); }
const statsCache = new WeakMap();
export function machineStats(raw) {
  if (statsCache.has(raw)) return statsCache.get(raw);
  const build = admitBuild(raw), frame = catalogue.get(build.frame);
  const power = build.power !== 'stock', plated = build.hull === 'plated', rack = build.cargo === 'rack';
  const stats = Object.freeze({
    acceleration: frame.acceleration * (power ? 1.2 : 1) * (plated ? .9 : 1),
    braking: frame.braking * (build.handling === 'stable' ? 1.2 : 1),
    maxSpeed: frame.maxSpeed + Number(power) - Number(rack),
    turn: frame.turn * (build.handling === 'agile' ? 1.25 : build.handling === 'stable' ? .9 : 1),
    lift: frame.lift * (build.power === 'vector' ? 1.2 : 1) * (rack ? .9 : 1),
    impactScale: frame.impactScale * (plated ? .7 : 1),
    cargoBonus: frame.cargoBonus + Number(rack),
    refitPrice: SLOTS.reduce((n, slot) => n + parts[slot][build[slot]], 0),
  });
  // Only immutable admitted string records are valid cache keys.
  if (Object.isFrozen(raw)) statsCache.set(raw, stats);
  return stats;
}
function asset(builds, equipped, storedHull) {
  return Object.freeze({builds: Object.freeze(builds), equipped, storedHull});
}
function stockMachine(frameId, storedHull) {
  const build = defaultBuild(frameId);
  return asset([build], build, storedHull);
}
export function initialMachines() {
  return Object.freeze({nextSequence: 0, active: Object.freeze({road: 'courier', air: 'shuttle'}),
    assets: Object.freeze({courier: stockMachine('courier', null), shuttle: stockMachine('shuttle', null)})});
}
export function machineCapacity(state) {
  const base = CAPACITY(state.economy), garage = state.machines;
  if (!garage) return base;
  return base + machineStats(garage.assets[garage.active.road].equipped).cargoBonus
    + machineStats(garage.assets[garage.active.air].equipped).cargoBonus;
}
const ops = ['buy', 'refit', 'equip', 'sell', 'repair'];
const rejected = reason => ({ok: false, reason});
function normalize(raw) {
  if (!fields(raw, ACTION_FIELDS) || raw.format !== MACHINE_ACTION_FORMAT || !ops.includes(raw.op)
      || !Number.isSafeInteger(raw.seq) || raw.seq < 0 || raw.seq >= MAX_OPERATIONS
      || !Number.isSafeInteger(raw.expectedTotal) || raw.expectedTotal < 0 || raw.expectedTotal > 10000) {
    throw new TypeError('Invalid machine transaction');
  }
  return Object.freeze({format: MACHINE_ACTION_FORMAT, seq: raw.seq, op: raw.op, build: admitBuild(raw.build), expectedTotal: raw.expectedTotal});
}
export function machineQuote(state, op, raw) {
  const build = admitBuild(raw), frame = catalogue.get(build.frame), garage = state.machines;
  if (!ops.includes(op)) throw new TypeError('Unknown machine transaction');
  if (!garage) return rejected('Enable Machine Garage first.');
  const owned = garage.assets[frame.id], active = garage.active[frame.kind] === frame.id;
  const live = frame.kind === 'road' ? state.vehicle : state.aircraft;
  if (op === 'buy') {
    if (owned) return rejected('Machine already owned.');
    if (buildId(build) !== buildId(defaultBuild(frame.id))) return rejected('Purchase the stock body before configuring it.');
    return {ok: true, total: frame.price};
  }
  if (!owned) return rejected('Purchase this machine first.');
  const known = owned.builds.some(item => buildId(item) === buildId(build));
  if (op === 'refit') {
    if (known) return rejected('Configuration already owned.');
    if (owned.builds.length >= MAX_BUILDS) return rejected('Configuration locker is full.');
    return {ok: true, total: machineStats(build).refitPrice};
  }
  if (op === 'equip') {
    if (!known) return rejected('Purchase this refit first.');
    if (active && buildId(owned.equipped) === buildId(build)) return rejected('Machine and build already deployed.');
    return {ok: true, total: 0};
  }
  const hull = active ? live.hull : owned.storedHull;
  if (op === 'sell') {
    if (!frame.price) return rejected('The campaign starting machine must be retained.');
    if (active) return rejected('Equip another machine before selling this one.');
    return {ok: true, total: Math.floor(frame.price * hull / 200)};
  }
  if (hull === 100) return rejected('Machine is undamaged.');
  return {ok: true, total: repairPrice(state.economy, hull)};
}
export function reduceMachineAction(state, raw, context) {
  const record = normalize(raw), {op, build} = record, frame = catalogue.get(build.frame);
  const garage = state.machines;
  if (!garage) return rejected('Machine Garage required.');
  if (garage.nextSequence !== record.seq) return rejected('Stale garage request.');
  if (state.mode !== 'ground' || state.phase !== 'running') return rejected('Visit the workshop on foot.');
  const road = frame.kind === 'road', site = road ? 'garage09' : 'vtol-market';
  if (!context.canReach(state, site)) return rejected(road ? 'Visit Garage 09.' : 'Visit VTOL maintenance.');
  const quote = machineQuote(state, op, build);
  if (!quote.ok) return quote;
  if (quote.total !== record.expectedTotal) return rejected('Machine quote has changed.');
  const activeId = garage.active[frame.kind], liveKey = road ? 'vehicle' : 'aircraft';
  const live = state[liveKey], active = activeId === frame.id;
  if ((op === 'equip' || active) && !context.canService(state, site, road ? 'car' : 'air')) {
    return rejected('Park the unoccupied machine at the workshop first.');
  }
  const earned = op === 'sell' ? quote.total : 0, spent = op === 'sell' ? 0 : quote.total;
  if (spent > state.credits) return rejected('Insufficient credits.');
  const assets = {...garage.assets};
  let deployed = garage.active, nextLive = live;
  const owned = assets[frame.id];
  if (op === 'buy') assets[frame.id] = stockMachine(frame.id, 100);
  if (op === 'sell') delete assets[frame.id];
  if (op === 'refit') assets[frame.id] = asset([...owned.builds, build], owned.equipped, owned.storedHull);
  if (op === 'equip') {
    if (!active) {
      const old = assets[activeId];
      assets[activeId] = asset(old.builds, old.equipped, live.hull);
      nextLive = Object.freeze({...live, id: frame.instance, hull: owned.storedHull});
      deployed = Object.freeze({...deployed, [frame.kind]: frame.id});
    }
    assets[frame.id] = asset(owned.builds, owned.builds.find(b => buildId(b) === buildId(build)), null);
  }
  if (op === 'repair') {
    if (active) nextLive = Object.freeze({...live, hull: 100});
    else assets[frame.id] = asset(owned.builds, owned.equipped, 100);
  }
  const machines = Object.freeze({nextSequence: record.seq + 1, active: deployed, assets: Object.freeze(assets)});
  const economy = Object.freeze({...state.economy, earned: state.economy.earned + earned,
    spent: state.economy.spent + spent, repairs: state.economy.repairs + Number(op === 'repair')});
  const candidate = {...state, [liveKey]: nextLive, machines, credits: state.credits + earned - spent, economy};
  if (cargoUnits(candidate) > machineCapacity(candidate)) return rejected('Unload cargo before reducing deployed capacity.');
  assertMachines(candidate);
  return {ok: true, state: candidate, record, reason: {buy: 'Machine purchased.', sell: 'Machine sold.',
    repair: 'Machine repaired.', equip: 'Machine equipped.', refit: 'Configuration purchased.'}[op]};
}
export function assertMachines(state) {
  const {machines, vehicle, aircraft, economy} = state;
  invariant(Number.isSafeInteger(machines.nextSequence) && machines.nextSequence >= 0 && machines.nextSequence <= MAX_OPERATIONS,
    'INV-GAR-001', 'Bounded machine sequence');
  invariant(machines.assets.courier && machines.assets.shuttle && Object.keys(machines.assets).every(k => catalogue.has(k)),
    'INV-GAR-002', 'Finite catalogue and starting machines retained');
  for (const [kind, live] of [['road', vehicle], ['air', aircraft]]) {
    const frame = catalogue.get(machines.active[kind]);
    invariant(frame?.kind === kind && frame.instance === live.id && machines.assets[frame.id]?.storedHull === null,
      'INV-GAR-003', 'One deployed machine of the admitted kind');
  }
  for (const [key, item] of Object.entries(machines.assets)) {
    const frame = catalogue.get(key), active = machines.active[frame.kind] === key;
    invariant(active ? item.storedHull === null : Number.isInteger(item.storedHull) && item.storedHull >= 0 && item.storedHull <= 100,
      'INV-GAR-004', 'Single owner of machine durability');
    invariant(item.builds.length > 0 && item.builds.length <= MAX_BUILDS && item.builds.every(b => b.frame === key)
      && new Set(item.builds.map(buildId)).size === item.builds.length && item.builds.includes(item.equipped),
      'INV-GAR-005', 'Unique owned builds and selected configuration');
  }
  invariant(state.credits === economy.earned - economy.spent && state.credits >= 0 && cargoUnits(state) <= machineCapacity(state),
    'INV-GAR-006', 'Shared campaign ledger and cargo');
}
