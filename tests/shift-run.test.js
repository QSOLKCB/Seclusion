// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {MAX_TICKS,Shift} from '../src/shift/run.js';
import {stepTraffic,checkTraffic} from '../src/shift/traffic.js';
import {districtAt} from '../src/shift/world.js';

const idle={forward:0,steer:0,brake:false,fire:false};
const drive={...idle,forward:1}, chase={...drive,fire:true};
function until(run,command,stop,limit) {
  for (let i=0; i<limit && !stop(run.state); i++) run.step(command);
  assert.ok(stop(run.state),'Expected driving milestone within bounded route');
  return run.state;
}

test('Open Streets starts in traffic, stays safe until driving or firing and rewards the first clear pulse',()=>{
  const run=new Shift(), first=run.state;
  assert.deepEqual(first.vehicle.position,[0,0]);
  assert.deepEqual(['traffic','ram','gunner'].map(kind=>first.actors.filter(a=>a.kind===kind).length),[20,5,5]);
  const s=run.step({...idle,fire:true});
  assert.equal(s.credits,5);
  assert.equal(s.hits,1);
  assert.ok(s.actors.some((a,i)=>a.hp<first.actors[i].hp));
  assert.ok(s.actors.some((a,i)=>a.kind==='traffic' && a.position[0]!==first.actors[i].position[0]));
  const beam=s.effects.find(e=>e.kind==='shot');
  assert.deepEqual(beam.from,[0,0]);
  assert.ok(run.world.clearGround(beam.from,beam.position,0));
  assert.throws(()=>{beam.position[0]=999;});
  const parked=new Shift();
  for (let i=0;i<720;i++) {
    parked.step(idle);
    run.step({...idle,fire:true});
  }
  assert.equal(parked.state.vehicle.hull,100);
  assert.equal(parked.state.credits,0);
  assert.equal(parked.state.effects.length,0);
  assert.ok(run.state.vehicle.hull<100);
});

test('Two fares, a right turn and a verified mid-fare restore advance one ledger',async()=>{
  const run=new Shift();
  const passenger=until(run,chase,s=>s.carrying,160);
  assert.equal(passenger.target,1);
  assert.equal(passenger.fares,0);
  assert.equal(passenger.kills,2);
  assert.ok(passenger.effects.some(e=>e.kind==='pickup'));
  const saved=run.export(), resumed=await Shift.restoreAsync(saved);
  assert.deepEqual(resumed.state,passenger);
  const first=until(run,chase,s=>s.fares===1,700);
  assert.deepEqual(until(resumed,chase,s=>s.fares===1,700),first);
  assert.equal(first.target,2);
  assert.equal(first.carrying,false);
  assert.equal(first.credits,150+5*first.hits+25*first.kills);
  until(run,{...idle,brake:true},s=>s.vehicle.speed===0,50);
  until(run,{...idle,steer:1},s=>s.vehicle.yaw<=-1.56,50);
  const market=until(run,chase,s=>s.carrying,450);
  assert.equal(market.fares,1);
  assert.equal(market.target,3);
  assert.ok(market.vehicle.hull<100);
  const second=until(run,chase,s=>s.fares===2,1300);
  assert.equal(second.target,4);
  assert.ok(second.vehicle.position[0]>1000);
  assert.equal(second.vehicle.hull,100);
  assert.equal(second.credits,300+5*second.hits+25*second.kills);
  assert.ok(second.effects.some(e=>e.kind==='delivery'));
  assert.equal(Shift.restore(run.export()).export(),run.export());
},10000);

test('The default 16-fare circuit crosses every district and wraps to a 17th fare',()=>{
  const run=new Shift(2096), visited=new Set();
  // Use public controls only. Turn at intersections, then brake from current
  // speed at 66 m/s² with room for the remaining discrete step.
  function driveTo([x,z]) {
    for (let i=0;i<6500;i++) {
      const v=run.state.vehicle;
      visited.add(districtAt(v.position));
      const dx=x-v.position[0], dz=z-v.position[1], remaining=Math.hypot(dx,dz);
      if (remaining<3 && v.speed===0) return;
      const delta=v.yaw-Math.atan2(-dx,-dz);
      const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
      const brake=remaining<1.7+v.speed**2/132;
      run.step({fire:true,brake,
        steer:brake || Math.abs(angle)<=.018 ? 0 : Math.sign(angle),
        forward:brake || Math.abs(angle)>.07 ? 0 : 1});
    }
    assert.fail('Unreachable road stop '+[x,z]);
  }
  const {stops,spawn}=run.world;
  assert.equal(stops.length,32);
  let previous=spawn;
  for (let i=0;i<34;i++) {
    const goal=stops[i%32].position;
    if (previous[0]!==goal[0] && previous[1]!==goal[1]) driveTo([goal[0],previous[1]]);
    driveTo(goal);
    assert.equal(run.state.target,(i+1)%32);
    assert.equal(run.state.carrying,i%2===0);
    assert.equal(run.state.fares,Math.floor((i+1)/2));
    previous=goal;
  }
  assert.equal(visited.size,16);
  assert.equal(run.state.fares,17);
  assert.equal(run.state.phase,'running');
},45000);

test('Defeated actors retire and reckless driving ends in a replayable wreck',()=>{
  const run=new Shift(), retired=new Set();
  let incoming=false,impact=false;
  for (let i=0;i<5000 && run.state.phase==='running';i++) {
    const before=run.state, s=run.step(drive);
    for (const [j,a] of s.actors.entries()) {
      if (a.id!==before.actors[j].id) retired.add(before.actors[j].id);
      assert.ok(!retired.has(a.id));
    }
    for (const e of s.effects) {
      if (e.kind==='incoming') incoming=true;
      if (e.kind==='impact') impact=true;
    }
    assert.ok(s.vehicle.hull>=0 && s.vehicle.hull<=100);
  }
  assert.ok(impact && incoming && retired.size>30);
  assert.equal(run.state.fares,1);
  assert.equal(run.state.phase,'wrecked');
  assert.equal(run.state.vehicle.hull,0);
  assert.equal(run.state.vehicle.speed,0);
  const text=run.export();
  assert.throws(()=>run.step(chase));
  assert.equal(run.export(),text);
  assert.deepEqual(Shift.restore(text).state,run.state);
},10000);

test('Buildings block both pulse directions and misses stop before the wall',()=>{
  const run=new Shift();
  const box=run.world.boxes[0], [x,,z]=box.center, half=box.size[2]/2;
  const player=[x,z+half+4], enemy=[x,z-half-4];
  assert.ok(run.world.clearGround(player,player,2) && run.world.clearGround(enemy,enemy,2));
  assert.ok(!run.world.clearGround(player,enemy,0));
  const s=structuredClone(run.state);
  s.tick=300; s.vulnerable=1;
  s.vehicle.position=player;
  const gunner=s.actors.find(a=>a.kind==='gunner');
  gunner.position=enemy;
  stepTraffic(s,run.world,player,true);
  assert.equal(s.hits,0);
  assert.equal(s.vehicle.hull,100);
  assert.deepEqual(s.effects.map(e=>e.kind),['shot']);
  assert.ok(run.world.clearGround(player,s.effects[0].position,0));
  assert.ok(s.effects[0].position[1]>=box.max[2]);
});

test('A full-speed crash respects the swept cab footprint and leaves room to reverse',()=>{
  const run=new Shift();
  for (let i=0;i<20;i++) run.step({...idle,steer:1});
  const {vehicle:v,effects}=until(run,drive,s=>s.vehicle.hull<100,150);
  assert.equal(v.speed,0);
  assert.equal(v.hull,92);
  assert.ok(effects.some(e=>e.kind==='impact'));
  const [x,z]=v.position;
  const next=[x-Math.sin(v.yaw)*.7,z-Math.cos(v.yaw)*.7];
  assert.ok(run.world.clearGround(v.position,v.position,2));
  assert.ok(!run.world.clearGround(v.position,next,2));
  for (let i=0;i<15;i++) run.step({...idle,forward:-1});
  const car=run.state.vehicle;
  assert.ok(car.position[0]<x && car.position[1]>z && car.speed<0);
  assert.equal(car.hull,v.hull);
});

test('One fatal sweep resolves both contacts without leaving the cab inside a live actor',()=>{
  const run=new Shift(), s=structuredClone(run.state);
  s.tick=200; s.vulnerable=1;
  s.vehicle.position=[0,-.6]; s.vehicle.hull=1;
  s.actors[0].position=[-3.8,-4.3];
  s.actors[1].position=[3.8,-4.3];
  stepTraffic(s,run.world,[0,0],true);
  assert.equal(s.vehicle.hull,0);
  assert.equal(s.shots,0);
  assert.equal(s.effects.filter(e=>e.kind==='impact').length,2);
  assert.ok(s.actors.every(a=>a.id>2));
  checkTraffic(s,run.state);
});

test('Invalid commands and forged recordings preserve the last accepted shift',async()=>{
  const run=new Shift(0xffffffff);
  const command={...chase};
  run.step(command);
  const accepted=run.export();
  command.steer=1;
  for (const bad of [null,[],{}, {...idle,steer:2}, {...idle,forward:NaN},
    {...idle,fire:1}, {...idle,brake:'false'}, {...idle,extra:1},
    {...idle,get fire(){throw Error('must not be called');}}]) assert.throws(()=>run.step(bad),/command|Expected/);
  assert.throws(()=>{run.state.actors[0].position[1]=3;});
  assert.throws(()=>{run.state.vehicle.hull=5;});
  const save=JSON.parse(accepted);
  const reject=patch=>assert.throws(()=>Shift.restore(JSON.stringify({...save,...patch})));
  for (const seed of [-1,2**32,null,0.5,'0']) reject({seed});
  reject({seed:0});
  reject({engine:'unknown'});
  reject({rules:'future'});
  reject({content:'other'});
  reject({initial:'00000000'});
  reject({checksum:'tampered'});
  reject({extra:'unexpected'});
  reject({commands:'4'});
  reject({commands:'?'});
  reject({commands:'4'.repeat(MAX_TICKS+1)});
  reject({result:{...save.result,credits:1e6}});
  await assert.rejects(Shift.restoreAsync(accepted+' '),/mismatch/);
  assert.throws(()=>Shift.restore(' '.repeat(MAX_TICKS+32769)));
  assert.equal(run.export(),accepted);
  assert.equal(run.fault,null);
  assert.equal(Shift.restore(accepted).export(),accepted);
  // Braking from rest and idling yield the same state but distinct histories.
  const original=new Shift(), alternate=new Shift();
  original.step(idle);
  alternate.step({...idle,brake:true});
  assert.deepEqual(original.state,alternate.state);
  const edited=JSON.parse(original.export());
  edited.commands=JSON.parse(alternate.export()).commands;
  assert.throws(()=>Shift.restore(JSON.stringify(edited)),/mismatch/);
});

test('Injected numerical fault halts before publication and retains the verified history',()=>{
  const run=new Shift();
  run.step(drive);
  const accepted=run.export(), state=run.state, sin=Math.sin;
  try {
    Math.sin=()=>NaN;
    assert.throws(()=>run.step(drive),/INV-MATH-FC-002/);
  } finally {
    Math.sin=sin;
  }
  assert.throws(()=>run.step(idle),error=>error===run.fault);
  assert.throws(()=>run.restart(),error=>error===run.fault);
  assert.equal(run.state,state);
  assert.equal(run.export(),accepted);
  assert.equal(Shift.restore(accepted).step(drive).tick,2);
});

test('Traffic rejects duplicate identities, resurrected actors and cab overlap',()=>{
  const run=new Shift();
  const corrupt=change=>{
    const s=structuredClone(run.state);
    change(s);
    checkTraffic(s,run.state);
  };
  assert.throws(()=>corrupt(s=>{s.actors[0].id=s.actors[1].id;}),/SHIFT-FLEET/);
  assert.throws(()=>corrupt(s=>{s.actors[0].id=0;}),/SHIFT-ACTOR/);
  assert.throws(()=>corrupt(s=>{s.actors[0].position=s.vehicle.position;}),/SHIFT-ACTOR/);
  run.step(chase);
  assert.throws(()=>corrupt(s=>{s.actors.find(a=>a.kind==='gunner').hp=4;}),/SHIFT-ACTOR/);
});

test('1000 pulse and cooldown cycles keep traffic, effects and recorded input bounded',()=>{
  // Engaging traffic ends spawn protection. Use ten 100-shot recordings
  // with different layouts, replaying every tick, including the last cooldown.
  let kills=0;
  for(let seed=2096;seed<2106;seed++){
    const run=new Shift(seed);
    for(let cycle=1;cycle<=100;cycle++) {
      for(let tick=0;tick<9;tick++) {
        const s=run.step(chase);
        assert.equal(s.shots,cycle);
        assert.equal(s.actors.length,30);
        assert.ok(s.effects.every(e=>e.tick-e.tick<30));
        assert.equal(s.credits,s.fares*150+s.hits*5+s.kills*25);
      }
    }
    kills+=run.state.kills;
    assert.equal(run.state.fares,1);
    assert.equal(JSON.parse(run.export()).commands.length,900);
    assert.deepEqual(Shift.restore(run.export()).state,run.state);
  }
  assert.ok(kills>=20);
},20000);

test('1000 independent restores of moving cabs preserve all state and command bytes',()=>{
  for(let seed=2096;seed<2106;seed++){
    const run=new Shift(seed);
    for(let tick=0;tick<18;tick++)run.step(chase);
    assert.equal(run.state.shots,2);
    assert.ok(run.state.vehicle.position[1]<0);
    const original=run.export();
    for(let cycle=0;cycle<100;cycle++){
      const restored=Shift.restore(original);
      assert.equal(restored.export(),original);
      assert.deepEqual(restored.state,run.state);
    }
  }
},60000);
