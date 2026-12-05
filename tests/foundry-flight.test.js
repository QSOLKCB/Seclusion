import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {initialAircraft,flightStep,canLaunch,canLand,landAircraft,PAD_HEIGHT} from '../src/city/flight.js';
import {PAD,SURVEY} from '../src/city/scene.js';

const idle={forward:0,lift:0,steer:0,brake:0};

test('authored launch, contact and landing use the same pad and swept volume',()=>{
 const pad=[85,29],car=[80,25],sweeps=[];
 const layout={pad,clearAir(from,to,parked){
  sweeps.push([from,to,parked]);return to[2]>=28.8&&parked!==pad;
 }};
 const parked=initialAircraft(layout);
 assert.deepEqual(parked.position,pad);assert.notEqual(parked.position,pad);
 assert.equal(canLaunch(parked,car,undefined,layout),true);
 assert.equal(canLaunch(parked,pad,undefined,layout),false);
 assert.equal(canLaunch(parked,car),false);
 const flying={...parked,pilot:'pilot',speed:17};
 const impact=flightStep(flying,{...idle,forward:1},car,undefined,null,null,layout);
 assert.equal(impact.notice,'air-impact');assert.deepEqual(impact.aircraft.position,pad);
 assert.ok(impact.aircraft.hull<100);assert.equal(impact.aircraft.speed,0);
 assert.ok(sweeps.at(-1)[1][2]<28.8);assert.deepEqual(sweeps.at(-1)[2],car);
 const hover={...impact.aircraft,position:[85.5,29],altitude:1.4};
 assert.equal(canLand(hover,car,undefined,layout),true);
 assert.deepEqual(sweeps.at(-1),[[85.5,1.4,29],[85,PAD_HEIGHT,29],car]);
 assert.equal(canLand(hover,pad,undefined,layout),false);
 const landed=landAircraft(hover,layout);
 assert.equal(landed.pilot,null);assert.deepEqual(landed.position,pad);assert.equal(landed.hull,hover.hull);
});

test('authored surveys are optional and never inherit the original city waypoint',()=>{
 const [x,y,z]=SURVEY,hover={...initialAircraft(),position:[x,z],altitude:y,pilot:'pilot'};
 assert.deepEqual(initialAircraft().position,PAD);
 const authored={pad:[45,47],clearAir:()=>true};
 const step=(craft,layout)=>flightStep(craft,idle,[0,19],undefined,null,null,layout);
 assert.equal(step(hover).notice,'surveyed');
 assert.equal(step(hover,authored).notice,'none');
 const atTarget={...hover,position:[45,47],altitude:8};
 const arrived=step(atTarget,{...authored,survey:[45,8,47]});
 assert.equal(arrived.notice,'surveyed');assert.equal(landAircraft(arrived.aircraft,authored).mission,'complete');
 assert.deepEqual(landAircraft(hover).position,PAD);
});
