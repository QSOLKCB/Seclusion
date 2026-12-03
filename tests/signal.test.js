import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {SignalLost,verifySignal} from '../src/signal/state.js';
import {PAD,PAD_EXIT,SURVEY} from '../src/air/scene.js';
import {airClear,canLaunch,canLand,initialAircraft,flightStep,PAD_HEIGHT,AIR_CEILING} from '../src/air/flight.js';
const idle=[0,0,0,0,0,0,0,0,0,0],use=[0,0,0,0,1,0,0,0,0,0],walk=[0,1,0,0,0,0,0,0,0,0],back=[0,-1,0,0,0,0,0,0,0,0],brake=[0,0,0,0,0,1,0,0,0,0],fire=[0,0,0,0,0,0,1,0,0,0],up=[0,0,0,0,0,0,0,0,1,0],down=[0,0,0,0,0,0,0,0,-1,0];
function until(r,c,p,max=2500){for(let i=0;i<max&&!p(r.state);i++)r.step(c);assert.ok(p(r.state),'bounded target');}
function approach(){
 const r=new SignalLost();r.step(use);until(r,walk,s=>s.position[1]<=21.7);r.step(use);assert.equal(r.state.mode,'street');
 until(r,walk,s=>s.position[1]<=-19.6);until(r,brake,s=>s.vehicle.speed===0);r.step(use);assert.equal(r.state.credits,150);
 r.step(use);assert.equal(r.state.mode,'ground');until(r,walk,s=>s.position[1]<=-25.8);r.step(use);assert.equal(r.state.annex.status,'breach');
 until(r,walk,s=>s.position[1]<=-28);until(r,fire,s=>s.annex.guardHP===0);until(r,walk,s=>s.position[1]<=-30.8);r.step(use);assert.deepEqual(r.state.inventory,['relay-core']);
 until(r,back,s=>s.position[1]>=s.vehicle.position[1]-1);r.step(use);assert.equal(r.state.annex.status,'returned');
 r.step(use);assert.equal(r.state.mode,'ground');until(r,walk,s=>s.position[1]<=-22.8);return r;
}
function launch(){const r=approach();r.step(use);assert.equal(r.state.mode,'air');assert.equal(r.state.aircraft.pilot,r.state.player);return r;}
function land(damage=false){
 const r=launch(),original=r.state;if(damage)until(r,back,s=>s.notice==='air-impact',300);until(r,up,s=>s.aircraft.altitude>=14);until(r,walk,s=>s.position[1]<=-45.5);until(r,brake,s=>s.aircraft.speed===0);
 assert.equal(r.state.aircraft.mission,'surveyed');assert.ok(r.state.position[1]<-36);
 until(r,back,s=>s.position[1]>=-24.3);until(r,brake,s=>s.aircraft.speed===0);until(r,down,s=>s.aircraft.altitude<=1.3);r.step(use);
 assert.equal(r.state.mode,'ground');assert.equal(r.state.aircraft.mission,'complete');assert.equal(r.state.aircraft.pilot,null);assert.deepEqual(r.state.position,PAD_EXIT);
 assert.deepEqual(r.state.vehicle,original.vehicle);assert.deepEqual(r.state.inventory,original.inventory);assert.deepEqual(r.state.weapon,original.weapon);assert.equal(r.state.health,original.health);assert.equal(r.state.credits,150);
 assert.equal(r.state.aircraft.hull,damage?95:100);return r;
}

import {STORY_ACTION as A,SEQUENCE,storyAction,initialStory} from '../src/signal/story.js';
import {encodeSave,decodeSave,importCampaign,loadLegacy,saveLocal,loadLocal,SLOT,BACKUP,QUARANTINE,LEGACY_SLOT,LEGACY_BACKUP} from '../src/signal/save.js';
import {Underworld} from '../src/underworld/state.js';
import {encodeSave as legacySave} from '../src/underworld/save.js';
const action=n=>[0,0,0,0,0,0,0,0,0,n];
function solve(r){r.step(action(A.connect));assert.equal(r.state.story.connected,true);for(const n of SEQUENCE)r.step(action(n));assert.equal(r.state.story.decoded,true);}
function oldRun(r){const record=JSON.parse(r.exportRun()),old=new Underworld(record.seed);for(const c of record.commands)old.step(c);return old;}
test('all three domains yield ordered evidence; wrong carrier retries; Guild conclusion once',()=>{
 const r=land();assert.equal(r.state.story.logs,7);assert.equal(r.state.story.decoded,false);
 r.step(action(A.connect));r.step(action(A.amber));assert.equal(r.state.story.failures,1);assert.equal(r.state.story.progress,0);
 r.step(action(A.guild));assert.equal(r.state.notice,'decode-required');assert.equal(r.state.credits,150);
 solve(r);r.step(action(A.guild));assert.equal(r.state.story.ending,'guild');assert.equal(r.state.credits,210);assert.equal(r.state.economy.xp,160);assert.deepEqual(r.state.economy.factions,{guild:3,syndicate:-1});
 for(let i=0;i<1000;i++)r.step(action(i%2?A.guild:A.circuit));
 assert.equal(r.state.credits,210);assert.equal(r.state.economy.earned-r.state.economy.spent,210);assert.equal(r.state.story.ending,'guild');assert.deepEqual(r.state.inventory,['relay-core']);assert.deepEqual(verifySignal(r.exportRun()),r.state);
});
test('alternative faction reward is exclusive; no loss of craft, health or core',()=>{
 const r=land(),before=r.state;solve(r);r.step(action(A.circuit));assert.equal(r.state.story.ending,'circuit');assert.equal(r.state.credits,250);assert.deepEqual(r.state.economy.factions,{guild:0,syndicate:2});
 assert.deepEqual(r.state.vehicle,before.vehicle);assert.deepEqual(r.state.aircraft,before.aircraft);assert.equal(r.state.health,before.health);assert.deepEqual(r.state.inventory,before.inventory);
 r.step(action(A.guild));assert.equal(r.state.credits,250);
});
test('story actions reject outside terminal, before evidence and in vehicles; bad inputs atomic',()=>{
 const r=new SignalLost();r.step(action(A.connect));assert.equal(r.state.notice,'terminal-required');assert.deepEqual(r.state.story,initialStory());r.step(use);assert.equal(r.state.story.logs,1);
 const remote={...r.state,mode:'street'};assert.equal(storyAction(remote,A.connect,true).notice,'terminal-required');assert.equal(storyAction(r.state,A.connect,true).notice,'signal-incomplete');
 const v=launch(),old=v.state.aircraft;v.step(action(A.connect));assert.equal(v.state.notice,'terminal-required');assert.deepEqual(v.state.aircraft,old);
 const before=r.exportRun();assert.throws(()=>r.step(action(15)));assert.equal(r.exportRun(),before);
});
test('disconnect and walking away reset unfinished sequence, decoded archive survives reconnect',()=>{
 const r=land();r.step(action(A.connect));r.step(action(A.violet));r.step(action(A.disconnect));assert.equal(r.state.story.progress,0);assert.equal(r.state.story.connected,false);
 r.step(action(A.connect));r.step(action(A.violet));for(let i=0;i<30;i++)r.step(walk);
 assert.equal(r.state.story.connected,false);assert.equal(r.state.story.progress,0);
 for(let i=0;i<30;i++)r.step(back);solve(r);r.step(action(A.disconnect));assert.equal(r.state.story.decoded,true);r.step(action(A.connect));r.step(action(A.circuit));assert.equal(r.state.story.ending,'circuit');
});
test('mid-puzzle save round trip and deterministic continuation; tampered narrative rejects',()=>{
 const r=land();r.step(action(A.connect));r.step(action(A.violet));
 const copy=decodeSave(encodeSave(r));assert.equal(copy.exportRun(),r.exportRun());
 for(const n of [A.amber,A.cyan,A.guild]){r.step(action(n));copy.step(action(n));}
 assert.equal(copy.exportRun(),r.exportRun());
 const bad=JSON.parse(encodeSave(r));bad.replay.result.story.ending='circuit';assert.throws(()=>decodeSave(JSON.stringify(bad)));
});
test('SEC-005 replay and save migration preserve full historical state and derive evidence',()=>{
 const r=land(),old=oldRun(r),raw=legacySave(old);
 for(const input of [raw,old.exportRun()]){
  const upgraded=importCampaign(input),{story,...projected}=upgraded.state;
  assert.deepEqual(projected,old.state);assert.equal(story.logs,7);assert.equal(story.decoded,false);assert.equal(upgraded.exportRun(),r.exportRun());
 }
 const data=new Map([[LEGACY_SLOT,raw],[LEGACY_BACKUP,raw]]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const upgraded=loadLegacy(storage);saveLocal(storage,upgraded);assert.equal(data.get(LEGACY_SLOT),raw);assert.equal(data.get(LEGACY_BACKUP),raw);assert.equal(loadLocal(storage).exportRun(),r.exportRun());
 const bad=JSON.parse(raw);bad.replay.result.credits++;assert.throws(()=>importCampaign(JSON.stringify(bad)));
});
test('v2 recovery can retry identical archived bytes; v1 slots remain untouched',()=>{
 const r=new SignalLost(),data=new Map([[SLOT,'broken'],[LEGACY_SLOT,'legacy'],[LEGACY_BACKUP,'legacy-backup']]);let fail=true;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===SLOT&&fail)throw Error('quota');data.set(k,v);}};
 assert.throws(()=>saveLocal(storage,r,{recover:true}),/quota/);assert.equal(data.get(QUARANTINE),'broken');fail=false;saveLocal(storage,r,{recover:true});assert.equal(loadLocal(storage).exportRun(),r.exportRun());
 assert.equal(data.get(LEGACY_SLOT),'legacy');assert.equal(data.get(LEGACY_BACKUP),'legacy-backup');
 data.set(SLOT,'different');assert.throws(()=>saveLocal(storage,r,{recover:true}),/different data/);assert.equal(data.get(QUARANTINE),'broken');
});
