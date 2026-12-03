import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {AboveWall,verifyAir} from '../src/air/state.js';
import {PAD,PAD_EXIT,SURVEY} from '../src/air/scene.js';
import {airClear,canLaunch,canLand,initialAircraft,flightStep,PAD_HEIGHT,AIR_CEILING} from '../src/air/flight.js';
const idle=[0,0,0,0,0,0,0,0,0],use=[0,0,0,0,1,0,0,0,0],walk=[0,1,0,0,0,0,0,0,0],back=[0,-1,0,0,0,0,0,0,0],brake=[0,0,0,0,0,1,0,0,0],fire=[0,0,0,0,0,0,1,0,0],up=[0,0,0,0,0,0,0,0,1],down=[0,0,0,0,0,0,0,0,-1];
function until(r,c,p,max=2500){for(let i=0;i<max&&!p(r.state);i++)r.step(c);assert.ok(p(r.state),'bounded target');}
function approach(){
 const r=new AboveWall();r.step(use);until(r,walk,s=>s.position[1]<=21.7);r.step(use);assert.equal(r.state.mode,'street');
 until(r,walk,s=>s.position[1]<=-19.6);until(r,brake,s=>s.vehicle.speed===0);r.step(use);assert.equal(r.state.credits,150);
 r.step(use);assert.equal(r.state.mode,'ground');until(r,walk,s=>s.position[1]<=-25.8);r.step(use);assert.equal(r.state.annex.status,'breach');
 until(r,walk,s=>s.position[1]<=-28);until(r,fire,s=>s.annex.guardHP===0);until(r,walk,s=>s.position[1]<=-30.8);r.step(use);assert.deepEqual(r.state.inventory,['relay-core']);
 until(r,back,s=>s.position[1]>=s.vehicle.position[1]-1);r.step(use);assert.equal(r.state.annex.status,'returned');
 r.step(use);assert.equal(r.state.mode,'ground');until(r,walk,s=>s.position[1]<=-22.8);return r;
}
function launch(){const r=approach();r.step(use);assert.equal(r.state.mode,'air');assert.equal(r.state.aircraft.pilot,r.state.player);return r;}
function finish(){
 const r=launch(),original=r.state;until(r,up,s=>s.aircraft.altitude>=14);until(r,walk,s=>s.position[1]<=-45.5);until(r,brake,s=>s.aircraft.speed===0);
 assert.equal(r.state.aircraft.mission,'surveyed');assert.ok(r.state.position[1]<-36);
 until(r,back,s=>s.position[1]>=-24.3);until(r,brake,s=>s.aircraft.speed===0);until(r,down,s=>s.aircraft.altitude<=1.3);r.step(use);
 assert.equal(r.state.mode,'ground');assert.equal(r.state.aircraft.mission,'complete');assert.equal(r.state.aircraft.pilot,null);assert.deepEqual(r.state.position,PAD_EXIT);
 assert.deepEqual(r.state.vehicle,original.vehicle);assert.deepEqual(r.state.inventory,original.inventory);assert.deepEqual(r.state.weapon,original.weapon);assert.equal(r.state.health,original.health);assert.equal(r.state.credits,150);
 until(r,back,s=>s.position[1]>=s.vehicle.position[1]-.4);r.step(use);assert.equal(r.state.mode,'street');assert.equal(r.state.vehicle.driver,r.state.player);assert.equal(r.state.aircraft.hull,100);return r;
}
test('ground, street, annex, flight beyond wall, landing and reboarding share state and replay',()=>{const a=finish(),b=finish();assert.equal(a.exportRun(),b.exportRun());assert.deepEqual(verifyAir(a.exportRun()),a.state);assert.equal(a.state.aircraft.mission,'complete');});
test('1000 board and land cycles preserve ownership, both assets, cargo and reward',()=>{const r=approach(),before=r.state;for(let i=0;i<1000;i++){r.step(use);assert.equal(r.state.mode,'air');assert.equal(r.state.aircraft.pilot,before.player);assert.equal(r.state.vehicle.driver,null);assert.deepEqual(r.state.position,PAD);r.step(use);assert.equal(r.state.mode,'ground');assert.equal(r.state.aircraft.pilot,null);assert.deepEqual(r.state.position,PAD_EXIT);assert.deepEqual(r.state.vehicle,before.vehicle);assert.deepEqual(r.state.inventory,before.inventory);assert.equal(r.state.health,before.health);assert.equal(r.state.credits,150);}assert.deepEqual(verifyAir(r.exportRun()),r.state);});
test('altitude, speed and location gate landings without pose or ownership mutation',()=>{const r=launch();until(r,up,s=>s.aircraft.altitude>=14);let old=r.state;r.step(use);assert.equal(r.state.notice,'landing-rejected');assert.deepEqual(r.state.aircraft,old.aircraft);r.step(walk);old=r.state;r.step(use);assert.equal(r.state.notice,'landing-rejected');assert.deepEqual(r.state.aircraft,old.aircraft);assert.deepEqual(r.state.position,old.position);const a={...initialAircraft(),pilot:'courier'};assert.equal(canLand({...a,position:[5,-30]},[0,-20]),false);assert.equal(canLand({...a,speed:1},[0,-20]),false);assert.equal(canLand(a,PAD),false);assert.equal(canLaunch(initialAircraft(),PAD),false);});
test('swept volume blocks roofs and walls, admits overflight, and checks bounds',()=>{const car=[0,19];assert.equal(airClear([5,1.2,-23.4],[5,1.2,-32],car),false);assert.equal(airClear([5,14,-23.4],[5,14,-48],car),true);assert.equal(airClear([5,14,-48],[5,14,-72],car),false);assert.equal(airClear([5,14,-48],[5,33,-48],car),false);assert.equal(airClear([5,14,-48],[5,0,-48],car),false);const a={...initialAircraft(),pilot:'courier',position:[5,-25.2],speed:18};const hit=flightStep(a,{forward:1,steer:0,lift:0,brake:0},car);assert.equal(hit.notice,'air-impact');assert.equal(hit.aircraft.speed,0);assert.ok(hit.aircraft.hull<100);assert.deepEqual(hit.aircraft.position,a.position);});
test('flight ceiling, floor, yaw and no ground gun action while flying',()=>{const r=launch();const ammo=r.state.weapon;r.step(fire);assert.equal(r.state.weapon.shots,ammo.shots);until(r,up,s=>s.aircraft.altitude===AIR_CEILING);r.step(up);assert.equal(r.state.aircraft.altitude,AIR_CEILING);r.step([1,0,0,0,0,0,0,0,0]);assert.ok(r.state.yaw<0);until(r,down,s=>s.aircraft.altitude===PAD_HEIGHT);assert.equal(r.state.aircraft.hull,100);});
test('invalid input and replay tampering reject; new aircraft cannot launch before annex return',()=>{const r=new AboveWall(),before=r.exportRun();assert.throws(()=>r.step([0,0,0,0,0,0,0,0,2]));assert.equal(r.exportRun(),before);assert.equal(r.state.aircraft.pilot,null);assert.ok(Object.isFrozen(r.state.aircraft.position));const a=JSON.parse(before);a.result.aircraft.mission='complete';assert.throws(()=>verifyAir(JSON.stringify(a)));a.rules='seclusion.boots.v1';assert.throws(()=>verifyAir(JSON.stringify(a)));});
