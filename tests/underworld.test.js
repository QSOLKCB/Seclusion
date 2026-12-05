import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Underworld,verifyUnderworld} from '../src/underworld/state.js';
import {PAD,PAD_EXIT,SURVEY} from '../src/air/scene.js';
import {airClear,canLaunch,canLand,initialAircraft,flightStep,PAD_HEIGHT,AIR_CEILING} from '../src/air/flight.js';
const idle=[0,0,0,0,0,0,0,0,0,0],use=[0,0,0,0,1,0,0,0,0,0],walk=[0,1,0,0,0,0,0,0,0,0],back=[0,-1,0,0,0,0,0,0,0,0],brake=[0,0,0,0,0,1,0,0,0,0],fire=[0,0,0,0,0,0,1,0,0,0],up=[0,0,0,0,0,0,0,0,1,0],down=[0,0,0,0,0,0,0,0,-1,0];
function until(r,c,p,max=2500){for(let i=0;i<max&&!p(r.state);i++)r.step(c);assert.ok(p(r.state),'bounded target');}
function approach(){
 const r=new Underworld();r.step(use);until(r,walk,s=>s.position[1]<=21.7);r.step(use);assert.equal(r.state.mode,'street');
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

import {ACTION,CAPACITY,rank,initialEconomy,transact,repairPrice} from '../src/underworld/economy.js';
import {encodeSave,decodeSave,migrateAir,saveLocal,loadLocal,SLOT,BACKUP,QUARANTINE} from '../src/underworld/save.js';
import {AboveWall} from '../src/air/state.js';
const action=n=>[0,0,0,0,0,0,0,0,0,n];
const spendInvariant=s=>{assert.equal(s.credits,s.economy.earned-s.economy.spent);assert.equal(s.weapon.mag+s.weapon.reserve+s.weapon.shots,18+s.economy.ammoBought);assert.ok(s.inventory.length<=CAPACITY(s.economy));};
test('three-domain campaign, two salvage caches, competing buyers and single reward',()=>{
 const r=land();assert.equal(r.state.economy.xp,120);assert.equal(rank(r.state.economy),2);
 r.step(action(ACTION.collect));r.step(action(ACTION.collect));assert.deepEqual(r.state.inventory,['relay-core','scrap-annex','scrap-survey']);
 r.step(action(ACTION.collect));assert.equal(r.state.notice,'no-salvage');
 r.step(action(ACTION.guild));assert.equal(r.state.credits,210);assert.equal(r.state.economy.factions.guild,3);
 r.step(action(ACTION.syndicate));assert.equal(r.state.credits,300);assert.deepEqual(r.state.economy.factions,{guild:2,syndicate:1});
 for(let i=0;i<1000;i++)r.step(action(ACTION.guild));
 assert.equal(r.state.credits,300);assert.equal(r.state.economy.xp,160);
 r.step(action(ACTION.ammo));assert.equal(r.state.credits,276);spendInvariant(r.state);
 assert.deepEqual(r.state.inventory,['relay-core']);assert.deepEqual(verifyUnderworld(r.exportRun()),r.state);
});
test('repair is a bounded transaction, exact cost, no remote repair or double charge',()=>{
 const base=new Underworld().state;
 const damaged={...base,credits:100,vehicle:{...base.vehicle,hull:80},economy:{...initialEconomy(),earned:100}};
 const garageOnly=(_a,b)=>b[1]===24;
 const repaired=transact(damaged,ACTION.repairCar,garageOnly);assert.equal(repaired.credits,60);assert.equal(repaired.vehicle.hull,100);assert.equal(repaired.economy.spent,40);assert.equal(damaged.vehicle.hull,80);
 assert.equal(transact({...damaged,...repaired},ACTION.repairCar,garageOnly).credits,60);
 assert.equal(transact({...damaged,credits:39},ACTION.repairCar,garageOnly).notice,'insufficient');
 assert.equal(transact(damaged,ACTION.repairCar,()=>false).notice,'service-required');
 assert.equal(transact({...damaged,vehicle:{...damaged.vehicle,position:[0,-20]}},ACTION.repairCar,garageOnly).notice,'asset-unavailable');
 assert.equal(repairPrice({...initialEconomy(),factions:{guild:3,syndicate:0}},80),20);
 const marketOnly=(_a,b)=>b[1]===-23.4;
 const plane=transact({...damaged,aircraft:{...damaged.aircraft,hull:85}},ACTION.repairAir,marketOnly);
 assert.equal(plane.aircraft.hull,100);assert.equal(plane.credits,70);
});
test('capacity, location, occupied asset, ammo and rejected action invariants',()=>{
 const s=new Underworld().state;
 assert.equal(transact({...s,mode:'air'},ACTION.collect,()=>true).notice,'ground-required');
 const e={...initialEconomy(),salvage:{annex:'available',survey:'unavailable'}};
 assert.equal(transact({...s,economy:e,inventory:['a','b','c']},ACTION.collect,()=>true).notice,'cargo-full');
 assert.equal(transact({...s,economy:e},ACTION.collect,()=>false).notice,'market-required');
 assert.equal(transact({...s,vehicle:{...s.vehicle,driver:s.player,hull:50}},ACTION.repairCar,()=>true).notice,'asset-unavailable');
 assert.equal(transact({...s,credits:100,weapon:{...s.weapon,reserve:24}},ACTION.ammo,()=>true).notice,'ammo-full');
 assert.equal(transact({...s,credits:100},ACTION.heal,()=>true).notice,'healthy');
 const r=new Underworld(),before=r.exportRun();assert.throws(()=>r.step(action(8)));assert.equal(r.exportRun(),before);
});
test('save restores full command history, resumes identically, rejects tampering and unknown version',()=>{
 const r=land();r.step(action(ACTION.collect));r.step(action(ACTION.guild));const text=encodeSave(r),copy=decodeSave(text);
 assert.equal(copy.exportRun(),r.exportRun());r.step(action(ACTION.ammo));copy.step(action(ACTION.ammo));assert.equal(copy.exportRun(),r.exportRun());
 const bad=JSON.parse(text);bad.replay.result.credits+=1;assert.throws(()=>decodeSave(JSON.stringify(bad)));bad.version=2;assert.throws(()=>decodeSave(JSON.stringify(bad)));
});
test('verified SEC-004 replay migrates with projection equality and progression derived',()=>{
 const old=new AboveWall();old.step(use.slice(0,9));for(let i=0;i<20;i++)old.step(walk.slice(0,9));old.step(use.slice(0,9));
 const migrated=migrateAir(old.exportRun());const {economy,...projection}=migrated.state;assert.deepEqual(projection,old.state);assert.equal(economy.xp,0);
 const full=land();const replay=JSON.parse(full.exportRun());const legacy=new AboveWall(replay.seed);for(const c of replay.commands)legacy.step(c.slice(0,9));
 const restored=migrateAir(legacy.exportRun());assert.equal(restored.exportRun(),full.exportRun());assert.equal(restored.state.economy.xp,120);
 const bad=JSON.parse(old.exportRun());bad.result.health=1;assert.throws(()=>migrateAir(JSON.stringify(bad)));
});
test('local vault preserves backup and corrupt primary; explicit recovery archives original',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const r=new Underworld();saveLocal(storage,r);const first=r.exportRun();r.step(use);saveLocal(storage,r);
 assert.equal(loadLocal(storage,true).exportRun(),first);assert.equal(loadLocal(storage).exportRun(),r.exportRun());
 data.set(SLOT,'broken');assert.throws(()=>loadLocal(storage));assert.throws(()=>saveLocal(storage,r));assert.equal(data.get(SLOT),'broken');
 const recovered=loadLocal(storage,true);saveLocal(storage,recovered,{recover:true});assert.equal(data.get(QUARANTINE),'broken');assert.equal(loadLocal(storage).exportRun(),first);
 const old=data.get(SLOT);const fail={getItem:storage.getItem,setItem:(k,v)=>{if(k===SLOT)throw Error('quota');storage.setItem(k,v);}};assert.throws(()=>saveLocal(fail,r));assert.equal(data.get(SLOT),old);
});

test('real flight damage can be repaired at the pad and replay retains the expenditure',()=>{
 const r=land(true);assert.equal(r.state.aircraft.hull,95);const old=r.state.credits;r.step(action(ACTION.repairAir));assert.equal(r.state.aircraft.hull,100);assert.equal(r.state.credits,old-10);r.step(action(ACTION.repairAir));assert.equal(r.state.credits,old-10);spendInvariant(r.state);assert.deepEqual(verifyUnderworld(r.exportRun()),r.state);
});
test('damaged backup is not silently overwritten',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const r=new Underworld();saveLocal(storage,r);const previous=data.get(SLOT);data.set(BACKUP,'bad-backup');r.step(use);
 assert.throws(()=>saveLocal(storage,r));assert.equal(data.get(SLOT),previous);assert.equal(data.get(BACKUP),'bad-backup');
 saveLocal(storage,r,{recover:true});assert.equal(data.get(QUARANTINE),'bad-backup');assert.equal(data.get(BACKUP),previous);
});

test('damaged primary recovery retries after archive succeeds and primary write fails',()=>{
 const run=new Underworld(),backup=encodeSave(run),damaged='broken-primary';
 const data=new Map([[SLOT,damaged],[BACKUP,backup]]);let fail=true,archiveWrites=0;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===SLOT&&fail)throw Error('quota');if(k===QUARANTINE)archiveWrites++;data.set(k,v);}};
 run.step(use);
 assert.throws(()=>saveLocal(storage,run,{recover:true}),/quota/);
 assert.equal(data.get(QUARANTINE),damaged);assert.equal(data.get(SLOT),damaged);assert.equal(data.get(BACKUP),backup);
 fail=false;
 assert.throws(()=>saveLocal(storage,run),/Damaged primary/);
 saveLocal(storage,run,{recover:true});
 assert.equal(loadLocal(storage).exportRun(),run.exportRun());assert.equal(data.get(BACKUP),backup);assert.equal(data.get(QUARANTINE),damaged);assert.equal(archiveWrites,1);
});
test('damaged backup recovery retries after archive succeeds and backup write fails',()=>{
 const run=new Underworld(),primary=encodeSave(run),damaged='broken-backup';
 const data=new Map([[SLOT,primary],[BACKUP,damaged]]);let fail=true,archiveWrites=0;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===BACKUP&&fail)throw Error('quota');if(k===QUARANTINE)archiveWrites++;data.set(k,v);}};
 run.step(use);
 assert.throws(()=>saveLocal(storage,run,{recover:true}),/quota/);
 assert.equal(data.get(QUARANTINE),damaged);assert.equal(data.get(SLOT),primary);assert.equal(data.get(BACKUP),damaged);
 fail=false;
 assert.throws(()=>saveLocal(storage,run),/Damaged backup/);
 saveLocal(storage,run,{recover:true});
 assert.equal(loadLocal(storage).exportRun(),run.exportRun());assert.equal(data.get(BACKUP),primary);assert.equal(data.get(QUARANTINE),damaged);assert.equal(archiveWrites,1);
});
test('unrelated archived bytes block both recovery paths without any writes',()=>{
 const run=new Underworld(),valid=encodeSave(run);
 for(const [primary,backup] of [['bad-primary',valid],[valid,'bad-backup']]){
  const data=new Map([[SLOT,primary],[BACKUP,backup],[QUARANTINE,'unrelated']]);const before=[...data];let writes=0;
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);}};
  assert.throws(()=>saveLocal(storage,run,{recover:true}),/different data/);assert.equal(writes,0);assert.deepEqual([...data],before);
 }
});
