// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,HOSTILE_RULES} from '../src/city/state.js';
import {stepHostiles,assertHostiles,hostileLineClear} from '../src/hostile/combat.js';
import {CLASSES} from '../src/hostile/catalogue.js';
import {solidConflict} from '../src/playability/actors.js';
test('a blocked alerted actor respects the45-tick navigation budget even when no path exists',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES),index=run.hostileCatalogue.findIndex(a=>a.classId==='drone'),a=run.state.hostile.actors[index];
 let s={...run.state,position:[a.position[0]+25,a.position[2]],hostile:{...run.state.hostile,actors:run.state.hostile.actors.map((q,i)=>i===index?{...q,alertTicks:240}:{...q,hp:0,status:'disabled',cooldown:0})}},calls=0;
 const world={...run.world,queries:{...run.world.queries,clear(){calls++;return false;}}},samples=[];
 for(let tick=0;tick<47;tick++){const before=calls;s=stepHostiles({...s,tick},world,run.hostileCatalogue);samples.push(calls-before);}
 assert.ok(samples[0]>1);assert.equal(samples[1],1);assert.ok(samples[45]>1);assert.equal(samples[46],1);assert.equal(s.hostile.actors[index].navTick,90);
});
test('1000 admitted near-opponent cycles retain separation, bounded motion and environmental attack occlusion',()=>{
 const run=new Seclusion(2096,HOSTILE_RULES),base=run.state,world=run.world,catalogue=run.hostileCatalogue;let observed=0,occluded=0;
 for(let cycle=0;cycle<1000;cycle++){
  const index=cycle%catalogue.length,record=catalogue[index],spec=CLASSES[record.classId],air=spec.mode==='air',d=spec.minRange+4;
  const positions=[[d,0],[-d,0],[0,d],[0,-d]].map(([x,z])=>[record.home[0]+x,air?record.home[1]:.9,record.home[2]+z]);
  const target=positions.find(p=>world.queries.clear(p,p,air?[1.45,.55,1.45]:[.3,.9,.3]));if(!target)continue;
  let s={...base,tick:cycle*10,mode:air?'air':'ground',position:[target[0],target[2]],aircraft:air?{...base.aircraft,position:[target[0],target[2]],altitude:target[1],pilot:base.player}:base.aircraft,
   hostile:{...base.hostile,kills:catalogue.length-1,actors:base.hostile.actors.map((a,i)=>i===index?{...a,alertTicks:120}:{...a,hp:0,status:'disabled'})}};
  for(let tick=0;tick<4;tick++){
   const before=s,a=before.hostile.actors[index],visible=hostileLineClear(world,before,a.position,target,air?'parked-air':'');s=stepHostiles({...s,tick:s.tick+1},world,catalogue);
   assertHostiles(before,s,world,catalogue);assert.equal(solidConflict(s),null);const moved=Math.hypot(...a.position.map((n,i)=>n-s.hostile.actors[index].position[i]));assert.ok(moved<=spec.speed/60+.000002);
   if(!visible){assert.equal(s.health,before.health);assert.equal(s.aircraft.hull,before.aircraft.hull);occluded++;}observed++;
  }
 }
 assert.ok(observed>=3000);assert.ok(occluded>0);
});
