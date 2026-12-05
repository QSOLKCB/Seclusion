import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,ARMOURY_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,loadLocal,SLOT,ARMOURY_SLOT} from '../src/city/save.js';
import {cityFixtures} from '../src/lab/city-fixtures.js';
import {C} from '../src/lab/fixture.js';
import {standard,loadout,stats,readLoadout,identity} from '../src/armoury/equipment.js';
import {RangeRun,verifyRange,targetCenter} from '../src/armoury/range.js';

const pulse=loadout({...standard,frame:'pulse',mods:['lens','oxide','boost','damped']});
function market(){
 const old=restoreRun(cityFixtures().air);
 while(old.state.aircraft.speed!==0)old.step(C.brake);
 while(old.state.position[1]<-24.3)old.step(C.back);
 while(old.state.aircraft.speed!==0)old.step(C.brake);
 while(old.state.aircraft.altitude>1.3)old.step(C.down);
 old.step(C.use);assert.equal(old.state.mode,'ground');
 return old;
}
test('invalid records, unowned equip, poverty and duplicate operations leave the whole journal untouched',()=>{
 const fresh=new Seclusion(0,ARMOURY_RULES),before=fresh.exportRun();
 for(const raw of [null,{}, {...standard,extra:1},{...standard,mods:['open','lens','boost','stock']},
  {...standard,frame:'signal',mods:['open','stock','boost','light']},{...standard,mods:[,'oxide','boost','light']}])assert.throws(()=>fresh.equipment('purchase',raw));
 const getter=Object.defineProperty({...pulse},'mods',{get(){throw Error('getter executed');}});
 assert.throws(()=>loadout(getter),/Unknown equipment/);assert.throws(()=>readLoadout(' '.repeat(2049)));
 assert.equal(fresh.equipment('purchase',pulse).ok,false);assert.equal(fresh.equipment('equip',pulse).ok,false);
 assert.equal(fresh.equipment('purchase',standard).ok,false);assert.equal(fresh.exportRun(),before);
});
test('purchases publish one journal event, preserve legacy anchor, conserve credits and ammo into v4 slots',()=>{
 const legacy=market(),old=legacy.exportRun(),run=Seclusion.continueLegacy(legacy),initial=run.state;
 assert.ok(run.equipment('purchase',pulse).ok);assert.ok(run.equipment('equip',pulse).ok);
 const s=run.state,raw=run.exportRun();assert.equal(s.credits,initial.credits-stats(pulse).cost);assert.equal(s.economy.earned-s.economy.spent,s.credits);
 assert.deepEqual(s.weapon,initial.weapon);assert.equal(s.tick,initial.tick);assert.equal(s.player,initial.player);
 assert.equal(run.equipment('purchase',pulse).ok,false);assert.equal(run.equipment('equip',pulse).ok,false);assert.equal(raw,run.exportRun());
 assert.equal(restoreRun(raw).exportRun(),raw);assert.equal(JSON.stringify(JSON.parse(raw).anchor),old);
 const corrupt=JSON.parse(raw);corrupt.commands.reverse();assert.throws(()=>restoreRun(JSON.stringify(corrupt)));
 const db=new Map([[SLOT,encodeSave(legacy)]]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 saveLocal(store,run);assert.equal(loadLocal(store,false,ARMOURY_SLOT).exportRun(),raw);assert.equal(loadLocal(store).exportRun(),old);
 assert.equal(decodeSave(encodeSave(run)).exportRun(),raw);
 run.step(C.fire);const mag=run.state.weapon.mag;run.step([0,0,0,0,0,0,0,1,0,0]);
 assert.equal(run.state.weapon.mag,mag);for(let j=1;j<stats(pulse).reload;j++)run.step(C.idle);
 assert.equal(run.state.weapon.mag,mag);run.step(C.idle);assert.equal(run.state.weapon.mag,6);
});
function solve(seed,layout){
 const r=new RangeRun(standard,seed,layout);
 for(let j=0;j<1500&&r.state.phase==='running';j++){
  const s=r.state,t=r.targets.find(t=>!(s.mask&(1<<t.id))),[x,y,z]=targetCenter(t,s.tick+1);
  const yaw=Math.atan2(s.position[0]-x,s.position[1]-z),pitch=Math.atan2(y-1.59,Math.hypot(x-s.position[0],z-s.position[1]));
  const delta=(a,b)=>Math.round((a-b)/.004),cap=n=>Math.max(-127,Math.min(127,n)),turn=delta(yaw,s.yaw),look=delta(pitch,s.pitch);
  const c=[0,0,cap(turn),cap(look),0,0,Number(Math.abs(turn)<=127&&Math.abs(look)<=127),Number(s.weapon.mag===0),0,0];
  r.step(c);
 }
 assert.equal(r.state.phase,'clear');return r;
}
test('both seeded practice layouts clear using the public aim and combat boundary',()=>{
 for(const layout of ['calibration','crossing']){
  const a=solve(2096,layout),b=solve(2096,layout);
  assert.equal(a.exportRun(),b.exportRun());assert.deepEqual(verifyRange(a.exportRun()),a.scorecard);
  assert.equal(a.scorecard.hits,7);assert.equal(a.scorecard.score,520);assert.equal(a.scorecard.remaining+a.scorecard.shots,30);
  const altered=JSON.parse(a.exportRun());altered.scorecard.hits++;assert.throws(()=>verifyRange(JSON.stringify(altered)),/scorecard/);
 }
});
test('1000 isolated resets, purchases, ownership checks, firing and neutral lifecycles',()=>{
 const campaign=new Seclusion(2096,ARMOURY_RULES),initial=campaign.exportRun(),reject=()=>campaign.equipment('equip',pulse);
 for(let n=0;n<1000;n++){
  const a=new RangeRun(pulse,n),b=new RangeRun(pulse,n);a.step(C.fire);b.step(C.fire);a.step(C.idle);b.step(C.idle);
  assert.equal(a.state.hits,1);assert.equal(a.exportRun(),b.exportRun());assert.deepEqual(verifyRange(a.exportRun()),a.scorecard);
  assert.equal(reject().ok,false);assert.equal(campaign.equipment('purchase',standard).ok,false);
 }
 assert.equal(campaign.exportRun(),initial);assert.equal(identity(campaign.state.gear.equipped),identity(standard));
});
test('1000 funded equipment sessions independently conserve ownership and credits after duplicate purchases',()=>{
 const legacy=market(),before=legacy.state.credits,fee=stats(pulse).cost;
 for(let i=0;i<1000;i++){
  const run=Seclusion.continueLegacy(legacy);assert.ok(run.equipment('purchase',pulse).ok);
  assert.ok(run.equipment('equip',pulse).ok);assert.equal(run.equipment('purchase',pulse).ok,false);
  assert.equal(run.state.credits,before-fee);assert.equal(run.state.gear.owned.length,2);
  assert.deepEqual(run.state.weapon,legacy.state.weapon);
 }
 assert.equal(legacy.state.credits,before);
});
test('duplicate JSON fields, including escaped field names, fail import before selection',()=>{
 const raw=JSON.stringify(standard);
 assert.throws(()=>readLoadout(raw.replace('"frame":','"frame":"heavy","frame":')),/Duplicate/);
 assert.throws(()=>readLoadout(raw.replace('"frame":','"fra\\u006de":"heavy","frame":')),/Duplicate/);
});
