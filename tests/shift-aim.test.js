// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {shotFeedback} from '../src/shift/sight.js';
import {drivingInput} from '../src/shift/controls.js';
import {Shift} from '../src/shift/run.js';
import {AIM_LIMIT,AIM_UNIT,sight,sightLine} from '../src/shift/aim.js';

const world={clearGround:()=>true};
const car=(x,z,kind='ram')=>({position:[x,z],kind});
const scene=(actors,yaw=0)=>({vehicle:{position:[0,0],yaw},actors});

test('Windscreen projection keeps manual aim inside the glass at different aspect ratios',()=>{
  for(const aspect of [.42,.75,1,1.6,2.3,4]){
    const {fov,limit,aimAt}=sightLine(aspect);
    const extent=aspect*Math.tan(fov*Math.PI/360);
    assert.ok(limit<=AIM_LIMIT && Math.tan(limit*AIM_UNIT)/extent<=.92);
    assert.equal(aimAt(-2),-limit);
    assert.equal(aimAt(2),limit);
    for(let i=-limit;i<=limit;i++)assert.equal(aimAt(Math.tan(i*AIM_UNIT)/extent),i);
  }
});

test('A driver can select a different car without turning, including after a quarter turn',()=>{
  const actors=[car(-6,-20),car(15,-60),car(0,-15,'traffic'),car(0,15)];
  const s=scene(actors);
  assert.equal(sight(s,world).target,0);
  assert.equal(sight(s,world,56).target,1);
  assert.equal(sight(s,world,-67).target,0);
  assert.equal(sight(s,world,0).target,-1);
  assert.equal(sight(scene(actors.map(({position:[x,z],kind})=>car(z,-x,kind)),Math.PI/2),world,56).target,1);
  assert.equal(s.vehicle.yaw,0);
});

test('The sight respects occlusion, the range limit, stable ties and the width of nearby cars',()=>{
  const s=scene([car(0,-145),car(0,-60),car(0,-30),car(.8,-9),car(-.8,-9)]);
  assert.equal(sight(s,world,0).target,2);
  const blocked={clearGround:(_,goal)=>goal[1]!==-30};
  assert.equal(sight(s,blocked,0).target,1);
  assert.equal(sight(scene([s.actors[0]]),world,0).target,-1);
  assert.equal(sight(scene(s.actors.slice(3)),world,0).target,0);
  assert.equal(sight(s,{clearGround:()=>false},0).target,-1);
});

test('Manual hits match the sight, respect cooldown and do not change steering or pass a wall',()=>{
  const shot=aim=>({forward:0,steer:0,brake:false,fire:true,aim});
  const run=new Shift();
  const initial=run.state, lock=sight(initial,run.world,-19);
  assert.ok(lock.target>=0);
  const wanted=initial.actors[lock.target];
  const hit=run.step(shot(-19));
  assert.equal(hit.hits,1);
  assert.equal(hit.credits,5);
  assert.equal(hit.vehicle.yaw,initial.vehicle.yaw);
  assert.deepEqual(hit.effects.find(e=>e.kind==='hit').position,wanted.position);
  assert.equal(hit.actors[lock.target].hp,wanted.hp-1);
  for(let i=0;i<8;i++)assert.equal(run.step(shot(167)).shots,1);
  const miss=run.step(shot(167));
  assert.equal(miss.shots,2);
  assert.equal(miss.hits,1);
  assert.equal(miss.credits,5);
  const beam=miss.effects.find(e=>e.kind==='shot' && e.tick===miss.tick);
  assert.ok(beam.position[0]>0 && beam.position[1]<0);
  assert.ok(Math.hypot(...beam.position)<144);
  assert.ok(run.world.clearGround(beam.from,beam.position,0));
  assert.equal(run.world.clearGround(beam.from,beam.position.map(n=>n*1.01),0),false);
});

test('A miss clears the previous hit marker immediately, even during rapid fire',()=>{
  const run=new Shift();
  const fire=aim=>run.step({forward:0,steer:0,brake:false,fire:true,aim});
  assert.deepEqual(shotFeedback(fire(-19)),{hit:true,text:'HIT +5'});
  for(let i=0;i<8;i++)assert.ok(shotFeedback(fire(167)).hit);
  assert.deepEqual(shotFeedback(fire(167)),{hit:false,text:'PULSE'});
  assert.equal(run.state.hits,1);
  for(let i=0;i<5;i++)fire(167);
  assert.deepEqual(shotFeedback(run.state),{hit:false,text:''});
  const blast={kind:'blast',tick:1,position:[-5,-60]};
  const effects=[{...blast,kind:'shot'},{...blast,kind:'hit'},blast];
  assert.deepEqual(shotFeedback({effects,tick:17}),{hit:true,text:'DOWN +30'});
  assert.deepEqual(shotFeedback({effects,tick:18}),{hit:false,text:''});
});

test('A deflected right stick cannot block driving or override assist on cockpit entry',()=>{
  const pad={mapping:'standard',buttons:[],axes:[0,0,.4]};
  const props={window:new EventTarget(),document:{querySelectorAll:()=>[]},navigator:{getGamepads:()=>[pad]}};
  const originals=Object.fromEntries(Object.keys(props).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    Object.assign(globalThis,props);
    const road=Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:800});
    const input=drivingInput(road,()=>true);
    input.command();
    pad.buttons[7]={pressed:true};
    assert.equal(input.command().forward,1);
    pad.axes[2]=.2;
    input.setCockpit(true);
    assert.equal(input.command().forward,1);
    assert.equal(input.aim,undefined);
    pad.axes[2]=0;
    input.command();
    pad.axes[2]=.8;
    input.command();
    assert.ok(input.aim>0);
    input.assist();
    input.command();
    assert.equal(input.aim,undefined);
    pad.buttons[7].pressed=false;
    input.reset();
    assert.equal(input.command().forward,0);
    assert.equal(input.aim,undefined);
  }finally{
    for(const key of Object.keys(props)){
      if(originals[key])Object.defineProperty(globalThis,key,originals[key]);
      else delete globalThis[key];
    }
  }
});
