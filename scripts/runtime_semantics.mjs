// SPDX-License-Identifier: Apache-2.0
// BUN-001 cross-runtime fixture; observations only, never changes gameplay state.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cityFixtures} from '../src/lab/city-fixtures.js';
import {Seclusion,restoreRun,ARMOURY_RULES,PATROL_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave} from '../src/city/save.js';
import {C,route} from '../src/lab/fixture.js';
import {patrolCenter} from '../src/city/patrols.js';
const sha=text=>createHash('sha256').update(text).digest('hex');
const rows=[];
function record(id,run){
 const replay=run.exportRun(),save=encodeSave(run);
 assert.equal(restoreRun(replay).exportRun(),replay);
 assert.equal(decodeSave(save).exportRun(),replay);
 rows.push({id,rules:run.edition,ticks:run.state.tick,replaySha256:sha(replay),saveSha256:sha(save)});
}
for(const [id,replay] of Object.entries(cityFixtures()))record(id,restoreRun(replay));
const commands=JSON.parse(route().run.exportRun()).commands;
for(const edition of [ARMOURY_RULES,PATROL_RULES]){
 const run=new Seclusion(2096,edition);
 for(const c of commands)run.step(c);
 record(edition,run);
}
const legacy=restoreRun(cityFixtures().exchange);
const equipped=Seclusion.continueLegacy(legacy);
record('v3-to-v4-anchor',equipped);
record('v4-to-v5-anchor',Seclusion.continuePatrol(equipped));
const encounter=new Seclusion(2096,PATROL_RULES);
for(let i=0;i<40&&encounter.state.position[0]>-2.4;i++)encounter.step([-1,0,0,0,0,0,0,0,0,0]);
for(let i=0;i<300&&encounter.state.patrols[0].hp>0;i++){
 const s=encounter.state,p=patrolCenter(0,s.tick+1);
 const angle=Math.atan2(s.position[0]-p[0],s.position[1]-p[2])-s.yaw;
 const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
 encounter.step([0,0,Math.max(-127,Math.min(127,Math.round(delta/.004))),0,0,0,Number(Math.abs(delta)<=.508),0,0,0]);
}
assert.equal(encounter.state.patrols[0].hp,0);
for(let i=0;i<160;i++)encounter.step(C.idle);
record('defeated-patrol',encounter);
console.log(JSON.stringify({format:'seclusion.runtime-semantics.v1',fixture:'bun-001-city-and-anchors.v1',rows},null,2));
