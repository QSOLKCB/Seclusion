import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Input} from '../src/city/input.js';
import {instrumentGeometry} from '../src/city/presentation.js';
import {FRAMES} from '../src/armoury/equipment.js';
import {Seclusion,restoreRun,ARMOURY_RULES,PATROL_RULES} from '../src/city/state.js';
import {encodeSave,decodeSave,saveLocal,ARMOURY_SLOT,PATROL_SLOT} from '../src/city/save.js';
import {PATROLS,patrolCenter,patrolHit,validatePatrolLanes,initialPatrols} from '../src/city/patrols.js';
import {C,route} from '../src/lab/fixture.js';

test('individual mouse edges survive sub-tick clicks and a held aim button without sticky fire',()=>{
 const input=new Input();
 for(let i=0;i<1000;i++){
  input.mouseButton(2,true);assert.equal(input.precision,true);
  input.mouseButton(0,true);input.mouseButton(0,false);
  assert.equal(input.command('ground')[6],1);assert.equal(input.command('ground')[6],0);
  assert.equal(input.precision,true);input.mouseButton(2,false);assert.equal(input.precision,false);
  input.mouseButton(0,true);assert.equal(input.command('ground')[6],1);assert.equal(input.command('ground')[6],1);
  input.reset({keepHeld:true});assert.equal(input.command('ground')[6],0);
  input.mouseButton(0,false);input.mouseButton(0,true);assert.equal(input.command('ground')[6],1);
  input.mouseButton(0,false);input.mouseButton(0,true);input.cancelMouse();assert.equal(input.command('ground')[6],0);
  input.mouseButton(0,true);input.mouseButton(0,false);assert.equal(input.command('street')[6],0);assert.equal(input.command('ground')[6],0);
 }
});
test('four original frames have distinct geometry independent of housing color and inspection angle',()=>{
 for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const geometry=FRAMES.map(kind=>instrumentGeometry({kind,housing:'oxide',optic:'open',yaw}));
  const signature=g=>JSON.stringify(g.faces.map(f=>f.pts));
  assert.equal(new Set(geometry.map(signature)).size,4);
  for(const g of geometry){assert.ok(g.faces.length>50);assert.ok(g.faces.every(f=>f.pts.every(p=>p.every(Number.isFinite))));assert.ok(g.muzzle.every(Number.isFinite));}
 }
 const g=instrumentGeometry({kind:'pulse',yaw:.4}),h=instrumentGeometry({kind:'pulse',yaw:.4,optic:'lens'});
 assert.notDeepEqual(g.faces.map(f=>f.pts),h.faces.map(f=>f.pts));
});
const left=[-1,0,0,0,0,0,0,0,0,0];
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
function until(run,cmd,pred,max=500){
 for(let i=0;i<max&&!pred(run.state);i++)run.step(typeof cmd==='function'?cmd(run.state):cmd);
 assert.ok(pred(run.state),'bounded encounter objective');
}
function aim(s,i,fire){
 const p=patrolCenter(i,s.tick+1),dy=wrap(Math.atan2(s.position[0]-p[0],s.position[1]-p[2])-s.yaw),turn=Math.max(-127,Math.min(127,Math.round(dy/.004)));
 return [0,0,turn,0,0,0,Number(fire&&Math.abs(dy)<=.508),0,0,0];
}
test('patrols are admitted in clear lanes, attack, take real shots and remain defeated after save and replay',()=>{
 validatePatrolLanes();
 const r=new Seclusion(2096,PATROL_RULES);assert.equal(r.state.patrols.length,5);
 assert.notDeepEqual(patrolCenter(0,0),patrolCenter(0,120));
 until(r,left,s=>s.position[0]<=-2.4);
 until(r,C.idle,s=>s.health<100,100);
 until(r,s=>aim(s,0,true),s=>s.patrols[0].hp===0,200);
 assert.equal(r.state.patrols[0].cooldown,0);assert.ok(r.state.weapon.shots>=2);const hp=r.state.health;
 for(let i=0;i<160;i++)r.step(C.idle);
 assert.equal(r.state.health,hp);assert.equal(r.state.patrols[0].hp,0);
 assert.equal(restoreRun(r.exportRun()).exportRun(),r.exportRun());
 assert.equal(decodeSave(encodeSave(r)).exportRun(),r.exportRun());
 const bad=JSON.parse(r.exportRun());bad.result.patrols[0].hp=2;assert.throws(()=>restoreRun(JSON.stringify(bad)),/mismatch/);
 const west=patrolCenter(2,0),yaw=Math.atan2(-32-west[0],29-west[2]);
 assert.equal(patrolHit(initialPatrols(),0,[-32,29],yaw,0,true,[0,19]),-1,'solid West Works building occludes the patrol');
});
test('v4 history remains unchanged; explicitly anchored patrol upgrade writes separate v5 slot',()=>{
 const old=new Seclusion(2096,ARMOURY_RULES);old.step(C.use);
 const raw=old.exportRun(),oldSave=encodeSave(old);
 const next=Seclusion.continuePatrol(restoreRun(raw)),{patrols,...projection}=next.state;
 assert.deepEqual(projection,old.state);assert.equal(patrols.length,PATROLS.length);
 next.step(C.idle);assert.equal(restoreRun(next.exportRun()).exportRun(),next.exportRun());
 assert.equal(restoreRun(raw).exportRun(),raw);assert.equal(decodeSave(oldSave).exportRun(),raw);
 const db=new Map([[ARMOURY_SLOT,oldSave]]),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 saveLocal(storage,next);assert.equal(db.get(ARMOURY_SLOT),oldSave);assert.equal(decodeSave(db.get(PATROL_SLOT)).exportRun(),next.exportRun());
});
test('historical public campaign route still completes with no patrol kill requirement',()=>{
 const record=JSON.parse(route().run.exportRun()),r=new Seclusion(record.seed,PATROL_RULES);
 for(const c of record.commands)r.step(c);
 assert.equal(r.state.story.ending,'guild');assert.equal(r.state.credits,336);
 until(r,C.back,s=>s.position[1]>=52,2200);until(r,C.brake,s=>s.vehicle.speed===0);r.step(C.use);r.step(C.use);
 assert.equal(r.state.phase,'complete');assert.equal(r.state.finale,'resolved');assert.equal(r.state.patrols.filter(x=>x.hp).length,5);
});
