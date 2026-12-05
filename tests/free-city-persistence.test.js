import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,restoreRun,RULES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MAX_TICKS} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,loadLocal,FREE_CITY_SLOT,PATROL_SLOT,SAVE_LIMIT} from '../src/city/save.js';
import {FREE_CITY_WORLD,FREE_CITY_SITES} from '../src/free-city/world.js';
import {world} from '../src/city/scene.js';
import {C} from '../src/lab/fixture.js';
const roundtrip=run=>assert.equal(restoreRun(run.exportRun()).exportRun(),run.exportRun());
const dbStorage=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
const right=[1,0,0,0,0,0,0,0,0,0];
function garage(run){for(let i=0;i<43;i++)run.step(right);assert.ok(run.cityContext.canReach(run.state,'garage09'));}
const operation=(run,op,template)=>({format:'seclusion.city-action.v1',seq:run.state.freeCity.nextSequence,op,contractId:run.catalogue.find(d=>d.template===template).id});

test('Free City continuation verifies historical anchors and retains ownership in a separate v6 save namespace',()=>{
 for(const edition of [RULES,ARMOURY_RULES,PATROL_RULES]){
  const old=new Seclusion(2096,edition);old.step(C.use);const raw=old.exportRun(),save=encodeSave(old);
  const next=Seclusion.continueFreeCity(restoreRun(raw));
  for(const key of ['tick','position','vehicle','aircraft','inventory','credits','economy','mission','story'])assert.deepEqual(next.state[key],old.state[key]);
  assert.equal(next.world,FREE_CITY_WORLD);assert.equal(old.world,world);assert.equal(next.state.phase,'running');
  assert.equal(JSON.parse(encodeSave(next)).version,6);assert.equal(decodeSave(save).exportRun(),raw);
  next.step(C.idle);roundtrip(next);assert.equal(decodeSave(encodeSave(next)).exportRun(),next.exportRun());
 }
 const old=new Seclusion(2096,PATROL_RULES),store=dbStorage();saveLocal(store,old);
 const kept=store.getItem(PATROL_SLOT),next=Seclusion.continueFreeCity(old);saveLocal(store,next);
 assert.equal(store.getItem(PATROL_SLOT),kept);assert.equal(loadLocal(store,false,FREE_CITY_SLOT).exportRun(),next.exportRun());
});

test('contract admission is journal-atomic and cancellation removes only its cargo with no reward',()=>{
 const run=new Seclusion(12,FREE_CITY_RULES),remote=operation(run,'accept','courier'),before=run.exportRun();
 assert.equal(run.cityAction(remote).ok,false);assert.equal(run.exportRun(),before);
 garage(run);const accept=operation(run,'accept','courier');assert.equal(run.cityAction(accept).ok,true);
 const accepted=run.exportRun();assert.equal(run.cityAction(accept).ok,false);assert.equal(run.exportRun(),accepted);
 run.step(C.use);assert.equal(run.state.freeCity.contracts[0].status,'ACTIVE');assert.equal(run.state.freeCity.sealedCargo.length,1);
 const credits=run.state.credits;assert.equal(run.cityAction(operation(run,'cancel','courier')).ok,true);
 assert.equal(run.state.freeCity.contracts[0].status,'CANCELLED');assert.equal(run.state.freeCity.sealedCargo.length,0);assert.equal(run.state.credits,credits);
 const cancelled=run.exportRun();assert.equal(run.cityAction(operation(run,'accept','courier')).ok,false);assert.equal(run.exportRun(),cancelled);roundtrip(run);
 const malformed={...operation(run,'accept','emergency'),extra:true};assert.throws(()=>run.cityAction(malformed));assert.equal(run.exportRun(),cancelled);
 assert.throws(()=>run.cityAction({...operation(run,'accept','emergency'),seq:NaN}));assert.equal(run.exportRun(),cancelled);
});

test('verified v6 continuation preserves live deadlines, sequence and cargo; missing or altered predecessors reject',()=>{
 const run=new Seclusion(2096,FREE_CITY_RULES);garage(run);run.cityAction(operation(run,'accept','emergency'));run.step(C.use);
 const continued=Seclusion.continueFreeCity(restoreRun(run.exportRun()));
 assert.deepEqual(continued.state.freeCity,run.state.freeCity);assert.equal(continued.segment.index,1);assert.equal(continued.segment.startTick,run.state.tick);
 continued.step(C.idle);roundtrip(continued);
 for(const mutate of [r=>r.anchor=null,r=>{delete r.math;},r=>r.math='unknown',r=>r.startTick++,r=>r.segment++,r=>r.anchor.result.credits++,r=>r.result.freeCity.nextSequence++]){
  const broken=JSON.parse(continued.exportRun());mutate(broken);assert.throws(()=>restoreRun(JSON.stringify(broken)));
 }
 let boundary=continued;while(boundary.segment.index<7)boundary=Seclusion.continueFreeCity(boundary);
 roundtrip(boundary);const preserved=boundary.exportRun();assert.throws(()=>Seclusion.continueFreeCity(boundary),/continuation limit/);assert.equal(boundary.exportRun(),preserved);
});

test('v6 vault retains corrupt bytes and retries explicit damaged-slot recovery without changing v5',()=>{
 const store=dbStorage(),run=new Seclusion(2096,FREE_CITY_RULES),old=new Seclusion(2096,PATROL_RULES);saveLocal(store,old);
 store.setItem(FREE_CITY_SLOT,'damaged-six');assert.throws(()=>saveLocal(store,run),/Damaged primary/);assert.equal(store.getItem(FREE_CITY_SLOT),'damaged-six');
 const write=store.setItem;let once=true;store.setItem=(key,value)=>{if(key===FREE_CITY_SLOT&&once){once=false;throw Error('interrupted primary');}write(key,value);};
 assert.throws(()=>saveLocal(store,run,{recover:true}),/interrupted/);assert.equal(store.getItem(FREE_CITY_SLOT+'.damaged'),'damaged-six');
 saveLocal(store,run,{recover:true});assert.equal(loadLocal(store,false,FREE_CITY_SLOT).exportRun(),run.exportRun());assert.equal(decodeSave(store.getItem(PATROL_SLOT)).exportRun(),old.exportRun());
 const mismatch=JSON.parse(encodeSave(run));mismatch.version=5;assert.throws(()=>decodeSave(JSON.stringify(mismatch)),/mismatch/);
 assert.throws(()=>decodeSave(encodeSave(old)+' '.repeat(SAVE_LIMIT)),/byte limit/);
});

test('the 36000 tick segment boundary stops and resumes through a verified monotonic predecessor',()=>{
 const run=new Seclusion(2096,FREE_CITY_RULES);for(let i=0;i<MAX_TICKS;i++)run.step(C.idle);
 assert.equal(run.state.phase,'checkpoint');assert.equal(run.state.tick,MAX_TICKS);assert.equal(run.fault,null);
 const ended=run.exportRun();assert.throws(()=>run.step(C.idle),/ended/);assert.equal(run.exportRun(),ended);
 const next=Seclusion.continueFreeCity(restoreRun(ended));next.step(C.idle);
 assert.equal(next.state.tick,MAX_TICKS+1);assert.equal(next.segment.ticks,1);assert.equal(next.state.phase,'running');roundtrip(next);
},60000);
