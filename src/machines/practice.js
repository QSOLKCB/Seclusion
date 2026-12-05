// SPDX-License-Identifier: Apache-2.0
import {admitBuild, machineStats, FRAMES} from './domain.js';
import {stepRoad} from '../city/road.js';
import {admitCityCommand} from '../city/state.js';
import {canLand, flightStep, initialAircraft} from '../city/flight.js';
import {PAD} from '../city/scene.js';
import {createSpatial, CAR_RADIUS} from '../city/spatial.js';
import {FREE_CITY_MATH} from '../free-city/math.js';
import {invariant} from '../city/invariants.js';
import {fields} from '../armoury/equipment.js';

const course = (id, kind, title, instructions) => Object.freeze({id, kind, title, instructions});
export const COURSES = Object.freeze([
  course('sprint','road','Brake line','Accelerate through the speed gate at 6 m/s or faster, then stop inside the finish circle.'),
  course('slalom','road','Switchyard slalom','Steer through the numbered gates in order. Cut speed before the tighter turns.'),
  course('obstacles','road','Freight lane','Collect all three gates in order. Steer around the stacks to protect your hull. The scorecard records each impact.'),
  course('landing','air','Vertical check','Climb above the launch pad to the flight marker, then descend and stop on the same pad.'),
  course('air-gates','air','Survey gates','Fly the numbered beacons in order at the displayed heights.'),
  course('interception','air','Signal intercept','Climb and face the moving signal at its marked height. Fire a practice pulse within 18 m. Two contacts complete the run.')
]);
const LIMIT = 3600, CELLS = 16, PARKED = Object.freeze([44,44]);
const immutablePoint = (x,z) => Object.freeze([x,z]);
const gate = (x,z,altitude=0,type='gate') => Object.freeze({x,z,altitude,type});
const obstacle = (x,z) => Object.freeze({min:Object.freeze([x-1,0,z-2]),max:Object.freeze([x+1,4,z+2])});
const RULES = 'seclusion.machine-practice.v1';

function layout(id,seed) {
  const kind = COURSES.find(c=>c.id===id).kind;
  const side = seed % 2 ? 1 : -1;
  const offset = ((seed >>> 1) % 5) - 2;
  let gates;
  let boxes = [];
  switch(id) {
    case 'sprint': gates=[gate(0,8+offset,0,'speed'),gate(0,-4+offset,0,'stop')]; break;
    case 'slalom': gates=[gate(side*3,13),gate(-side*4,1+offset),gate(side*4,-12),gate(0,-23)]; break;
    case 'obstacles':
      boxes=[obstacle(0,12),obstacle(-side*3,-3)];
      gates=[gate(side*6,12),gate(side*6,-3),gate(0,-20+offset)]; break;
    case 'landing': gates=[gate(...PAD,9+offset),gate(...PAD,1.2,'land')]; break;
    case 'air-gates': gates=[gate(5,-34,7+offset),gate(5+side*6,-43,12),gate(5,-53,8)]; break;
    case 'interception': gates=[gate(5,-39,8+offset,'target'),gate(5+side*4,-51,12,'target')]; break;
  }
  return Object.freeze({kind,gates:Object.freeze(gates),boxes:Object.freeze(boxes)});
}

function marker(track,index,tick,seed) {
  const g=track.gates[index];
  if(!g||g.type!=='target') return g;
  const sweep=1-Math.abs(((tick+(seed%120))%120)-60)/30;
  return gate(g.x+1.5*sweep,g.z,g.altitude,g.type);
}

export class MachinePractice {
  #commands=[]; #fault=null; #state; #spatial; #spec; #build; #course; #seed; #track;
  constructor(build,courseId,seed=2096) {
    this.#build=admitBuild(build);
    const info=COURSES.find(c=>c.id===courseId);
    if(!info||FRAMES.find(f=>f.id===this.#build.frame).kind!==info.kind) throw TypeError('Course does not support that machine');
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff) throw RangeError('Practice seed must be an unsigned 32-bit integer');
    this.#course=info; this.#seed=seed; this.#track=layout(courseId,seed);
    this.#spec=machineStats(this.#build); this.#spatial=createSpatial(this.#track,FREE_CITY_MATH);
    const frame=FRAMES.find(f=>f.id===this.#build.frame);
    const machine=info.kind==='air'
      ? {...initialAircraft(),id:frame.instance,position:immutablePoint(...PAD),pilot:'practice'}
      : {id:frame.instance,position:immutablePoint(0,24),yaw:0,speed:0,hull:100,driver:'practice'};
    this.#state=Object.freeze({tick:0,machine:Object.freeze(machine),stage:0,shots:0,hits:0,cooldown:0,impacts:0,topSpeed:0,phase:'running'});
  }
  get state(){return this.#state;}
  get course(){return this.#course;}
  get track(){return this.#track;}
  get target(){return marker(this.track,this.state.stage,this.state.tick,this.#seed);}
  get scorecard(){
    const s=this.state;
    return Object.freeze({course:this.#course.id,seed:this.#seed,build:this.#build,phase:s.phase,ticks:s.tick,
      gates:s.stage,total:this.track.gates.length,impacts:s.impacts,hull:s.machine.hull,
      topSpeed:s.topSpeed,shots:s.shots,hits:s.hits,remainingCells:CELLS-s.shots});
  }
  step(raw) {
    if(this.#fault)throw this.#fault;
    if(this.state.phase!=='running')throw Error('Practice session ended');
    const c=admitCityCommand(raw);
    try {
      return this.#tick(c);
    } catch(error) {
      this.#fault=error;
      throw error;
    }
  }
  #tick(c){
    const [side,forward,turn,,,brake,fire,,lift]=c;
    const steer=Math.max(-1,Math.min(1,side-turn/8));
    const s=this.state,tick=s.tick+1,air=this.track.kind==='air';
    const result=air ? flightStep(s.machine,{forward,steer,brake,lift},PARKED,this.track,FREE_CITY_MATH,this.#spec)
      : stepRoad(s.machine,{forward,steer,brake},(a,b)=>this.#spatial.clear(a,b,CAR_RADIUS),FREE_CITY_MATH,this.#spec);
    const m=result.aircraft??result.vehicle;
    const impacts=s.impacts+Number(result.notice==='impact'||result.notice==='air-impact');
    let stage=s.stage,shots=s.shots,hits=s.hits,cooldown=Math.max(0,s.cooldown-1);
    const g=marker(this.track,stage,tick,this.#seed);
    const dx=g.x-m.position[0],dz=g.z-m.position[1],range=Math.hypot(dx,dz);
    if(g.type==='target') {
      if(fire&&cooldown===0&&shots<CELLS){
        shots++; cooldown=12;
        const angle=Math.atan2(-dx,-dz)-m.yaw;
        if(range>=1&&range<=18&&Math.cos(angle)>=.975&&Math.abs(m.altitude-g.altitude)<=1.5){hits++;stage++;}
      }
    } else if(g.type==='land' ? canLand(m,PARKED,this.track) :
      range<=2.1 && (!air||Math.abs(m.altitude-g.altitude)<=.9) &&
      (g.type!=='speed'||m.speed>=6) && (g.type!=='stop'||m.speed===0)) stage++;
    let phase='running';
    if(m.hull===0)phase='disabled';
    else if(stage===this.track.gates.length)phase='clear';
    else if(tick===LIMIT||shots===CELLS)phase='ended';
    const next=Object.freeze({tick,machine:Object.freeze({...m,position:immutablePoint(...m.position)}),phase,stage,shots,hits,cooldown,impacts,topSpeed:Math.max(s.topSpeed,Math.abs(m.speed))});
    invariant(m.position.every(Number.isFinite)&&Number.isFinite(m.yaw)&&Number.isFinite(m.speed)&&(!air||Number.isFinite(m.altitude)), 'INV-SPACE-MACHINE-TEST','Finite test pose');
    invariant(m.id===s.machine.id&&Number.isInteger(m.hull)&&m.hull>=0&&m.hull<=s.machine.hull&&stage>=s.stage&&stage<=s.stage+1&&hits<=shots&&shots<=CELLS,'INV-LIFE-MACHINE-TEST','Test course ownership and progress');
    this.#commands.push(c);this.#state=next;return next;
  }
  exportRun(){return JSON.stringify({rules:RULES,build:this.#build,course:this.course.id,seed:this.#seed,commands:this.#commands,result:this.state,scorecard:this.scorecard});}
}
export function verifyPractice(text) {
  if(typeof text!=='string'||text.length>180000||new TextEncoder().encode(text).length>180000)throw RangeError('Machine test replay byte limit');
  const r=JSON.parse(text);
  if(!fields(r,['rules','build','course','seed','commands','result','scorecard'])||r.rules!==RULES||!Array.isArray(r.commands)||r.commands.length>LIMIT)throw TypeError('Invalid machine test replay');
  const run=new MachinePractice(r.build,r.course,r.seed);
  for(const c of r.commands)run.step(c);
  if(JSON.stringify(run.state)!==JSON.stringify(r.result)||JSON.stringify(run.scorecard)!==JSON.stringify(r.scorecard))throw Error('Machine test replay mismatch');
  return run.scorecard;
}
