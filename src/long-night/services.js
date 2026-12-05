// SPDX-License-Identifier: Apache-2.0
import {repairPrice} from '../underworld/economy.js';
import {stats} from '../armoury/equipment.js';
import {frozen} from './source.js';

// Admission accounts for every choice still offered to the courier, following
// faction branches with exactly the decision the linked chapter will use.
export function dispatchRequirements(chapter,carry,faction,encounters) {
  const nodes=new Map(chapter.nodes.map(n=>[n.id,n])),cache=new Map(),damage=stats(carry.gear.equipped).damage;
  const interceptors=new Set(encounters.filter(e=>e.kind==='interceptor').map(e=>e.node));
  function visit(id,decision) {
    const key=id+'/'+decision;
    if(cache.has(key))return cache.get(key);
    const n=nodes.get(id);
    let tail={rounds:0,road:false,air:false};
    if(n.op==='choice'){
      const a=visit(n.guild,'guild'),b=visit(n.circuit,'circuit');
      tail={rounds:Math.max(a.rounds,b.rounds),road:a.road||b.road,air:a.air||b.air};
    }else if(n.op==='branch')tail=visit(decision===n.faction?n.yes:n.no,decision);
    else if(n.op!=='complete')tail=visit(n.next,decision);
    const result={rounds:tail.rounds+(n.op==='defeat'?Math.ceil(n.hits/damage):0),
      road:tail.road||n.mode==='road',air:tail.air||n.mode==='air'||n.op==='air-waypoint'||interceptors.has(n.id)};
    cache.set(key,result);
    return result;
  }
  return visit(chapter.start,faction);
}

export const SERVICES=Object.freeze(['provision','ammo','medical','road-repair','air-repair']);
export function supply(kind,carry,economy) {
  if(!SERVICES.includes(kind))throw Error('Unknown Long Night service.');
  let next={...carry},cost=0;
  if(kind==='ammo') {
    if(carry.weapon.reserve>18)throw Error('Reserve is full.');
    cost=24;next.weapon={...carry.weapon,reserve:carry.weapon.reserve+6};
  }else if(kind==='medical') {
    if(carry.health===100)throw Error('Courier already healthy.');
    cost=20;next.health=Math.min(100,carry.health+25);
  }else if(kind==='provision') {
    // Each accepted assignment owns at most one non-transferable allotment.
    // Receiving it twice or moving it to another assignment cannot increase stock.
    next.weapon={...carry.weapon,reserve:Math.max(carry.weapon.reserve,6-carry.weapon.mag)};
    next.health=Math.max(carry.health,35);
    next.roadHull=Math.max(carry.roadHull,25);next.airHull=Math.max(carry.airHull,25);
    if(next.weapon.reserve===carry.weapon.reserve&&next.health===carry.health&&next.roadHull===carry.roadHull&&next.airHull===carry.airHull)
      throw Error('Existing supplies already meet the briefing allotment.');
  }else {
    const field=kind==='road-repair'?'roadHull':'airHull';
    cost=repairPrice(economy,carry[field]);if(!cost)throw Error('Machine already repaired.');
    next[field]=100;
  }
  if(next.credits<cost){const error=new Error('Insufficient credits.');error.cost=cost;throw error;}
  next.credits-=cost;
  return {carry:frozen(next),cost};
}
