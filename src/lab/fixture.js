// SPDX-License-Identifier: Apache-2.0
// Bounded, deterministic public-command workload. No direct state injection.
import {SignalLost} from '../signal/state.js';
import {PAD_EXIT} from '../air/scene.js';
export const WORKLOAD='sec-009-route.v1',SEED=2096,CYCLES=1000;
const command=(i,n)=>Object.freeze(Array.from({length:10},(_,k)=>k===i?n:0));
export const C=Object.freeze({idle:command(-1,0),use:command(4,1),forward:command(1,1),back:command(1,-1),brake:command(5,1),fire:command(6,1),up:command(8,1),down:command(8,-1)});
export const action=n=>command(9,n);
export function check(ok,message){if(!ok)throw Error(message);}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function invariants(s){
 const v=s.vehicle,a=s.aircraft,e=s.economy;
 check(['ground','street','air'].includes(s.mode),'unknown mode');
 check(v.driver===(s.mode==='street'?s.player:null),'car ownership');
 check(a.pilot===(s.mode==='air'?s.player:null),'air ownership');
 check(s.mode!=='street'||same(s.position,v.position),'car position');
 check(s.mode!=='air'||same(s.position,a.position),'air position');
 check(s.mode==='street'||v.speed===0,'parked car speed');
 check(s.mode==='air'||a.speed===0,'parked air speed');
 check([s.health,v.hull,a.hull].every(n=>Number.isInteger(n)&&n>=0&&n<=100),'health/hull');
 check(Number.isSafeInteger(s.credits)&&s.credits>=0&&s.credits===e.earned-e.spent,'credit conservation');
 check(s.weapon.mag>=0&&s.weapon.mag<=6&&s.weapon.reserve>=0&&s.weapon.reserve<=24&&s.weapon.mag+s.weapon.reserve+s.weapon.shots===18+e.ammoBought,'ammo conservation');
 check(new Set(s.inventory).size===s.inventory.length&&s.inventory.length<=(e.xp>=100?4:3),'inventory');
 check(Object.values(e.factions).every(n=>Number.isInteger(n)&&n>=-10&&n<=10),'reputation');
 check(s.position.every(Number.isFinite)&&Number.isFinite(s.yaw)&&Number.isFinite(s.pitch),'finite pose');
 check(!s.story.connected||s.mode==='ground','terminal ownership');
}
export function route({cycles=0,onStep=()=>{}}={}){
 check(Number.isInteger(cycles)&&cycles>=0&&cycles<=CYCLES,'cycle budget');
 const run=new SignalLost(SEED),poses={ground:run.state},counts={road:0,air:0};
 function step(c){const before=run.state,s=run.step(c);invariants(s);check(s.tick===before.tick+1,'tick advance');onStep(before,s);return s;}
 function until(c,p,max=2500){for(let i=0;i<max&&!p(run.state);i++)step(c);check(p(run.state),'bounded route failed');}
 step(C.use);until(C.forward,s=>s.position[1]<=21.7);step(C.use);check(run.state.mode==='street','board car');poses.street=run.state;
 for(let i=0;i<cycles;i++){
  const old=run.state;step(C.use);check(run.state.mode==='ground','road exit');step(C.use);check(run.state.mode==='street','road reentry');
  const s=run.state;check(same(s.vehicle,old.vehicle)&&same(s.inventory,old.inventory)&&s.health===old.health&&s.credits===old.credits,'road cycle conservation');counts.road++;
 }
 until(C.forward,s=>s.position[1]<=-19.6);until(C.brake,s=>s.vehicle.speed===0);step(C.use);check(run.state.credits===150,'dispatch');
 step(C.use);until(C.forward,s=>s.position[1]<=-25.8);step(C.use);check(run.state.annex.status==='breach','annex');
 until(C.forward,s=>s.position[1]<=-28);poses.annex=run.state;until(C.fire,s=>s.annex.guardHP===0);until(C.forward,s=>s.position[1]<=-30.8);step(C.use);
 until(C.back,s=>s.position[1]>=s.vehicle.position[1]-1);step(C.use);check(run.state.annex.status==='returned','annex return');
 step(C.use);until(C.forward,s=>s.position[1]<=-22.8);step(C.use);check(run.state.mode==='air','board air');
 for(let i=0;i<cycles;i++){
  const old=run.state;step(C.use);check(run.state.mode==='ground'&&same(run.state.position,PAD_EXIT),'air landing');step(C.use);check(run.state.mode==='air','air reentry');
  const s=run.state;check(same(s.aircraft,old.aircraft)&&same(s.vehicle,old.vehicle)&&same(s.inventory,old.inventory)&&s.health===old.health&&s.credits===old.credits,'air cycle conservation');counts.air++;
 }
 until(C.up,s=>s.aircraft.altitude>=14);const old=run.state;step(C.use);check(run.state.notice==='landing-rejected'&&same(run.state.aircraft,old.aircraft),'invalid landing');
 until(C.forward,s=>s.position[1]<=-45.5);until(C.brake,s=>s.aircraft.speed===0);check(run.state.aircraft.mission==='surveyed','survey');poses.air=run.state;
 until(C.back,s=>s.position[1]>=-24.3);until(C.brake,s=>s.aircraft.speed===0);until(C.down,s=>s.aircraft.altitude<=1.3);step(C.use);check(run.state.aircraft.mission==='complete','land');
 for(const n of [1,1,2,3,6,8,9,11,9,10,13])step(action(n));
 check(run.state.story.ending==='guild'&&run.state.credits===336&&run.state.story.failures===1,'story/economy');
 for(let i=0;i<cycles;i++){step(action(i%2?13:14));check(run.state.credits===336&&run.state.story.ending==='guild','duplicate reward');}
 until(C.back,s=>s.position[1]>=s.vehicle.position[1]-.4);step(C.use);check(run.state.mode==='street','final car');return {run,poses,counts};
}
