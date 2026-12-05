// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {encodeSave} from '../src/city/save.js';
import {openLongNight,restoreLongNight,loadLongNight,LONG_NIGHT_SLOT} from '../src/long-night/campaign.js';
import {fittedEnding,endingSources} from '../src/lab/long-night-sources.js';
import {reachNightCheckpoint,wreckAircraft} from '../src/lab/long-night-fixtures.js';
import {finishNightOperation} from '../src/lab/long-night-route.js';
import {boardCar} from '../src/lab/free-city-fixtures.js';
import {C} from '../src/lab/fixture.js';

const base=new Map(),idle=Object.freeze([0,0,0,0,0,0,0,0,0,0]);
function source(faction='guild'){
 if(!base.has(faction))base.set(faction,encodeSave(faction==='guild'?fittedEnding():endingSources(faction)[2]));
 return base.get(faction);
}
function store(){
 const data=new Map();
 return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
test('actual optional delivery retains full inherited hold and ownership, spends once and credits exactly one verified reward',async()=>{
 const s=await openLongNight(source()),initial=s.state,full=await s.export();
 const q=s.quote('ammo');assert.ok(q.ok);assert.equal(q.cost,24);assert.equal(await s.export(),full);
 await s.service('ammo');
 assert.equal(s.state.credits,initial.credits-24);assert.equal(s.state.weapon.reserve,initial.weapon.reserve+6);
 const run=await s.start('lamp-nine');
 assert.equal(run.builds.road.frame,'dray');assert.deepEqual(run.state.gear.owned,initial.gear.owned);
 let carried=false;
 finishNightOperation(run,'guild',(_node,live,stage)=>{if(stage==='objective'&&live.state.item)carried=true;});
 assert.ok(carried);assert.equal(run.state.phase,'clear');const reward=run.earned;
 await s.advance();assert.equal(s.state.credits,initial.credits-24+reward);assert.equal(s.state.earned-s.state.spent,s.state.credits);
 assert.deepEqual(s.state.goods,initial.goods);assert.deepEqual(s.state.sealedCargo,initial.sealedCargo);
 assert.equal(s.state.cargoUnits,s.state.cargoCapacity);assert.equal(s.state.item,null);
 assert.deepEqual(s.state.machines,initial.machines);assert.deepEqual(s.state.gear.owned,initial.gear.owned);
 await assert.rejects(s.start('lamp-nine'),/unavailable/);assert.deepEqual(s.state.completed,['lamp-nine']);
 const wire=await s.export(),back=await restoreLongNight(wire);assert.equal(await back.export(),wire);
 assert.deepEqual(back.state,s.state);
 assert.equal(back.originalCity(),source());assert.equal(s.originalCity(),source());
});

test('a real airborne loss and explicit retry reconstruct the prior authored waypoint and preserve failure history',async()=>{
 const s=await openLongNight(source('circuit')),r=await s.start('printed-shift');
 const checkpoint=reachNightCheckpoint(r,'circuit'),wire=await s.checkpoint();
 const signature=JSON.stringify(checkpoint);
 wreckAircraft(r);await s.advance();assert.equal(s.state.phase,'failed');assert.equal(s.state.airHull,0);
 const lost=await s.export(),restored=await restoreLongNight(lost);
 assert.equal(restored.state.airHull,0);assert.deepEqual(restored.state.completed,[]);
 await restored.retry();assert.equal(JSON.stringify(restored.active.state),signature);
 assert.deepEqual(restored.active.carry,(await restoreLongNight(wire)).active.carry);
 const retried=await restored.export(),rows=JSON.parse(retried).events;
 assert.deepEqual(rows.map(e=>e.type),['dispatch','failure','retry']);assert.equal(rows.at(-1).checkpoint.node,checkpoint.checkpoint);
 assert.equal(await (await restoreLongNight(retried)).export(),retried);
},30000);
test('a verified 18,000 tick operation continues its current objective, ownership, pose and exact replay across save',async()=>{
 const s=await openLongNight(source('circuit')),r=await s.start('lamp-nine');
 for(let i=0;i<18000;i++)r.step(idle);assert.equal(r.state.phase,'checkpoint');
 const before=r.state;await s.advance();assert.equal(s.active.segment.index,1);assert.equal(s.active.state.tick,18000);
 assert.deepEqual(s.active.state.position,before.position);assert.equal(s.active.state.node,before.node);assert.deepEqual(s.active.carry,r.carry);
 s.active.step(idle);const text=await s.export(),back=await restoreLongNight(text);
 assert.equal(back.state.operationTick,18001);assert.equal(back.state.segmentIndex,1);assert.equal(await back.export(),text);
},30000);
test('missing, substituted and stale official event, command prefix, content, result and anchor evidence is rejected',async()=>{
 const s=await openLongNight(source()),r=await s.start('lamp-nine');r.step(idle);
 const wire=await s.export(),initial=JSON.parse(wire);
 for(const corrupt of [
   x=>{x.content='0'.repeat(64);},x=>{x.anchor.replay.result.credits++;},x=>{x.events.shift();},
   x=>{x.events[0].previous='0'.repeat(64);},x=>{x.events[0].chapter='wrong';},x=>{x.events.push(x.events[0]);},
   x=>{x.pending=null;},x=>{x.pending.operation='printed-shift';},x=>{x.pending.segment=2;},x=>{x.pending.startTick=123;},
   x=>{x.pending.commands=[Array(10).fill(100)];},x=>{x.pending.after='0'.repeat(64);},x=>{x.tip='0'.repeat(64);},x=>{x.result='0'.repeat(64);},
 ]){const other=structuredClone(initial);corrupt(other);await assert.rejects(restoreLongNight(JSON.stringify(other)));}
 assert.equal(await s.export(),wire);
},30000);
test('storage retains a newer verified live prefix, backup, damaged data and the established v3–v7 slots',async()=>{
 const a=await openLongNight(source()),storage=store();storage.setItem('seclusion.campaign.v7',source());
 const r=await a.start('lamp-nine');r.step(idle);const first=await a.save(storage);
 const stale=await restoreLongNight(first);r.step(idle);const second=await a.save(storage);
 assert.equal(storage.getItem(LONG_NIGHT_SLOT+'.backup'),first);
 await assert.rejects(stale.save(storage),/newer|different/);
 const fork=await restoreLongNight(first);fork.active.step([1,0,0,0,0,0,0,0,0,0]);await assert.rejects(fork.save(storage),/newer|different/);
 assert.equal(storage.getItem(LONG_NIGHT_SLOT),second);assert.equal((await loadLongNight(storage,true)).state.operationTick,1);
 storage.setItem(LONG_NIGHT_SLOT,'damaged source');
 await assert.rejects(a.save(storage),/Damaged/);assert.equal(storage.getItem(LONG_NIGHT_SLOT),'damaged source');
 await a.save(storage,{recover:true});assert.equal(storage.getItem(LONG_NIGHT_SLOT+'.damaged'),'damaged source');
 assert.equal(storage.getItem('seclusion.campaign.v7'),source());
 const quota={getItem:()=>null,setItem(){throw Error('quota exceeded');}};
 await assert.rejects(a.save(quota),/quota/);assert.equal(await a.export(),second);
},30000);

test('bounded official envelope scanning verifies arbitrary whitespace, ordering and escaped strings, and refuses damaged array structure',async()=>{
 const s=await openLongNight(source('circuit')),wire=await s.export(),raw=JSON.parse(wire);
 const reverted=Object.fromEntries(Object.entries(raw).reverse());
 assert.equal(await (await restoreLongNight(JSON.stringify(reverted,null,2))).export(),wire);
 for(const bad of [wire.replace('"events":[]','"events":[,]'),wire.replace('"events":[]','"events":[{},]'),
   wire.replace('"events":[]','"events" : [],"ev\\u0065nts":[]'),wire.replace('"tip":','"unclear":'),
   wire.slice(0,-1),wire+'{}',wire.replace('"pending":null','"pending":{"unclosed":"')]){
   await assert.rejects(restoreLongNight(bad));
 }
});

test('a depleted real v7 courier receives one recorded assignment allotment and cannot claim it on another dispatch',async()=>{
 const city=endingSources('guild')[4],mag=()=>city.state.weapon.mag,reserve=()=>city.state.weapon.reserve;
 for(let i=0;i<2000&&(mag()||reserve());i++){
   const c=[...idle];c[mag()?6:7]=1;city.step(c);
 }
 assert.equal(mag()+reserve(),0);
 const s=await openLongNight(encodeSave(city)),prior=s.state;
 assert.equal(s.quoteStart('printed-shift').ok,false);await assert.rejects(s.start('printed-shift'),/rounds/);
 assert.equal(s.quoteStart('lamp-nine').ok,true);
 const optional=await s.start('lamp-nine');optional.step(idle);
 await s.withdraw();assert.deepEqual(s.state.completed,[]);assert.equal(s.state.operationId,null);
 const requested=s.quote('provision','printed-shift');assert.ok(requested.ok);assert.equal(requested.cost,0);assert.equal(requested.changes.reserve,6);
 await s.service('provision','printed-shift');assert.equal(s.state.weapon.reserve,6);assert.equal(s.state.weapon.shots,prior.weapon.shots);
 assert.equal(s.state.credits,prior.credits);assert.deepEqual(s.available.map(o=>o.id),['printed-shift']);
 const text=await s.export(),again=await restoreLongNight(text);
 await assert.rejects(again.start('lamp-nine'));await assert.rejects(again.service('provision','printed-shift'));
 const live=await again.start('printed-shift');assert.equal(live.state.weapon.reserve,6);
 reachNightCheckpoint(live,'guild');const original=live.state.checkpoint;assert.ok(original);
 for(let i=0;i<2000&&(live.state.weapon.mag||live.state.weapon.reserve);i++){
   const c=[...idle];c[live.state.weapon.mag?6:7]=1;live.step(c);
 }
 assert.equal(live.state.weapon.mag+live.state.weapon.reserve,0);
 const storage=store(),atCheckpoint=await again.save(storage);
 await again.withdraw();
 assert.deepEqual(again.available.map(o=>o.id),['printed-shift']);assert.equal(again.state.weapon.reserve,6);
 assert.deepEqual(again.state.provisioned,['printed-shift']);await assert.rejects(again.service('provision','printed-shift'));
 const withdrawn=await again.save(storage);assert.equal(storage.getItem(LONG_NIGHT_SLOT+'.backup'),atCheckpoint);
 const replayed=await restoreLongNight(withdrawn);assert.equal(await replayed.export(),withdrawn);
 assert.equal((await replayed.start('printed-shift')).state.tick,0);
 assert.equal(replayed.state.weapon.reserve,6);assert.equal(replayed.state.credits,prior.credits);
},30000);

test('withdrawal seals a failed attempt once and rejects a stale or forged withdrawal prefix',async()=>{
 const s=await openLongNight(source('circuit')),opening=s.state,r=await s.start('printed-shift');
 wreckAircraft(r);await s.advance();assert.equal(s.state.airHull,0);await s.withdraw();
 assert.equal(s.state.airHull,opening.airHull);assert.equal(s.state.phase,'briefing');
 assert.equal(s.state.credits,opening.credits);const wire=await s.export(),raw=JSON.parse(wire);
 assert.deepEqual(raw.events.map(e=>e.type),['dispatch','failure','withdraw']);assert.equal(raw.events.at(-1).commands,null);
 assert.equal(await (await restoreLongNight(wire)).export(),wire);
 raw.events.at(-1).commands=[];await assert.rejects(restoreLongNight(JSON.stringify(raw)));
 await assert.rejects(s.withdraw(),/unfinished/);
 const clear=await s.start('lamp-nine');finishNightOperation(clear,'circuit');
 await assert.rejects(s.withdraw(),/unfinished/);assert.deepEqual(s.state.completed,[]);
},30000);

test('quota failure on any changed slot preserves the exact two earlier saves and damaged archive',async()=>{
 const s=await openLongNight(source('circuit')),r=await s.start('lamp-nine'),db=store();
 const key=LONG_NIGHT_SLOT,backup=key+'.backup',damaged=key+'.damaged';
 const guarded=bad=>({...db,setItem(k,v){if(k===bad)throw Error('quota exceeded');db.setItem(k,v);}});
 r.step(idle);const one=await s.save(db);r.step(idle);const two=await s.save(db);r.step(idle);
 for(const bad of [key,backup]){
   await assert.rejects(s.save(guarded(bad)),/quota/);
   assert.equal(db.getItem(key),two);assert.equal(db.getItem(backup),one);assert.equal(db.getItem(damaged),null);
 }
 db.setItem(backup,'damaged prior generation');
 await assert.rejects(s.save(guarded(damaged),{recover:true}),/quota/);
 assert.equal(db.getItem(key),two);assert.equal(db.getItem(backup),'damaged prior generation');assert.equal(db.getItem(damaged),null);
 await s.save(db,{recover:true});assert.equal(db.getItem(backup),two);assert.equal(db.getItem(damaged),'damaged prior generation');
},30000);

test('a genuinely disabled v7 car permits a foot delivery and requires repair before a road assignment',async()=>{
 const city=endingSources('guild')[4];boardCar(city);
 for(let hit=0;hit<12&&city.state.vehicle.hull;hit++){
   for(let t=0;t<500;t++){city.step(C.forward);if(city.state.notice==='impact')break;}
   for(let t=0;t<85&&city.state.vehicle.hull;t++)city.step(C.back);
 }
 assert.equal(city.state.vehicle.hull,0);assert.equal(city.state.phase,'running');
 const s=await openLongNight(encodeSave(city));
 assert.equal(s.quoteStart('printed-shift').ok,false);await assert.rejects(s.start('printed-shift'),/working road vehicle/);
 const foot=await s.start('lamp-nine');finishNightOperation(foot,'guild');await s.advance();
 assert.equal(s.state.roadHull,0);const cost=s.quote('road-repair').cost;
 await s.service('road-repair');assert.equal(s.state.roadHull,100);assert.ok(cost>0);
 assert.ok(s.quoteStart('printed-shift').ok);await s.start('printed-shift');
},30000);
