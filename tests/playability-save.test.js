import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,PLAYABILITY_RULES,PATROL_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,loadLocal,PLAYABILITY_SLOT,PATROL_SLOT} from '../src/city/save.js';
test('current save slot restores independent resource ownership without changing the historical slot',()=>{
 const storage=new Map(),local={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 const old=new Seclusion(2096,PATROL_RULES);saveLocal(local,old);const historical=local.getItem(PATROL_SLOT);
 const run=new Seclusion(2096,PLAYABILITY_RULES);run.step([0,0,0,0,0,0,1,0,0,0]);
 saveLocal(local,run);const raw=local.getItem(PLAYABILITY_SLOT);
 assert.equal(JSON.parse(raw).version,9);assert.equal(local.getItem(PATROL_SLOT),historical);
 assert.deepEqual(loadLocal(local,false,PLAYABILITY_SLOT).state,run.state);
 assert.equal(decodeSave(historical).edition,PATROL_RULES);
 const forged=JSON.parse(raw);forged.replay.result.playability.mounted.road.reserve++;
 assert.throws(()=>decodeSave(JSON.stringify(forged)),/mismatch/);
 assert.equal(encodeSave(run),raw);
});
