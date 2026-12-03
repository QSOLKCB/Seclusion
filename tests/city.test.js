import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,verifyCity} from '../src/city/state.js';
import {SignalLost} from '../src/signal/state.js';
import {HUB,districtAt,world} from '../src/city/scene.js';
import {encodeSave,decodeSave,importCampaign,saveLocal,loadLegacy,SLOT,LEGACY_SLOT,QUARANTINE} from '../src/city/save.js';
import {encodeSave as oldSave} from '../src/signal/save.js';
import {route,C} from '../src/lab/fixture.js';
import {Input,DEFAULT,parseProfile} from '../src/city/input.js';
import {assertState,unitQuaternion,InvariantError} from '../src/city/invariants.js';
import {orientation} from '../vendor/fpsjs/modules/sdk/index.js';
const until=(r,c,p,max=2500)=>{for(let i=0;i<max&&!p(r.state);i++)r.step(c);assert.ok(p(r.state),'bounded target');};
const prior=()=>route().run;
function cityFromLegacy(old){return importCampaign(old.exportRun());}
function finish(r){
 assert.equal(r.state.mode,'street');assert.ok(['guild','circuit'].includes(r.state.story.ending));
 until(r,C.back,s=>s.position[1]>=52);
 until(r,C.brake,s=>s.vehicle.speed===0);r.step(C.use);assert.equal(r.state.mode,'ground');
 assert.ok(Math.hypot(r.state.position[0]-HUB[0],r.state.position[1]-HUB[1])<=1.55);
 r.step(C.use);assert.equal(r.state.finale,'resolved');assert.equal(r.state.phase,'complete');return r;
}
test('complete prior three-domain route, then drive through north gate and resolve the story',()=>{
 const old=prior(),r=cityFromLegacy(old),before=r.state;
 finish(r);assert.equal(r.state.district,'district-11-central');assert.equal(r.state.credits,before.credits);
 assert.equal(r.state.player,before.player);assert.equal(r.state.vehicle.id,before.vehicle.id);
 assert.deepEqual(verifyCity(r.exportRun()),r.state);assert.deepEqual(decodeSave(encodeSave(r)).state,r.state);
 const terminal=r.exportRun();assert.throws(()=>r.step(C.use));assert.equal(r.exportRun(),terminal);
});
test('north city roads connect all four ground districts and retain world geometry',()=>{
 assert.deepEqual([districtAt([0,23]),districtAt([-30,44]),districtAt([0,44]),districtAt([30,44])],['district-09','district-10-west','district-11-central','district-12-east']);
 assert.ok(world.floor.route([0,23],[0,44]).length);
 assert.ok(world.floor.route([0,44],[-44,44]).length);assert.ok(world.floor.route([0,44],[44,44]).length);
 const r=new Seclusion(),before=r.exportRun();assert.throws(()=>r.step([0,0,0,0,0,0,0,0,0,15]));assert.equal(r.exportRun(),before);
 // Move north without collecting evidence: final marker remains locked.
 const walk=[0,-1,0,0,0,0,0,0,0,0],side=[1,0,0,0,0,0,0,0,0,0];
 until(r,walk,s=>s.position[1]>=52);until(r,side,s=>s.position[0]>=2.6);r.step(C.use);assert.equal(r.state.notice,'authorization-locked');assert.equal(r.state.finale,'pending');
});
test('1000 real road and air handoff cycles through the new kernel with equal legacy projection',()=>{
 const old=route({cycles:1000}).run,r=cityFromLegacy(old),{finale,...projection}=r.state;
 assert.deepEqual(projection,old.state);assert.equal(finale,'pending');
 assert.deepEqual(verifyCity(r.exportRun()),r.state);
});
test('v2 migration preserves original slot and v3 interrupted recovery is retryable',()=>{
 const old=prior(),raw=oldSave(old),data=new Map([[LEGACY_SLOT,raw],[SLOT,'broken']]);let fail=true;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===SLOT&&fail)throw Error('quota');data.set(k,v);}};
 const r=loadLegacy(storage);assert.equal(data.get(LEGACY_SLOT),raw);assert.throws(()=>saveLocal(storage,r,{recover:true}),/quota/);assert.equal(data.get(QUARANTINE),'broken');
 fail=false;saveLocal(storage,r,{recover:true});assert.equal(data.get(LEGACY_SLOT),raw);assert.equal(decodeSave(data.get(SLOT)).exportRun(),r.exportRun());
 const bad=JSON.parse(r.exportRun());bad.result.finale='resolved';assert.throws(()=>verifyCity(JSON.stringify(bad)));
});
test('named invariant faults reject invalid ownership, pose, rewards and tick',()=>{
 const r=new Seclusion(),before=r.state,after=r.step(C.use);
 for(const [fields,id] of [[{tick:99},'INV-TIME-001'],[{position:[Infinity,0]},'INV-MATH-002'],[{vehicle:{...after.vehicle,driver:after.player}},'INV-STATE-001'],[{credits:99},'INV-STATE-004'],[{inventory:['x','x']},'INV-STATE-006']]){
  assert.throws(()=>assertState(before,{...after,...fields}),e=>e instanceof InvariantError&&e.id===id);
 }
 for(let i=0;i<1000;i++)assert.ok(unitQuaternion(orientation(i*.013,Math.sin(i)*1.2)));
 assert.equal(unitQuaternion([0,0,0,0]),false);assert.equal(unitQuaternion([NaN,0,0,1]),false);
});
const pad=(axes=[0,0,0,0],pressed=[])=>({index:0,id:'test',mapping:'standard',connected:true,axes,buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}))});
test('keyboard, gamepad and touch project equivalent commands; edges, cancellation and disconnect',()=>{
 const k=new Input(),g=new Input(),t=new Input();k.key('KeyW',true);g.poll([pad()]);g.poll([pad([0,-1,0,0])]);t.stick(1,'move',0,-1);
 assert.deepEqual(k.command('ground'),g.command('ground'));assert.deepEqual(k.command('ground'),t.command('ground'));
 k.key('KeyE',true);g.poll([pad([0,-1,0,0],[0])]);t.touch(2,'use',true);
 const edge=k.command('ground');assert.deepEqual(edge,[0,1,0,0,1,0,0,0,0,0]);
 assert.deepEqual(g.command('ground'),edge);assert.deepEqual(t.command('ground'),edge);
 for(const i of [k,g,t])assert.deepEqual(i.command('ground'),[0,1,0,0,0,0,0,0,0,0]);
 for(const i of [k,g,t])i.reset({keepHeld:true});
 t.stick(1,'move',0,-1);g.poll([pad([0,-1,0,0],[0])]);k.key('KeyW',true);
 for(const i of [k,g,t])assert.deepEqual(i.command('ground'),C.idle);
 t.release(1);t.release(2);t.stick(3,'move',0,-1);assert.equal(t.command('ground')[1],1);
 assert.equal(g.poll([]).lost,true);assert.deepEqual(g.command('ground'),C.idle);
 for(let i=0;i<1000;i++){t.touch(i+10,'fire',true);assert.equal(t.command('ground')[6],1);t.release(i+10);assert.equal(t.command('ground')[6],0);}
});
test('profiles remap safely, reject conflicts and clamp mouse input',()=>{
 const i=new Input();const p=JSON.parse(JSON.stringify(DEFAULT));p.keys.forward='KeyU';p.profile='playstation';i.configure(parseProfile(JSON.stringify(p)));i.key('KeyU',true);assert.equal(i.command('ground')[1],1);
 p.keys.forward=p.keys.back;assert.throws(()=>i.configure(p));assert.equal(i.profile.keys.forward,'KeyU');
 i.mouse(100000,-100000);const c=i.command('ground');assert.equal(c[2],-127);assert.equal(c[3],127);
});

test('Black Circuit finale retains its exclusive choice and original rewards',()=>{
 const old=prior(),record=JSON.parse(old.exportRun()),r=new Seclusion(record.seed);
 for(const c of record.commands){const next=[...c];if(next[9]===13)next[9]=14;r.step(next);}
 assert.equal(r.state.story.ending,'circuit');assert.equal(r.state.credits,376);finish(r);
 assert.equal(r.state.story.ending,'circuit');assert.equal(r.state.credits,376);assert.deepEqual(verifyCity(r.exportRun()),r.state);
});
test('a legacy route that touches the removed northern wall is not silently migrated',()=>{
 const old=new SignalLost();for(let i=0;i<180;i++)old.step(C.back);
 const raw=oldSave(old),data=new Map([[LEGACY_SLOT,raw]]);
 assert.throws(()=>loadLegacy({getItem:k=>data.get(k)??null}),/migration changed historical state/);
 assert.equal(data.get(LEGACY_SLOT),raw);assert.equal(data.has(SLOT),false);
});

test('controller readiness requires neutral sample after reset and one fresh interaction edge',()=>{
 const i=new Input(),neutral=pad(),held=pad([0,0,0,0],[0]);
 assert.equal(i.ready,false);i.poll([held]);assert.equal(i.ready,false);assert.deepEqual(i.command('ground'),C.idle);
 i.poll([neutral]);assert.equal(i.ready,true);i.poll([held]);assert.deepEqual(i.command('ground'),C.use);
 i.poll([held]);assert.deepEqual(i.command('ground'),C.idle);
 i.reset();assert.equal(i.ready,false);i.poll([held]);assert.equal(i.ready,false);assert.deepEqual(i.command('ground'),C.idle);
 i.poll([neutral]);assert.equal(i.ready,true);i.poll([held]);assert.deepEqual(i.command('ground'),C.use);
 assert.equal(i.poll([]).lost,true);assert.equal(i.ready,false);assert.deepEqual(i.command('ground'),C.idle);
});
