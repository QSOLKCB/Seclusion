// SPDX-License-Identifier: Apache-2.0
import {stepRoad} from '../city/road.js';
import {invariant} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {AIM_LIMIT} from './aim.js';
import {createCity} from './world.js';
import {ACTIONS,startNight,checkNight,meter,transact} from './fares.js';
import {populate,stepTraffic,checkTraffic} from './traffic.js';

const RULES='seclusion.shift.v1', CONTENT='stillwater-roads.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
const AIM_RULES='seclusion.shift.v2', NIGHT='seclusion.shift.v3', AFTERGLOW='seclusion.shift.v4';
const metered=rules=>rules===NIGHT || rules===AFTERGLOW;
export const MAX_ACTIONS=4096;
// A tow requires a breakdown after the last recovery. A driver is protected
// from traffic for 180 ticks and wall impacts alone take over 100 ticks to
// drain a full hull. Keep tow tokens independent of dispatch changes.
const TOW_LIMIT=1080;
export const MAX_TICKS=30*60*60;
const RECORD_OVERHEAD=32768;
export const MAX_RECORDING_BYTES=4*MAX_TICKS+RECORD_OVERHEAD;
export const IMPORT_LIMIT=MAX_RECORDING_BYTES+(MAX_ACTIONS+TOW_LIMIT)*2;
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

function admit(input) {
  if (!input || Object.getPrototypeOf(input)!==Object.prototype ||
      Reflect.ownKeys(input).length!==(Object.hasOwn(input,'aim') ? 5 : 4))
    throw TypeError('Expected throttle, steering, brake and fire');
  const read=k=>Object.getOwnPropertyDescriptor(input,k)?.value;
  const forward=read('forward'), steer=read('steer'), brake=read('brake'), fire=read('fire');
  const aim=read('aim');
  if (![-1,0,1].includes(forward) || ![-1,0,1].includes(steer) ||
      typeof brake!=='boolean' || typeof fire!=='boolean') throw RangeError('Invalid driving command');
  if (Object.hasOwn(input,'aim') && (!fire || !Number.isInteger(aim) || Math.abs(aim)>AIM_LIMIT))
    throw RangeError('Invalid aimed fire command');
  const command=forward+1 + 3*(steer+1) + 9*Number(brake) + 18*Number(fire);
  return {command,aim:aim===0 ? 0 : aim};
}

// Each ordinary tick retains its v1 byte. An explicit bearing adds a prefix
// and two biased base-36 digits, so straight ahead differs from auto-aim.
function encode(command,aim) {
  if (aim===undefined) return codes[command];
  return '~'+codes[command]+(aim+AIM_LIMIT).toString(36).padStart(2,'0');
}

// Validate the complete stream and its decoded tick count before simulation.
function decode({rules,commands,result}) {
  const night=metered(rules), extended=rules===AIM_RULES, ticks=result?.tick;
  if (typeof commands!=='string' || !Number.isInteger(ticks) || ticks<0 || ticks>MAX_TICKS ||
      commands.length<ticks || commands.length>(night?4*ticks+2*(MAX_ACTIONS+TOW_LIMIT):ticks*(extended?4:1)) ||
      (!night && extended!==commands.includes('~'))) throw TypeError('Invalid shift history');
  const steps=[];
  let actions=0,tows=0;
  for (let i=0; i<commands.length;) {
    if(night && commands[i]==='!'){
      const action=ACTIONS[codes.indexOf(commands[i+1])];
      if(!action || (action==='tow'?++tows>TOW_LIMIT:++actions>MAX_ACTIONS))throw TypeError('Invalid shift transaction');
      steps.push({action});i+=2;
      continue;
    }
    const manual=commands[i]==='~';
    if (manual) i++;
    const command=codes.indexOf(commands[i++]);
    if (command<0 || steps.length-actions-tows>=ticks) throw TypeError('Invalid shift command');
    let aim;
    if (manual) {
      const high=codes.indexOf(commands[i++]), low=codes.indexOf(commands[i++]);
      aim=high*36+low-AIM_LIMIT;
      if (command<18 || high<0 || low<0 || aim>AIM_LIMIT)
        throw TypeError('Invalid aimed fire recording');
    }
    steps.push({command,aim});
  }
  if (steps.length-actions-tows!==ticks) throw TypeError('Shift tick count mismatch');
  return steps;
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

function phase(s) {
  if(!s.vehicle.hull)return s.offers && s.tick<MAX_TICKS?'stranded':'wrecked';
  return s.tick===MAX_TICKS?'complete':'running';
}

function commit(s,world,previous=null,action=null) {
  const v=s.vehicle;
  invariant(s.tick===(previous ? previous.tick+Number(!action) : 0) && s.tick<=MAX_TICKS &&
    s.phase===phase(s),
    'SHIFT-TICK','Invalid shift transition');
  invariant(v.position.every(Number.isFinite) && Number.isFinite(v.yaw) &&
    v.speed>=-3 && v.speed<=(s.parts?.includes('motor')?50:profile.maxSpeed) && Number.isInteger(v.hull) && v.hull>=0 && v.hull<=100 &&
    world.clearGround(v.position,v.position,2),'SHIFT-CAR','Invalid cab pose or hull');
  if(s.offers)checkNight(s,world,previous,action);
  else invariant(s.target===(s.fares*2 + Number(s.carrying))%world.stops.length &&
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

function advance(previous,world,command,aim) {
  const tick=previous.tick+1, forward=command%3-1, steer=Math.floor(command/3)%3-1;
  const brake=Math.floor(command/9)%2===1, fire=command>=18;
  const car=previous.vehicle;
  // Allow a tight turn away from a wall, even from a standing start.
  const pivot=steer && Math.abs(car.speed)<1;
  const start=pivot ? {...car,yaw:math.wrap(car.yaw-steer*.034)} : car;
  const tuning=previous.parts?{...profile,
    ...(previous.parts.includes('motor')?{acceleration:.6,maxSpeed:50}:{}),
    ...(previous.parts.includes('brakes')?{braking:1.65}:{})}:profile;
  const {vehicle,notice}=stepRoad(start,{forward,steer:pivot?0:steer,brake:brake || forward<0 && car.speed>0},
    (a,b)=>world.clearGround(a,b,2),math,tuning);
  const s={...previous,tick,vehicle,actors:previous.actors.slice(),
    effects:previous.effects.filter(e=>tick-e.tick<(previous.offers && e.kind==='blast'?120:e.kind==='shot' && e.weapon==='comet'?72:30))};
  if (s.vulnerable===null && (vehicle.speed || fire)) s.vulnerable=tick+180;
  if (notice==='impact' && car.speed) s.effects.push({kind:'impact',position:car.position,tick});
  stepTraffic(s,world,car.position,fire,aim);
  if(s.offers){
    if(vehicle.hull)meter(s,world);
    else s.effects.push({kind:'blast',tick,model:'cab',variant:0,position:vehicle.position,yaw:vehicle.yaw,speed:car.speed});
  }else{
    if(vehicle.hull)fare(s,world);
    s.credits=s.fares*150+s.hits*5+s.kills*25;
  }
  if(!vehicle.hull)vehicle.speed=0;
  s.phase=phase(s);
  return commit(s,world,previous);
}

export class Shift {
  #world;
  #state;
  #start;
  #initial;
  #history='';
  #actions=0;
  #fault=null;

  static afterglow(seed=2096){return new Shift(seed,AFTERGLOW);}
  static night(seed=2096){return new Shift(seed,NIGHT);}

  constructor(seed=2096,edition=RULES) {
    if(edition!==RULES && !metered(edition))throw TypeError('Unknown shift edition');
    this.#world=createCity(seed);
    const vehicle={position:this.#world.spawn,yaw:0,speed:0,hull:100};
    const s={tick:0,phase:'running',rng:seed,serial:0,vehicle,actors:[],effects:[],
      vulnerable:null,nextPulse:0,shots:0,hits:0,kills:0,credits:0,fares:0,carrying:false,target:0};
    if(metered(edition))Object.assign(s,startNight(this.#world));
    if(edition===AFTERGLOW)s.afterglow=true;
    populate(s,this.#world);
    this.#state=commit(s,this.#world);
    this.#start=this.#state;
    this.#initial=checksum(this.#state);
  }
  get world() { return this.#world; }
  get state() { return this.#state; }
  get fault() { return this.#fault; }

  // The start snapshot is frozen and belongs to this exact world and edition.
  // Only an explicit new drive can discard a latched fault.
  restart(){
    if(this.#fault)throw this.#fault;
    this.#state=this.#start;
    this.#history='';
    this.#actions=0;
  }

  act(id){
    if(this.#fault)throw this.#fault;
    if(id==='tow'?this.#state.tows>=TOW_LIMIT:this.#actions>=MAX_ACTIONS)return false;
    try{
      const next=transact(this.#state,id);
      if(!next)return false;
      const accepted=commit(next,this.#world,this.#state,id);
      this.#history+='!'+codes[ACTIONS.indexOf(id)];
      if(id!=='tow')this.#actions++;
      this.#state=accepted;
      return true;
    }catch(error){
      this.#fault=error;
      throw error;
    }
  }

  step(input) { return this.#step(admit(input)); }
  #step({command,aim}) {
    if (this.#fault) throw this.#fault;
    if (this.#state.phase!=='running') throw Error('Shift ended');
    try {
      const next=advance(this.#state,this.#world,command,aim);
      this.#history+=encode(command,aim);
      this.#state=next;
      return next;
    } catch (error) {
      this.#fault=error;
      throw error;
    }
  }

  export() {
    const rules=this.#state.afterglow?AFTERGLOW:this.#state.offers?NIGHT:this.#history.includes('~') ? AIM_RULES : RULES;
    const data={rules,content:CONTENT,engine:ENGINE,seed:this.#world.seed,initial:this.#initial,
      commands:this.#history,result:this.#state};
    return JSON.stringify({...data,checksum:checksum(data)});
  }

  static *#replay(text) {
    if (typeof text!=='string' || text.length>IMPORT_LIMIT) throw RangeError('Shift save size exceeded');
    if (/[^\x20-\x7e]/.test(text)) throw TypeError('Expected an ASCII shift recording');
    const data=JSON.parse(text);
    if (!metered(data?.rules) && text.length>MAX_RECORDING_BYTES)throw RangeError('Shift save size exceeded');
    if (![RULES,AIM_RULES,NIGHT,AFTERGLOW].includes(data?.rules) || data.content!==CONTENT || data.engine!==ENGINE ||
        !Number.isInteger(data.seed) || data.seed<0 || data.seed>0xffffffff ||
        (data.rules===RULES && text.length>MAX_TICKS+RECORD_OVERHEAD))
      throw TypeError('Invalid shift recording');
    const steps=decode(data);
    const shift=new Shift(data.seed,metered(data.rules)?data.rules:RULES);
    if (data.initial!==shift.#initial) throw Error('Shift start mismatch');
    let processed=0;
    for (const step of steps) {
      if(step.action){
        if(!shift.act(step.action))throw Error('Rejected shift transaction');
      }else shift.#step(step);
      if (++processed%120===0) yield;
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
