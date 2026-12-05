// SPDX-License-Identifier: Apache-2.0
import {repairPrice} from '../underworld/economy.js';
import {stats} from '../armoury/equipment.js';
import {frozen} from './source.js';

// Admission accounts for every choice still offered to the courier, following
// faction branches with exactly the decision the linked chapter will use.
export function dispatchRequirements(chapter,carry,faction,encounters,solid=false) {
  const nodes=new Map(chapter.nodes.map(n=>[n.id,n])),cache=new Map(),damage=stats(carry.gear.equipped).damage;
  const interceptors=new Set(encounters.filter(e=>e.kind==='interceptor').map(e=>e.node));
  function visit(id,decision) {
    const key=id+'/'+decision;
    if(cache.has(key))return cache.get(key);
    const n=nodes.get(id);
    let tail={rounds:0,road:false,air:false,...(solid?{mountedRounds:0}:{})};
    if(n.op==='choice'){
      const a=visit(n.guild,'guild'),b=visit(n.circuit,'circuit');
      tail={rounds:Math.max(a.rounds,b.rounds),road:a.road||b.road,air:a.air||b.air,...(solid?{mountedRounds:Math.max(a.mountedRounds,b.mountedRounds)}:{})};
    }else if(n.op==='branch')tail=visit(decision===n.faction?n.yes:n.no,decision);
    else if(n.op!=='complete')tail=visit(n.next,decision);
    const mounted=solid&&interceptors.has(n.id);
    const result={rounds:tail.rounds+(n.op==='defeat'&&!mounted?Math.ceil(n.hits/damage):0),
      ...(solid?{mountedRounds:tail.mountedRounds+(mounted?Math.ceil(n.hits/2):0)}:{}),
      road:tail.road||n.mode==='road',air:tail.air||n.mode==='air'||n.op==='air-waypoint'||interceptors.has(n.id)};
    cache.set(key,result);
    return result;
  }
  return visit(chapter.start,faction);
}

export const SERVICES=Object.freeze(['provision','ammo','medical','road-repair','air-repair']);
export function supply(kind,carry,economy,solid=false) {
  if(!SERVICES.includes(kind)&&!(solid&&kind==='mounted-ammo'))throw Error('Unknown Long Night service.');
  let next={...carry},cost=0;
  if(kind==='ammo') {
    if(carry.weapon.reserve>(solid?90:18))throw Error('Reserve is full.');
    cost=24;next.weapon={...carry.weapon,reserve:carry.weapon.reserve+6};
  }else if(kind==='mounted-ammo') {
    const eligible=Object.values(carry.mounted).filter(w=>w.reserve<=84);
    if(!eligible.length)throw Error('Mounted reserves are full.');
    cost=24*eligible.length;next.mounted=Object.fromEntries(Object.entries(carry.mounted).map(([k,w])=>[k,w.reserve<=84?{...w,reserve:w.reserve+12,granted:w.granted+12}:w]));
  }else if(kind==='medical') {
    if(carry.health===100)throw Error('Courier already healthy.');
    cost=20;next.health=Math.min(100,carry.health+25);
  }else if(kind==='provision') {
    // Each accepted assignment owns at most one non-transferable allotment.
    // Receiving it twice or moving it to another assignment cannot increase stock.
    next.weapon={...carry.weapon,reserve:Math.max(carry.weapon.reserve,6-carry.weapon.mag)};
    next.health=Math.max(carry.health,35);
    next.roadHull=Math.max(carry.roadHull,25);next.airHull=Math.max(carry.airHull,25);
    if(solid)next.mounted=Object.fromEntries(Object.entries(carry.mounted).map(([k,w])=>{
      const extra=Math.max(0,6-w.mag-w.reserve);return [k,{...w,reserve:w.reserve+extra,granted:w.granted+extra}];
    }));
    if(next.weapon.reserve===carry.weapon.reserve&&next.health===carry.health&&next.roadHull===carry.roadHull&&next.airHull===carry.airHull&&
      (!solid||['road','air'].every(k=>next.mounted[k].granted===carry.mounted[k].granted)))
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
