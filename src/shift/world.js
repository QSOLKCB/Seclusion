// SPDX-License-Identifier: Apache-2.0
import {createWorldQueries} from '../genesis/world-admission.js';
import {invariant} from '../city/invariants.js';

export const HALF = 2048;
export const BELT_WIDTH = 28;
const radius = 1504;
export const BELT = Object.freeze([[0,-radius],[radius,0],[0,radius],[-radius,0]].map(Object.freeze));
export const DISTRICTS = Object.freeze([
  'Cinder Port', 'North Grid', 'Starlight', 'Aerostat',
  'Iron Strand', 'Spindle', 'Neon Mile', 'Glass Bay',
  'Turbine Row', 'The Arcade', 'Stillwater', 'East Market',
  'Salt Flats', 'Red Switch', 'Low Orbit', 'Floodway'
]);

export function districtAt([x,z]) {
  return Math.floor((x + HALF) / 1024) + 4 * Math.floor((z + HALF) / 1024);
}

export const width = i => i % 4 === 0 ? 36 : 24;
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};

// Each pair starts near the previous drop. Trips lead out of the central
// boulevard into every quadrant. There are multiple clear approaches to each.
const fares = [
  [8,8,'Garage 09'], [8,6,'Radio Arcade'],
  [9,6,'Night Market'], [12,6,'Glass Terminal'],
  [12,5,'Bay Station'], [15,2,'Skyhook'],
  [14,2,'Relay Hotel'], [10,0,'North Observatory'],
  [9,0,'Dawn Gate'], [5,3,'Grid Hospital'],
  [4,3,'Freight Lift'], [0,1,'Dry Dock'],
  [0,2,'Smelter'], [2,5,'Breakwater'],
  [3,5,'Scrap Market'], [5,6,'Spindle Plaza'],
  [5,7,'Rail Depot'], [2,8,'Turbine Hall'],
  [2,9,'West Pier'], [0,15,'Salt Refinery'],
  [1,15,'Solar Farm'], [6,13,'Switchyard'],
  [6,12,'Red Line'], [10,16,'South Stadium'],
  [11,16,'Lunar Square'], [16,13,'Flood Barrier'],
  [16,12,'Waterworks'], [12,9,'East Bazaar'],
  [12,10,'Noise Club'], [7,11,'The Forum'],
  [7,10,'Switchback'], [8,9,'Taxi Exchange']
];

export function createCity(seed = 2096) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw RangeError('Invalid city seed');
  let random = seed;
  function pick(n) {
    random = (Math.imul(1664525, random) + 1013904223) >>> 0;
    return Math.floor(n * random / 4294967296);
  }
  const axes = [-1984,-1744,-1504,-1264,-1024,-752,-480,-240,0,240,480,752,1024,1264,1504,1744,1984]
    .map((v,i) => i % 4 && (i < 6 || i > 10) ? v + 12 * (pick(5)-2) : v);
  const stops = fares.map(([x,z,name],i) => ({position:[axes[x], i === 0 ? -65 : axes[z]], name}));
  const boxes = [];
  function lot(x,z,w,d,h,style) {
    // No building may intrude into the diagonal beltway. The range of
    // |x|+|z| over a lot differs from its centre by at most (w+d)/2.
    const clearance = Math.abs(Math.abs(x)+Math.abs(z)-radius)-(w+d)/2;
    if (style>=0 && clearance <= (BELT_WIDTH/2+4)*Math.SQRT2) return;
    boxes.push({id:boxes.length, center:[x,h/2,z], size:[w,h,d],
      min:[x-w/2,0,z-d/2], max:[x+w/2,h,z+d/2], style});
  }

  // No perimeter around the starting district. Even occupied blocks have
  // through lanes between lots. Docks and warehouses sit low, with larger
  // open yards. The centre has taller, more closely spaced towers.
  for (let j=0; j<16; j++) for (let i=0; i<16; i++) {
    const area = districtAt([(axes[i]+axes[i+1])/2,(axes[j]+axes[j+1])/2]);
    const low = [0,4,8,12,15].includes(area);
    const plaza = pick(low ? 3 : 8) === 0;
    const nx = low || plaza ? 2 : 3, nz = plaza ? 2 : 3;
    const margin = k => width(k)/2 + 6;
    const dx = (axes[i+1]-axes[i]-margin(i)-margin(i+1)+14)/nx;
    const dz = (axes[j+1]-axes[j]-margin(j)-margin(j+1)+14)/nz;
    for (let a=0; a<nx; a++) for (let b=0; b<nz; b++) {
      const edge = (i===7 && a===nx-1 || i===8 && !a) && j===7;
      if (!edge && pick(100) < (plaza ? 50 : low ? 26 : 13)) continue;
      const x = axes[i]+margin(i)+(a+.5)*dx-7;
      const z = axes[j]+margin(j)+(b+.5)*dz-7;
      const h = edge ? 12 + b*4 : low ? 8+pick(5)*4 : 12+pick(10)*4;
      const tower = !edge && !low && !plaza && pick(5)===0;
      lot(x,z,dx-14-pick(8),dz-14-pick(8),tower ? h+48+pick(68) : h,area);
    }
  }
  // A visible outer crash barrier. The outermost road is a complete circuit.
  for (const sign of [-1,1]) {
    lot(sign*(HALF-1),0,2,HALF*2,3,-1);
    lot(0,sign*(HALF-1),HALF*2,2,3,-1);
  }
  const bounds = [-HALF,-HALF,HALF,HALF];
  const {clearGround} = createWorldQueries({bounds, boxes, roads:[]});
  const spawn = [0,0];
  invariant(boxes.length<=16*16*9+4 && [spawn,...stops.map(s=>s.position)].every(p=>clearGround(p,p,2)),
    'SHIFT-CITY', 'Blocked taxi stop or oversized city');
  return freeze({seed, axes, stops, spawn, boxes, bounds, clearGround});
}
