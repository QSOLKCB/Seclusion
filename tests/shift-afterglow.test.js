// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Shift} from '../src/shift/run.js';
import {steering} from '../src/shift/controls.js';
import {CAST,drawPassenger,passengerId} from '../src/shift/riders.js';
import {sight,crossing} from '../src/shift/aim.js';
import {directions} from '../src/shift/map.js';
import {stepTraffic} from '../src/shift/traffic.js';
import {ACTIONS,checkNight,rejection} from '../src/shift/fares.js';

test('Steering is tick-based, proportional and resets without drift or countersteer',()=>{
  const sample=steering();
  const total=(v,speed,mode)=>Array.from({length:100},()=>sample(v,speed,mode)).reduce((a,b)=>a+b);
  assert.equal(total(1,0,'balanced'),100);
  assert.equal(total(1,42,'balanced'),88);
  assert.equal(total(-1,42,'steady'),-72);
  assert.equal(total(.5,0,'balanced'),50);
  assert.equal(total(.5,42,'direct'),100);
  assert.equal(total(.2,42,'direct'),0);
  assert.equal(sample(0,42,'steady'),0);
  assert.equal(sample(-1,42,'steady'),-1);
  assert.equal(sample(1,42,'steady'),1);
});

test('Six visitors rotate across dispatch, with distinct faces and lines in an even cast',()=>{
  const s=Shift.afterglow().state;
  assert.equal(passengerId(s),6);
  assert.equal(CAST.length,22);
  assert.equal(CAST.filter(r=>r.gender==='man').length,11);
  assert.equal(CAST.slice(16).filter(r=>r.gender==='man').length,3);
  const ids=new Set();
  for(let fares=0;fares<1000;fares++){
    const board=[0,1,2].map(i=>passengerId({...s,fares},i));
    assert.equal(new Set(board).size,3);
    assert.equal(board.filter(i=>i>=16).length,1);
    ids.add(board.find(i=>i>=16));
  }
  assert.equal(ids.size,6);
  const faces=new Set();
  for(const [i,r] of CAST.entries()){
    assert.ok(r.age>=18 && r.line.length<=48);
    const ctx={createImageData:()=>({data:new Uint8ClampedArray(80*80*4)}),
      putImageData:({data})=>faces.add(new Bun.CryptoHasher('sha256').update(data).digest('hex'))};
    drawPassenger({getContext:()=>ctx},i);
  }
  assert.equal(faces.size,22);
  assert.equal(new Set(CAST.map(r=>r.line)).size,22);
});

function scenario(){
  const run=Shift.afterglow();
  const s=structuredClone(run.state);
  s.tick=200;s.vulnerable=180;s.hotUntil=300;
  s.actors.forEach((a,i)=>{a.position=[240,10*i];a.nextFire=999;});
  Object.assign(s.actors[2],{position:[0,-60],nextFire:200});
  s.actors[0].position=[0,-25];
  return {s,world:run.world};
}

test('Crossing traffic screens both directions, stays alive and never consumes a quiet tip',()=>{
  for(const weapon of ['pulse','nova','arc','comet']){
    const {s,world}=scenario();
    s.weapon=weapon;
    assert.equal(sight(s,world).hold,'Traffic crossing');
    assert.equal(sight(s,world,0).target,-1);
    const civilian=s.actors[0].id;
    stepTraffic(s,world,[0,0],true,0);
    assert.deepEqual([s.shots,s.hits,s.kills,s.nextPulse,s.vehicle.hull,s.hotUntil],[0,0,0,0,100,300]);
    assert.equal(s.actors[0].id,civilian);
    assert.equal(s.effects.length,0);
    s.actors[0].position=[2,-25];
    assert.equal(crossing(s,[0,0],[0,-60]),true);
    s.actors[0].position=[0,-75];
    assert.equal(sight(s,world).target,2);
    stepTraffic(s,world,[0,0],true);
    assert.equal(s.hits,1);
  }
});

test('Civilians brake on approach. A cab collision slows the cab without an explosion or kill',()=>{
  const {s,world}=scenario();
  Object.assign(s.actors[0],{position:[0,-4.01],axis:1,sign:1,lane:0});
  const id=s.actors[0].id;
  stepTraffic(s,world,[0,0],false);
  assert.equal(s.actors[0].id,id);
  assert.deepEqual(s.actors[0].position,[0,-4.01]);
  s.vehicle.speed=10;s.vehicle.position=[0,-.1];
  stepTraffic(s,world,[0,0],false);
  assert.equal(s.vehicle.speed,6.3);
  assert.equal(s.kills,0);
  assert.notEqual(s.actors[0].id,id);
  // The cleared lane also lets the waiting gunner fire on this tick.
  assert.deepEqual(s.effects.map(e=>e.kind),['impact','incoming']);
});

test('Comet resolves at most two clear locks in a single trigger and never fires blind',()=>{
  const {s,world}=scenario();
  s.weapon='comet';
  s.actors[0].position=[6,-25];
  s.actors[5].position=[-8,-170];
  s.actors[6].position=[9,-190];
  stepTraffic(s,world,[0,0],true);
  assert.deepEqual([s.shots,s.hits,s.kills,s.nextPulse],[1,1,2,272]);
  assert.equal(s.effects.filter(e=>e.kind==='trail').length,1);
  assert.ok(s.effects.filter(e=>e.kind==='blast').every(e=>e.model!=='traffic'));
  assert.equal(sight(s,world,240).hold,'No lock');
  stepTraffic(s,world,[0,0],true);
  assert.equal(s.shots,1);
  s.tick=272;
  stepTraffic(s,world,[0,0],true,240);
  assert.equal(s.shots,1);
});

test('V4 earns five fares, buys Comet, fires and replays. V3 keeps its transactions and rules',()=>{
  assert.deepEqual(ACTIONS.slice(0,14),['fare0','fare1','fare2','release','pulse','arc','nova','brakes','armor','motor','repair','title','tow','roam']);
  const legacy=Shift.night(),run=Shift.afterglow();
  assert.equal(legacy.act('comet'),false);
  assert.equal(JSON.parse(legacy.export()).rules,'seclusion.shift.v3');
  assert.throws(()=>checkNight({...run.state,parts:['pulse','comet']},run.world),/SHIFT-COMET/);
  const initial=run.export();
  assert.equal(JSON.parse(initial).rules,'seclusion.shift.v4');
  assert.throws(()=>Shift.restore(initial.replace('shift.v4','shift.v3')));
  assert.match(rejection({...run.state,fares:5},'comet'),/Need 950/);
  for(let i=0;i<18000 && run.state.fares<5;i++){
    if(run.state.phase==='stranded')assert.ok(run.act('tow'));
    const {bearing}=directions(run.world,run.state);
    const turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const steer=Math.abs(turn)<.021?0:Math.sign(turn),brake=Math.abs(turn)>.15;
    run.step({steer,brake,forward:brake?0:1,fire:false});
    if(run.state.fares===4 && run.state.credits>=950)assert.equal(run.act('comet'),false);
  }
  const before=run.state;
  assert.equal(before.fares,5);
  assert.ok(run.act('comet'));
  assert.equal(run.state.credits,before.credits-950);
  assert.equal(run.act('comet'),false);
  const fired=run.step({forward:1,brake:false,steer:0,fire:true});
  assert.equal(fired.nextPulse,fired.tick+72);
  assert.equal(fired.hits,1);
  assert.ok(run.act('pulse') && run.act('comet'));
  assert.equal(run.state.nextPulse,fired.nextPulse);
  assert.equal(run.state.credits,before.credits-950);
  assert.equal(Shift.restore(run.export()).export(),run.export());
  run.restart();
  assert.equal(run.export(),initial);
},30000);
