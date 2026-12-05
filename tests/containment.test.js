import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {route,WORKLOAD} from '../src/lab/fixture.js';
import {RENDER_WORKLOAD,renderPose,cameraRecord} from '../src/lab/profiles.js';
test('SEC-009 airborne survey observatory faces city without mutating the accepted route',()=>{
 const {poses,run}=route(),before=run.exportRun(),old=poses.air;
 assert.equal(old.mode,'air');assert.equal(old.aircraft.mission,'surveyed');
 const snapshot=JSON.stringify(old),p=renderPose('air',poses);
 assert.equal(WORKLOAD,'sec-009-route.v1');assert.equal(RENDER_WORKLOAD,'sec-009-render.v2');
 assert.equal(p.position,old.position);assert.equal(p.aircraft,old.aircraft);
 assert.equal(p.yaw,Math.PI);assert.equal(p.pitch,-.55);
 assert.ok(old.position[1]<-36);assert.ok(-Math.cos(p.yaw)>0);assert.ok(Math.sin(p.pitch)<0);
 assert.deepEqual(cameraRecord(p),{position:[old.position[0],old.aircraft.altitude+.2,old.position[1]],yaw:Math.PI,pitch:-.55});
 assert.equal(JSON.stringify(old),snapshot);assert.equal(run.exportRun(),before);
 for(const id of ['ground','street','annex'])assert.equal(renderPose(id,poses),poses[id]);
 assert.throws(()=>renderPose('unknown',poses));
});
