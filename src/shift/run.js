// SPDX-License-Identifier: Apache-2.0
import {stepRoad} from '../city/road.js';
import {invariant} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {createCity} from './world.js';
import {populate,stepTraffic,checkTraffic} from './traffic.js';

const RULES='seclusion.shift.v1', CONTENT='stillwater-roads.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
export const MAX_TICKS=30*60*60;
const profile={maxSpeed:42,acceleration:.44,braking:1.1,turn:.036,impactScale:.09};
const codes='0123456789abcdefghijklmnopqrstuvwxyz';

// FNV-1a over the recording's canonical ASCII JSON detects accidental changes.
// It grants no trust. Restore still replays and compares the complete record.
function checksum(value) {
  const text=JSON.stringify(value);
  let hash=2166136261;
  for (let i=0; i<text.length; i++) hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}

// A fixed alphabet stores one of 3 × 3 × 2 × 2 admitted commands per tick.
function encode(input) {
  if (!input || Object.getPrototypeOf(input)!==Object.prototype || Reflect.ownKeys(input).length!==4)
    throw TypeError('Expected throttle, steering, brake and fire');
  const read=k=>Object.getOwnPropertyDescriptor(input,k)?.value;
  const forward=read('forward'), steer=read('steer'), brake=read('brake'), fire=read('fire');
  if (![-1,0,1].includes(forward) || ![-1,0,1].includes(steer) ||
      typeof brake!=='boolean' || typeof fire!=='boolean') throw RangeError('Invalid driving command');
  return forward+1 + 3*(steer+1) + 9*Number(brake) + 18*Number(fire);
}

function fare(s,world) {
  const stop=world.stops[s.target].position, p=s.vehicle.position;
  if (Math.hypot(p[0]-stop[0],p[1]-stop[1])>15 || !world.clearGround(p,stop,0)) return;
  if (s.carrying) {
    s.fares++;
    s.vehicle.hull=Math.min(100,s.vehicle.hull+30);
  }
  s.effects.push({kind:s.carrying?'delivery':'pickup',position:stop,tick:s.tick});
  s.carrying=!s.carrying;
  s.target=(s.target+1)%world.stops.length;
}

function commit(s,world,previous=null) {
  const v=s.vehicle;
  invariant(s.tick===(previous ? previous.tick+1 : 0) && s.tick<=MAX_TICKS &&
    s.phase===(!v.hull?'wrecked':s.tick===MAX_TICKS?'complete':'running'),
    'SHIFT-TICK','Invalid shift transition');
  invariant(v.position.every(Number.isFinite) && Number.isFinite(v.yaw) &&
    v.speed>=-3 && v.speed<=profile.maxSpeed && Number.isInteger(v.hull) && v.hull>=0 && v.hull<=100 &&
    world.clearGround(v.position,v.position,2),'SHIFT-CAR','Invalid cab pose or hull');
  invariant(s.target===(s.fares*2 + Number(s.carrying))%world.stops.length &&
    s.credits===s.fares*150 + s.hits*5 + s.kills*25 && s.hits<=s.shots &&
    (!previous || s.fares===previous.fares+Number(previous.carrying && !s.carrying)),
    'SHIFT-LEDGER','Fare or payout mismatch');
  checkTraffic(s,previous);
  Object.freeze(v.position);
  Object.freeze(v);
  s.effects.forEach(Object.freeze);
  Object.freeze(s.effects);
  return Object.freeze(s);
}

function advance(previous,world,command) {
  const tick=previous.tick+1, forward=command%3-1, steer=Math.floor(command/3)%3-1;
  const brake=Math.floor(command/9)%2===1, fire=command>=18;
  const car=previous.vehicle;
  // Allow a tight turn away from a wall, even from a standing start.
  const pivot=steer && Math.abs(car.speed)<1;
  const start=pivot ? {...car,yaw:math.wrap(car.yaw-steer*.034)} : car;
  const {vehicle,notice}=stepRoad(start,{forward,steer:pivot?0:steer,brake:brake || forward<0 && car.speed>0},
    (a,b)=>world.clearGround(a,b,2),math,profile);
  const s={...previous,tick,vehicle,actors:previous.actors.slice(),
    effects:previous.effects.filter(e=>tick-e.tick<30)};
  if (s.vulnerable===null && (vehicle.speed || fire)) s.vulnerable=tick+180;
  if (notice==='impact' && car.speed) s.effects.push({kind:'impact',position:car.position,tick});
  stepTraffic(s,world,car.position,fire);
  if (vehicle.hull) fare(s,world);
  else vehicle.speed=0;
  s.credits=s.fares*150+s.hits*5+s.kills*25;
  s.phase=!vehicle.hull?'wrecked':tick===MAX_TICKS?'complete':'running';
  return commit(s,world,previous);
}

export class Shift {
  #world;
  #state;
  #initial;
  #history='';
  #fault=null;

  constructor(seed=2096) {
    this.#world=createCity(seed);
    const vehicle={position:this.#world.spawn,yaw:0,speed:0,hull:100};
    const s={tick:0,phase:'running',rng:seed,serial:0,vehicle,actors:[],effects:[],
      vulnerable:null,nextPulse:0,shots:0,hits:0,kills:0,credits:0,fares:0,carrying:false,target:0};
    populate(s,this.#world);
    this.#state=commit(s,this.#world);
    this.#initial=checksum(this.#state);
  }
  get world() { return this.#world; }
  get state() { return this.#state; }
  get fault() { return this.#fault; }

  step(input) { return this.#step(encode(input)); }
  #step(command) {
    if (this.#fault) throw this.#fault;
    if (this.#state.phase!=='running') throw Error('Shift ended');
    try {
      const next=advance(this.#state,this.#world,command);
      this.#history+=codes[command];
      this.#state=next;
      return next;
    } catch (error) {
      this.#fault=error;
      throw error;
    }
  }

  export() {
    const data={rules:RULES,content:CONTENT,engine:ENGINE,seed:this.#world.seed,initial:this.#initial,
      commands:this.#history,result:this.#state};
    return JSON.stringify({...data,checksum:checksum(data)});
  }

  static *#replay(text) {
    if (typeof text!=='string' || text.length>MAX_TICKS+32768) throw RangeError('Shift save size exceeded');
    const data=JSON.parse(text);
    if (data?.rules!==RULES || data.content!==CONTENT || data.engine!==ENGINE || !Number.isInteger(data.seed) ||
        data.seed<0 || data.seed>0xffffffff ||
        typeof data.commands!=='string' || data.commands.length>MAX_TICKS ||
        /[^0-9a-z]/.test(data.commands) || data.commands.length!==data.result?.tick)
      throw TypeError('Invalid shift recording');
    const shift=new Shift(data.seed);
    if (data.initial!==shift.#initial) throw Error('Shift start mismatch');
    for (const c of data.commands) {
      shift.#step(codes.indexOf(c));
      if (shift.state.tick%120===0) yield;
    }
    // Only replayed state is returned. Reject extra fields and changed results.
    if (shift.export()!==text) throw Error('Shift replay mismatch');
    return shift;
  }

  static restore(text) {
    const replay=Shift.#replay(text);
    let step=replay.next();
    while (!step.done) step=replay.next();
    return step.value;
  }

  // Yield between bounded batches during browser loads. No candidate is
  // exposed for display, gameplay or storage until full replay succeeds.
  static async restoreAsync(text) {
    const replay=Shift.#replay(text);
    let step=replay.next();
    while (!step.done) {
      await new Promise(resolve=>setTimeout(resolve,0));
      step=replay.next();
    }
    return step.value;
  }
}
