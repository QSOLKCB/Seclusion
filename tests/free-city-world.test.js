import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {world as historicalWorld,scene as historicalScene,GARAGE,HUB,PARK,PAD} from '../src/city/scene.js';
import {createSpatial} from '../src/city/spatial.js';
import {airClear} from '../src/city/flight.js';
import {validatePatrolLanes} from '../src/city/patrols.js';
import {FREE_CITY_SCENE,FREE_CITY_WORLD,FREE_CITY_SITES,FREE_CITY_INTERIORS,FREE_CITY_ACCESS,ESCORT_ROUTE,FREE_CITY_CONTENT,FREE_CITY_GEOMETRY,FREE_CITY_TOPOLOGY} from '../src/free-city/world.js';
import {ENCOUNTERS,ENCOUNTER_TICK_LIMIT,initialEncounters,reconcileEncounters,stepEncounters,encounterHitDistance,assertEncounters,validateEncounterRoutes} from '../src/free-city/encounters.js';
import {FREE_CITY_MATH,GRID_UNIT} from '../src/free-city/math.js';

const base={tick:1,mode:'ground',position:[0,44],door:false,car:PARK,activeActors:[]};
const step=(before,options={})=>stepEncounters(before,{...base,...options});
const yawTo=(p,q)=>Math.atan2(p[0]-q[0],p[1]-q[1]);

test('Free City versions geometry and topology while preserving the historical scene',()=>{
 assert.deepEqual([FREE_CITY_CONTENT,FREE_CITY_GEOMETRY,FREE_CITY_TOPOLOGY],['free-city.v1','free-city.geometry.v1','free-city.topology.v1']);
 assert.notEqual(FREE_CITY_SCENE,historicalScene);assert.notEqual(FREE_CITY_WORLD,historicalWorld);
 assert.equal(historicalScene.name,'Seclusion — Northern City');assert.equal(historicalWorld.boxes.length,42);
 assert.equal(FREE_CITY_WORLD.boxes.length,78);assert.equal(FREE_CITY_INTERIORS.length,5);
 const old=createSpatial(historicalWorld),current=createSpatial(FREE_CITY_WORLD);
 for(const room of FREE_CITY_INTERIORS){
  const p=[room.center[0],room.center[2]],door=room.door;
  assert.equal(old.clear(p,p,.3),false,'historical solid building remains solid');
  assert.equal(current.clear(p,p,.3),true,room.id+' has usable interior space');
  assert.equal(current.clear(door,p,.3),true,room.id+' doorway is connected');
  const wall=[room.center[0]-room.size[0]/2+.15,room.center[2]];
  assert.equal(current.clear(wall,wall,.3),false,'side wall remains solid');
 }
 assert.ok(Object.isFrozen(FREE_CITY_SITES));assert.ok(Object.isFrozen(FREE_CITY_INTERIORS[0].door));
});
test('every service and objective has a collision-valid access route with initial dynamic blockers',()=>{
 const {clear}=createSpatial(FREE_CITY_WORLD);
 assert.equal(Object.keys(FREE_CITY_ACCESS).length,11);
 for(const [id,route] of Object.entries(FREE_CITY_ACCESS)){
  const site=FREE_CITY_SITES[id];assert.deepEqual(route.at(-1),site.position);assert.ok(site.radius>0&&site.radius<=2);
  for(let i=1;i<route.length;i++)assert.ok(clear(route[i-1],route[i],.3,PARK,false,true,true),id+' leg '+i);
 }
 assert.ok(Math.hypot(FREE_CITY_SITES.garage09.position[0]-GARAGE[0],FREE_CITY_SITES.garage09.position[1]-GARAGE[1])>FREE_CITY_SITES.garage09.radius+1.55);
 assert.ok(Math.hypot(FREE_CITY_SITES['exchange-contact'].position[0]-HUB[0],FREE_CITY_SITES['exchange-contact'].position[1]-HUB[1])>3.1);
 for(let i=1;i<ESCORT_ROUTE.length;i++)assert.ok(clear(ESCORT_ROUTE[i-1],ESCORT_ROUTE[i],2),'full vehicle route');
 assert.equal(clear([0,32],[-38,44],2),false,'diagonal shortcut cuts a building');
 validatePatrolLanes(FREE_CITY_WORLD);validateEncounterRoutes();
});
test('recon air waypoint is reached above skyline through the authoritative aircraft collision world',()=>{
 const s=FREE_CITY_SITES['recon-air'],start=[PAD[0],1.2,PAD[1]],climb=[PAD[0],24,PAD[1]],target=[s.position[0],s.altitude,s.position[1]];
 assert.equal(s.mode,'air');assert.equal(s.radius,3);
 assert.ok(airClear(start,climb,PARK,FREE_CITY_WORLD));assert.ok(airClear(climb,target,PARK,FREE_CITY_WORLD));
 assert.equal(airClear(start,[32,1.2,44],PARK,FREE_CITY_WORLD),false,'low altitude diagonal cannot pass through city blocks');
});
test('mission actors activate and retire without simulation time, and dormant or retired actors cannot shoot or absorb shots',()=>{
 const initial=initialEncounters(),raw=JSON.stringify(initial);
 assert.equal(initial.length,5);assert.ok(initial.every(s=>s.status==='dormant'));
 const activated=reconcileEncounters(initial,['recovery-guard']);assert.equal(activated[0].status,'active');assert.equal(activated[0].cooldown,0);assert.deepEqual(activated[0].position,initial[0].position);
 const retired=reconcileEncounters(activated,[]);assert.equal(retired[0].status,'retired');
 assert.deepEqual(reconcileEncounters(retired,['recovery-guard']),retired);
 for(const list of [initial,retired]){
  const result=step(list,{position:[-10,54],hit:0,damage:100});assert.equal(result.hurt,0);assert.deepEqual(result.encounters,list);
  assert.deepEqual(encounterHitDistance(list,[-10,50],Math.PI,0,false,PARK),{index:-1,distance:Infinity});
 }
 assert.equal(JSON.stringify(initial),raw);assert.ok(Object.isFrozen(activated[0].position));
});
test('actual ray hits respect walls, pitch, range, and defeat before the next attack',()=>{
 let list=reconcileEncounters(initialEncounters(),['recovery-guard']);
 const p=[-10,50],target=encounterHitDistance(list,p,Math.PI,0,false,PARK);
 assert.equal(target.index,0);assert.ok(Math.abs(target.distance-4.64)<1e-9);
 assert.equal(encounterHitDistance(list,[-15,55],-Math.PI/2,0,false,PARK).index,-1,'side wall blocks fire');
 assert.equal(encounterHitDistance(list,p,Math.PI,1,false,PARK).index,-1,'vertical aim matters');
 assert.equal(encounterHitDistance(list,p,Math.PI,0,false,PARK,4).index,-1,'range is finite');
 let r=step(list,{position:[-10,54],activeActors:['recovery-guard']});assert.equal(r.hurt,4);list=r.encounters;
 for(let tick=2;tick<=75;tick++)list=step(list,{tick,position:[-10,54],activeActors:['recovery-guard']}).encounters;
 r=step(list,{tick:76,position:[-10,54],activeActors:['recovery-guard'],hit:0,damage:4});
 assert.equal(r.hurt,0);assert.equal(r.encounters[0].status,'defeated');assert.equal(r.encounters[0].cooldown,0);
 assert.equal(encounterHitDistance(r.encounters,p,Math.PI,0,false,PARK).index,-1);
 const frozen=r.encounters[0];for(let tick=77;tick<180;tick++){r=step(r.encounters,{tick,position:[-10,54],activeActors:['recovery-guard']});assert.equal(r.hurt,0);assert.equal(r.encounters[0],frozen);}
});
test('guard, pursuit, investigation, retreat and return remain inside admitted navigation and finite at coincident positions',()=>{
 let r=step(initialEncounters(),{position:[-32,48],activeActors:['works-sentry']});
 assert.equal(r.encounters[1].behavior,'pursue');assert.ok(r.encounters[1].position[1]<54);
 r=step(r.encounters,{tick:2,mode:'air',activeActors:['works-sentry']});assert.equal(r.encounters[1].behavior,'investigate');
 const states=new Set();for(let tick=3;tick<500;tick++){r=step(r.encounters,{tick,mode:'air',activeActors:['works-sentry']});states.add(r.encounters[1].behavior);}
 assert.ok(states.has('return'));assert.ok(states.has('patrol'));
 r=step(r.encounters,{tick:500,position:[-32,52],activeActors:['works-sentry'],hit:1,damage:4});assert.equal(r.encounters[1].behavior,'retreat');
 const coincide=step(initialEncounters(),{position:[-10,55],activeActors:['recovery-guard']});assert.equal(coincide.hurt,0);assert.deepEqual(coincide.encounters[0].position,[-10,55]);
 for(let tick=501;tick<700;tick++)r=step(r.encounters,{tick,position:[-45,44],activeActors:['works-sentry']});
 assertEncounters(r.encounters,r.encounters);
});
test('escort requires actual road control and proximity, follows all waypoints, and parks at an exact terminal pose',()=>{
 const actors=['escort-hauler'];let r=step(initialEncounters(),{activeActors:actors,position:[0,38]});
 assert.deepEqual(r.encounters[3].position,[0,32]);
 r=step(r.encounters,{tick:2,activeActors:actors,mode:'street',position:[0,55],car:[0,55]});assert.deepEqual(r.encounters[3].position,[0,32],'distant owner cannot advance convoy');
 const visited=new Set();let tick=3;
 while(r.encounters[3].status!=='arrived'&&tick<1500){
  const a=r.encounters[3],p=a.position,car=p[1]<44?[0,p[1]+6]:[p[0]-6,44];
  r=step(r.encounters,{tick:tick++,activeActors:actors,mode:'street',position:car,car});visited.add(r.encounters[3].waypoint);
 }
 assert.equal(r.encounters[3].status,'arrived');assert.deepEqual([...visited],[1,2,3]);assert.deepEqual(r.encounters[3].position,[-38,44]);assert.equal(r.encounters[3].hp,30);
 assert.ok(tick>990&&tick<1020,'50 metre route at 3 metres per second');
 const parked=r.encounters;assert.deepEqual(step(parked,{tick:tick+1,activeActors:actors}).encounters,parked);assert.deepEqual(reconcileEncounters(parked,[]),parked);
});
test('escort obstruction pauses progress and a real hostile attack can destroy the active convoy',()=>{
 const actors=['escort-hauler'];let r=step(initialEncounters(),{activeActors:actors,mode:'street',position:[0,35.1],car:[0,35.1]});
 const start=r.encounters[3].position;for(let tick=2;tick<20;tick++)r=step(r.encounters,{tick,activeActors:actors,mode:'street',position:[0,35.1],car:[0,35.1]});
 assert.ok(r.encounters[3].position[1]<32.11);assert.ok(r.encounters[3].position[1]>=start[1]);
 // Drive the neutral actor to the raider's real lane, then leave road control.
 r=step(initialEncounters(),{activeActors:['escort-hauler','escort-raider'],mode:'air'});let tick=2;
 while(r.encounters[3].position[0]>-19&&tick<1000){const p=r.encounters[3].position,car=p[1]<44?[0,p[1]+6]:[p[0]-6,44];r=step(r.encounters,{tick:tick++,activeActors:['escort-hauler','escort-raider'],mode:'street',position:car,car});}
 while(r.encounters[3].hp===30&&tick<1700)r=step(r.encounters,{tick:tick++,activeActors:['escort-hauler','escort-raider'],mode:'air'});
 assert.ok(r.encounters[3].hp<30,'hostile raider reached and fired along its admitted lane');
 while(r.encounters[3].hp>0&&tick<3000)r=step(r.encounters,{tick:tick++,activeActors:['escort-hauler','escort-raider'],mode:'air'});
 assert.equal(r.encounters[3].status,'defeated');assert.equal(r.encounters[3].hp,0);
 const dead=r.encounters[3];r=step(r.encounters,{tick:tick+1,activeActors:['escort-hauler','escort-raider'],mode:'street'});assert.equal(r.encounters[3],dead);
});
test('encounter faults reject invalid actor selectors, state, timers and segment tick bounds without changing accepted records',()=>{
 const initial=initialEncounters(),raw=JSON.stringify(initial);
 for(const activeActors of [['missing'],['works-sentry','works-sentry'],null])assert.throws(()=>step(initial,{activeActors}),/INV-DATA-252/);
 for(const options of [{tick:0},{tick:ENCOUNTER_TICK_LIMIT+1},{tick:NaN},{damage:Infinity},{hit:5},{position:[NaN,44]}])assert.throws(()=>step(initial,options),/INV-/);
 assert.doesNotThrow(()=>step(initial,{tick:ENCOUNTER_TICK_LIMIT}));
 for(const fields of [{position:[-50,55]},{position:[NaN,55]},{hp:100},{cooldown:76},{status:'arrived'},{waypoint:100}]){
  const bad=structuredClone(initial);Object.assign(bad[0],fields);assert.throws(()=>assertEncounters(initial,bad),/INV-/);
 }
 const skipped=structuredClone(initial);Object.assign(skipped[3],{status:'arrived',position:[-38,44],waypoint:3});assert.throws(()=>assertEncounters(initial,skipped),/INV-LIFE-252/);
 const jumped=structuredClone(initial);Object.assign(jumped[0],{status:'active',position:[-8,55]});assert.throws(()=>assertEncounters(initial,jumped),/INV-TIME-252/);
 assert.equal(JSON.stringify(initial),raw);
});
test('NPC movement and observations use the versioned grid before collision admission',()=>{
 const initial=initialEncounters(),moved=step(initial,{mode:'air',activeActors:['intercept-unit']}).encounters;
 assert.deepEqual(moved[2].position,[31.953333,44],'independent 2.8/60 metre step rounded to micrometres');
 const observed=step(initial,{position:[-31.1234567,48],activeActors:['works-sentry']}).encounters;
 assert.deepEqual(observed[1].lastSeen,[-31.123457,51],'quantized observation clipped to admitted navigation');
 for(const actor of [...moved,...observed]){
  assert.deepEqual(actor.position,FREE_CITY_MATH.point(actor.position));assert.deepEqual(actor.lastSeen,FREE_CITY_MATH.point(actor.lastSeen));
 }
 const car=[29.493333,44],{clear}=createSpatial(FREE_CITY_WORLD),raw=[32-2.8/60,44];
 assert.equal(clear([32,44],raw,.46,car,false,false,true),true,'unrounded endpoint alone would be clear');
 assert.equal(clear([32,44],FREE_CITY_MATH.point(raw),.46,car,false,false,true),false,'rounded endpoint touches the actual expanded car');
 assert.deepEqual(step(initial,{mode:'air',activeActors:['intercept-unit'],car}).encounters[2].position,[32,44],'collision rejects before rounded pose publication');
 const offGrid=structuredClone(initial);offGrid[0].lastSeen[0]+=GRID_UNIT/4;assert.throws(()=>assertEncounters(initial,offGrid),/INV-MATH-252/);
 const tooFar=structuredClone(initial);Object.assign(tooFar[0],{status:'active',position:[-9.969998,55]});assert.throws(()=>assertEncounters(initial,tooFar),/INV-TIME-252/);
});
test('1000 meaningful encounter activation, shot, defeat and retirement cycles stay bounded and deterministic',()=>{
 let completed=0,peak=0;
 for(let cycle=0;cycle<1000;cycle++){
  const initial=initialEncounters(),actors=['recovery-guard','works-sentry'];
  const active=reconcileEncounters(initial,actors),p=[-10,50],target=encounterHitDistance(active,p,yawTo(p,active[0].position),0,false,PARK);
  assert.equal(target.index,0);peak=Math.max(peak,active.filter(s=>s.status==='active').length);
  const input={tick:1,position:p,activeActors:actors,hit:target.index,damage:4},a=step(active,input),b=step(active,input);assert.deepEqual(a,b);
  assert.equal(a.encounters[0].status,'defeated');const retired=reconcileEncounters(a.encounters,[]);assert.equal(retired[1].status,'retired');
  const after=step(retired,{tick:2,position:p,activeActors:actors});assert.equal(after.hurt,0);assert.deepEqual(after.encounters,retired);assert.equal(after.encounters.length,ENCOUNTERS.length);completed++;
 }
 assert.equal(completed,1000);assert.equal(peak,2);
});
