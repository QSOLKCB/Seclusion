// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion} from '../src/city/state.js';
import {encodeSave} from '../src/city/save.js';
import {endingSources} from '../src/lab/long-night-sources.js';
import {openLongNight,restoreLongNight,LONG_NIGHT_FORMAT,PLAYABLE_NIGHT_FORMAT,PLAYABLE_NIGHT_SLOT,LONG_NIGHT_SLOT} from '../src/long-night/campaign.js';
import {finishNightOperation} from '../src/lab/long-night-route.js';
import {finishPlayableNightOperation} from '../src/lab/playable-night-route.js';
import {chapterBoard,chapterDismount} from '../src/lab/chapter-fixtures.js';
import {restoreLinkedChapter} from '../src/foundry/linked-chapter.js';
import {opponentBody,courierBody} from '../src/foundry/opponent-bodies.js';
import {overlaps,sweepClear} from '../src/playability/actors.js';
import {solidChapterGeometry} from '../src/foundry/solid-opposition.js';

const command=changes=>Object.assign(Array(10).fill(0),changes),idle=command({});
let source;
function currentSource(){return source??=encodeSave(Seclusion.continuePlayability(endingSources('guild')[4]));}
test('current city continuation selects v10 and preserves mounted ownership in a separate journal slot',async()=>{
 const night=await openLongNight(currentSource()),old=await openLongNight(encodeSave(endingSources('guild')[4]));
 assert.equal(night.format,PLAYABLE_NIGHT_FORMAT);assert.equal(old.format,LONG_NIGHT_FORMAT);
 const storage=new Map([[LONG_NIGHT_SLOT,await old.export()]]),store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const run=await night.start('lamp-nine'),initial=run.state.weapon;
 chapterBoard(run,'road');const mount=run.state.mounted.road;
 run.step(command({2:80,3:30,6:1}));
 assert.equal(run.state.mounted.road.mag,mount.mag-1);assert.equal(run.state.mounted.road.shots,mount.shots+1);
 assert.equal(run.state.weapon.shots,initial.shots);assert.equal(run.state.weapon.mag,initial.mag);
 assert.equal(run.state.road.yaw,0);assert.notEqual(run.state.mounted.road.yaw,0);
 run.step(command({7:1}));assert.equal(run.state.mounted.road.reloadLeft,36);
 for(let i=0;i<36;i++)run.step(idle);
 assert.equal(run.state.mounted.road.mag,12);assert.equal(run.state.mounted.road.reserve,mount.reserve-1);
 chapterDismount(run);const wire=await night.save(store),back=await restoreLongNight(wire);
 assert.equal(storage.get(PLAYABLE_NIGHT_SLOT),wire);assert.equal(storage.get(LONG_NIGHT_SLOT),await old.export());
 assert.deepEqual(back.state.mounted,night.state.mounted);assert.equal(await back.export(),wire);
 assert.equal(restoreLinkedChapter(run.exportRun()).exportRun(),run.exportRun());
 const corrupt=JSON.parse(wire);corrupt.format=LONG_NIGHT_FORMAT;await assert.rejects(restoreLongNight(JSON.stringify(corrupt)),/rules/);
},30000);

test('solid chapter opponent cannot cross courier, wall or vehicle; ground contact and hit use one pose',async()=>{
 const night=await openLongNight(currentSource()),run=await night.start('printed-shift'),stop={};
 try{finishNightOperation(run,'guild',node=>{if(node.op==='defeat')throw stop;});}catch(e){if(e!==stop)throw e;}
 assert.ok(run.state.actor);assert.equal(run.solid,true);
 for(let i=0;i<180;i++){
  const s=run.state,[x,,z]=s.actor.position,yaw=Math.atan2(s.position[0]-x,s.position[1]-z),delta=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw));
  run.step(command({1:1,2:Math.max(-127,Math.min(127,Math.round(delta/.004)))}));
  assert.equal(overlaps(courierBody(run.state),opponentBody(run.state.actor)),false);
 }
 const s=run.state,geo=solidChapterGeometry(run.compiled,s),[x,,z]=s.actor.position;
 assert.equal(geo.clearGround([x,z-4],[x,z+4],.3),false);
 assert.equal(geo.clearGround([x-4,z],[x+4,z],2),false);
 assert.equal(sweepClear([x,8,z-4],[x,8,z+4],[1.45,.55,1.45],[opponentBody(s.actor)]),true);
 const actorBefore=s.actor;
 for(let i=0;i<300&&run.state.actor;i++){
  const s=run.state,[x,y,z]=s.actor.position,dx=x-s.position[0],dz=z-s.position[1],yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(y-1.59,Math.hypot(dx,dz));
  const delta=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw)),q=v=>Math.max(-127,Math.min(127,Math.round(v/.004)));
  run.step(command({2:q(delta),3:q(pitch-s.pitch),6:1,7:s.weapon.mag?0:1}));
 }
 assert.equal(run.state.actor,null);assert.notEqual(run.state.node,actorBefore.node);
 assert.equal(restoreLinkedChapter(run.exportRun()).exportRun(),run.exportRun());
},30000);

test('current foot operation clears and rewards once, with mounted ammunition unchanged',async()=>{
 const night=await openLongNight(currentSource()),mounted=night.state.mounted,run=await night.start('lamp-nine');
 finishNightOperation(run);await night.advance();
 assert.deepEqual(night.state.mounted,mounted);assert.deepEqual(night.state.completed,['lamp-nine']);
 await assert.rejects(night.start('lamp-nine'));
 const wire=await night.export();assert.equal(await (await restoreLongNight(wire)).export(),wire);
},30000);

test('both current faction routes complete all eight assignments across ground, road and air and replay exactly',async()=>{
 for(const faction of ['guild','circuit']){
  const night=await openLongNight(encodeSave(Seclusion.continuePlayability(endingSources(faction)[4]))),visited=new Set();
  while(night.available.length){
   const op=night.available[0];
   while(!night.quoteStart(op.id).ok){
    if(night.quote('provision',op.id).ok)await night.service('provision',op.id);
    else if(night.quote('ammo').ok)await night.service('ammo');
    else throw Error(night.quoteStart(op.id).reason);
   }
   if(night.state.health<75&&night.quote('medical').ok)await night.service('medical');
   const run=await night.start(op.id);
   finishPlayableNightOperation(run,faction,(_node,r)=>visited.add(r.state.mode));
   assert.equal(run.state.phase,'clear');await night.advance();
  }
  assert.equal(night.state.completed.length,8);assert.ok(night.state.ending);assert.ok(night.state.mounted.air.shots>0);
  assert.deepEqual([...visited].sort(),['air','ground','road']);
  const wire=await night.export();assert.equal(await (await restoreLongNight(wire)).export(),wire);
 }
},30000);
