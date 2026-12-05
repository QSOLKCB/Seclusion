import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {starterPack,admitPack,parsePack,serializePack,compilePack,FoundryDraft,PACK_BYTES,LIMITS} from '../src/foundry/pack.js';
import {FoundryRun,verifyFoundry,MAX_TICKS,RUN_BYTES} from '../src/foundry/run.js';
const copy=p=>JSON.parse(JSON.stringify(p));
const walk=[0,1,0,0,0],use=[0,0,0,0,1],idle=[0,0,0,0,0];
function finish(pack){
 const run=new FoundryRun(pack);const scene=run.world.scene;
 for(const [i,target] of [...scene.relays,scene.exit].entries()){
  for(let n=0;n<1000&&Math.hypot(run.state.position[0]-target[0],run.state.position[1]-target[1])>1.2;n++)run.step(walk);
  assert.ok(Math.hypot(run.state.position[0]-target[0],run.state.position[1]-target[1])<=1.2);run.step(use);
  if(i<scene.relays.length)assert.equal(run.state.mask,(1<<(i+1))-1);
 }
 assert.equal(run.state.phase,'extracted');return run;
}
test('starter packs canonicalize, compile and preserve references across district seams',()=>{
 const p=starterPack(),raw=copy(p);raw.districts.reverse();raw.markers.reverse();raw.buildings.reverse();raw.roads.reverse();
 const q=admitPack(raw);assert.equal(serializePack(p),serializePack(q));assert.deepEqual(parsePack(serializePack(q)),p);
 assert.ok(Object.isFrozen(p.mission.relays));assert.ok(Object.isFrozen(p.buildings[0]));
 const {scene,world}=compilePack(p);assert.equal(world.boxes.length,p.buildings.length);
 assert.deepEqual(scene.spawn,[15,41]);assert.deepEqual(scene.relays,[[15,33],[15,17]]);assert.deepEqual(scene.exit,[15,7]);
 assert.ok(world.floor.route(scene.spawn,scene.exit).length);assert.ok(world.floor.clear(scene.spawn,scene.exit));
 assert.equal(world.floor.clear([5,5],[5,5]),false);
 raw.buildings[0].height=40;assert.notEqual(raw.buildings[0].height,q.buildings.find(b=>b.id===raw.buildings[0].id).height);
});
test('author a district building and mission, compile, play across the seam and verify replay',()=>{
 const p=copy(starterPack());p.title='Custom Relay City';p.id='custom-relay';p.buildings.push({id:'custom-tower',district:'south',x:1,z:13,w:2,h:2,height:20,material:'cyan'});
 p.mission.title='Author test';p.markers.find(m=>m.id==='relay-b').z=9;
 const accepted=parsePack(JSON.stringify(p)),r=finish(accepted);assert.equal(r.state.mask,3);assert.equal(r.pack.title,'Custom Relay City');assert.ok(r.world.boxes.some(b=>b.size[1]===20));
 assert.deepEqual(verifyFoundry(r.exportRun()),r.state);assert.equal(r.exportRun(),finish(accepted).exportRun());
 const record=JSON.parse(r.exportRun());record.result.mask=0;assert.throws(()=>verifyFoundry(JSON.stringify(record)),/mismatch/);
});
test('invalid drafts retain exact accepted object and live run; reject topology and references',()=>{
 const editor=new FoundryDraft(),before=editor.accepted,run=new FoundryRun(before);run.step(walk);const tape=run.exportRun();
 const faults=[
  p=>p.districts[0].h=13,p=>p.districts[0].h=11,p=>p.buildings[0].district='missing',
  p=>p.buildings[0].x=7,p=>p.buildings.push({...p.buildings[0],id:'collision'}),
  p=>p.roads[1].z=13,p=>p.roads[1].id=p.roads[0].id,
  p=>p.markers[0].x=0,p=>p.markers[0].id=p.markers[1].id,
  p=>p.mission.exit='unknown',p=>p.mission.relays=[p.mission.spawn],p=>p.mission.relays=[],
  p=>p.mission.relays=['relay-a','relay-a'],p=>p.buildings[0].material='external',
  p=>p.buildings[0].material=['steel'],p=>p.mission.script='alert(1)',p=>p.title='<script>',
  p=>p.grid.width=65,p=>p.buildings[0].height=0,p=>p.format='unknown'
 ];
 for(const mutate of faults){const p=copy(before);mutate(p);assert.throws(()=>editor.apply(JSON.stringify(p)));assert.equal(editor.accepted,before);assert.equal(run.exportRun(),tape);}
 assert.throws(()=>editor.apply(' '.repeat(PACK_BYTES+1)));assert.equal(editor.accepted,before);
 const p=copy(before);p.title='New accepted';assert.equal(editor.apply(JSON.stringify(p)).title,'New accepted');assert.equal(run.pack,before);
});
test('admission rejects accessor fields, sparse arrays, entity quotas and executable payloads',()=>{
 const p=copy(starterPack());let called=0;Object.defineProperty(p,'title',{get(){called++;return 'bad';}});assert.throws(()=>admitPack(p));assert.equal(called,0);
 const q=copy(starterPack());delete q.buildings[0];assert.throws(()=>admitPack(q));
 const a=copy(starterPack());a.buildings=Array.from({length:LIMITS.buildings+1},()=>a.buildings[0]);assert.throws(()=>admitPack(a));
 assert.throws(()=>parsePack('{"format":"seclusion.city.v1","__proto__":{"bad":true}}'));
 assert.throws(()=>parsePack(' '.repeat(PACK_BYTES-1)+'é'));assert.throws(()=>verifyFoundry(' '.repeat(RUN_BYTES+1)));
});
test('command rejection is atomic, collision bounded and ended runs cannot advance',()=>{
 const r=new FoundryRun(starterPack()),before=r.exportRun();for(const c of [[0,2,0,0,0],[0,0,128,0,0],[0,0,0,0,-1],[],[0,NaN,0,0,0]])assert.throws(()=>r.step(c));assert.equal(r.exportRun(),before);
 for(let i=0;i<600;i++)r.step([0,-1,0,0,0]);assert.ok(r.state.position[1]<=47.7&&r.state.position[1]>=41);
 while(r.state.ticks<MAX_TICKS)r.step(idle);assert.equal(r.state.phase,'timeout');assert.throws(()=>r.step(idle));assert.deepEqual(verifyFoundry(r.exportRun()),r.state);
});
test('1000 bounded independent authored playtests and replay checks',()=>{
 const p=copy(starterPack());p.markers.find(m=>m.id==='start').z=15;p.markers.find(m=>m.id==='relay-a').z=14;p.markers.find(m=>m.id==='relay-b').z=11;p.markers.find(m=>m.id==='exit').z=10;
 // Two distinct marker pairs straddle the district seam; all are within the road.
 p.markers.find(m=>m.id==='start').district='south';p.markers.find(m=>m.id==='relay-a').district='south';
 const accepted=admitPack(p),expected=finish(accepted).exportRun();
 for(let i=0;i<1000;i++){const r=finish(accepted);assert.equal(r.exportRun(),expected);assert.deepEqual(verifyFoundry(r.exportRun()),r.state);}
});
