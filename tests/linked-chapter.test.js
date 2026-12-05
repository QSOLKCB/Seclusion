import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {starterChapter} from '../src/foundry/chapter.js';
import {ChapterRun,restoreChapter,CHAPTER_TICKS} from '../src/foundry/chapter-run.js';
import {startLinkedChapter,continueLinkedChapter,restoreLinkedChapter} from '../src/foundry/linked-chapter.js';
import {chapterBoard} from '../src/lab/chapter-fixtures.js';
import {finishNightOperation} from '../src/lab/long-night-route.js';
import {actorVertices} from '../src/foundry/linked-models.js';

const idle=Array(10).fill(0);
function fixture(kind){
 const chapter=structuredClone(starterChapter()),site=chapter.sites.find(s=>s.kind==='encounter');
 const nodes=[{id:'check-in',op:'checkpoint',label:'Log departure',site:'crew-bunk',next:kind==='interceptor'?'take-off':'contact-unit'}];
 if(kind==='interceptor'){
  site.x=16;site.z=6;
  nodes.push({id:'take-off',op:'enter',mode:'air',site:'roof-apron',label:'Board the shuttle',next:'contact-unit'});
 }
 nodes.push({id:'contact-unit',op:'defeat',site:site.id,hits:3,label:'Restore control',next:'debrief'},
  {id:'debrief',op:'complete',site:'archive-door',label:'Report',reward:20});
 chapter.nodes=nodes;chapter.start=nodes[0].id;
 const initial=new ChapterRun(chapter),config={operationId:'night-shift',faction:'guild',loadout:initial.builds,
  carry:{...initial.carry,credits:17},districts:chapter.city.districts.map(d=>d.id),encounters:[{node:'contact-unit',kind}]};
 return {chapter,config};
}
test('linked actor archetypes have distinct geometry, react to admitted shots, and can end an operation',()=>{
 const shapes=new Set();
 for(const kind of ['sentry','patrol','interceptor']){
  const {chapter,config}=fixture(kind),run=startLinkedChapter(chapter,config);
  let sight=null;finishNightOperation(run,'guild',(n,r,stage)=>{if(stage==='engaged')sight=r.exportRun();});
  assert.equal(run.earned,20);assert.equal(run.state.credits,37);assert.equal(run.state.actor,null);
  assert.equal(run.state.visited.filter(id=>id==='contact-unit').length,1);
  assert.equal(run.carry.weapon.mag+run.carry.weapon.reserve+run.carry.weapon.shots,18);
  assert.equal(restoreLinkedChapter(run.exportRun()).exportRun(),run.exportRun());
  assert.throws(()=>restoreChapter(run.exportRun()));
  const active=restoreLinkedChapter(sight);shapes.add(JSON.stringify(actorVertices(kind)));
  const start=active.state.actor;for(let i=0;i<10;i++)active.step(idle);
  assert.equal(start.node,active.state.actor.node);assert.equal(start.hp,active.state.actor.hp);
  assert.equal(JSON.stringify(start.position)===JSON.stringify(active.state.actor.position),kind==='sentry');
  for(let i=0;i<7000&&active.state.phase==='running';i++)active.step(idle);
  assert.equal(active.state.phase,'failed',kind);assert.equal(active.earned,0);assert.equal(active.state.credits,17);
  assert.equal(kind==='interceptor'?active.state.air.hull:active.state.health,0);
  assert.equal(restoreLinkedChapter(active.exportCheckpoint()).state.node,kind==='interceptor'?'take-off':'contact-unit');
 }
 assert.equal(shapes.size,3);assert.equal(shapes.has(JSON.stringify(actorVertices('resident'))),false);
});
test('live carrier combat, checkpoint, all carried resources and yaw cross a real 18000-tick boundary',()=>{
 const {chapter,config}=fixture('interceptor'),original=startLinkedChapter(chapter,config);
 let prefix;finishNightOperation(original,'guild',(_n,r,stage)=>{if(stage==='engaged')prefix=r.commands;});
 const r=startLinkedChapter(chapter,config);
 for(let i=0;i<CHAPTER_TICKS-prefix.length-1;i++)r.step(idle);
 for(const c of prefix)r.step(c);
 const hp=r.state.actor.hp;r.step(idle.with(6,1));
 assert.equal(r.state.phase,'checkpoint');assert.equal(r.state.mode,'air');assert.ok(r.state.actor.hp<hp);
 assert.equal(r.state.checkpoint,'check-in');assert.equal(r.segment.ticks,CHAPTER_TICKS);
 const q=continueLinkedChapter(r);
 assert.deepEqual(q.state,{...r.state,phase:'running'});assert.deepEqual(q.carry,r.carry);
 assert.deepEqual(q.segment,{index:1,startTick:18000,ticks:0});
 assert.equal(restoreLinkedChapter(q.exportRun()).exportRun(),q.exportRun());
 finishNightOperation(q);assert.ok(q.state.tick>18000);assert.equal(q.earned,20);
 assert.equal(restoreLinkedChapter(q.exportRun()).exportRun(),q.exportRun());
 const recovered=restoreLinkedChapter(q.exportCheckpoint());
 assert.equal(recovered.state.checkpoint,'check-in');assert.equal(recovered.state.mode,'ground');
 assert.equal(recovered.earned,0);assert.equal(recovered.state.tick,CHAPTER_TICKS-prefix.length);
 assert.throws(()=>continueLinkedChapter(q),/closed/);
});
test('boundaries reject unknown actor assignments, invalid carry, duplicate result and fabricated segment',()=>{
 const {chapter,config}=fixture('patrol');const run=startLinkedChapter(chapter,config);
 for(const extra of [{encounters:[]},{encounters:[...config.encounters,...config.encounters]},{districts:['absent']},
  {carry:{...config.carry,health:-1}},{carry:{...config.carry,gear:{...config.carry.gear,owned:[]}}}])assert.throws(()=>startLinkedChapter(chapter,{...config,...extra}));
 run.step(idle);const original=run.exportRun(),commands=run.commands;commands[0][9]=14;
 assert.equal(run.exportRun(),original);const tape=JSON.parse(original);tape.segments.push([]);assert.throws(()=>restoreLinkedChapter(JSON.stringify(tape)));
 tape.segments.pop();tape.result.credits++;assert.throws(()=>restoreLinkedChapter(JSON.stringify(tape)),/mismatch/);
 const blocked=structuredClone(chapter),site=blocked.sites.find(s=>s.kind==='encounter');site.x=0;
 assert.throws(()=>startLinkedChapter(blocked,config));
});

test('eight bounded operation segments close permanently at the cumulative tick ceiling',()=>{
 const {chapter,config}=fixture('sentry');
 let run=startLinkedChapter(chapter,config);
 for(let index=0;index<8;index++){
  assert.equal(run.segment.startTick,index*CHAPTER_TICKS);
  for(let i=0;i<CHAPTER_TICKS;i++)run.step(idle);
  assert.equal(run.segment.ticks,CHAPTER_TICKS);
  if(index<7){assert.equal(run.state.phase,'checkpoint');run=continueLinkedChapter(run);}
 }
 assert.equal(run.state.phase,'timeout');assert.equal(run.state.tick,8*CHAPTER_TICKS);
 assert.equal(run.earned,0);assert.throws(()=>continueLinkedChapter(run));
 const text=run.exportRun();assert.equal(restoreLinkedChapter(text).exportRun(),text);
});

test('a parked road operator can disable the moving relay, and its return pulse damages the occupied hull',()=>{
 const {chapter,config}=fixture('patrol'),target=chapter.sites.find(s=>s.kind==='encounter');
 target.x=12;target.z=15;chapter.nodes[0].next='drive-works';
 chapter.nodes.push({id:'drive-works',op:'enter',site:'motor-yard',mode:'road',label:'Board the yard courier',next:'contact-unit'});
 const r=startLinkedChapter(chapter,config);
 r.step(idle.with(4,1));chapterBoard(r,'road');
 assert.equal(r.state.mode,'road');assert.equal(r.state.actor.kind,'patrol');
 const active=startLinkedChapter(chapter,{...config,carry:{...config.carry,roadHull:1}});
 for(const c of r.commands)active.step(c);
 while(active.state.phase==='running'&&active.state.tick<r.state.tick+100)active.step(idle);
 assert.equal(active.state.phase,'failed');assert.equal(active.state.road.hull,0);assert.equal(active.state.health,100);
 for(let i=0;i<260&&r.state.actor;i++){
  const aimed=Math.abs(r.state.actor.position[0]-r.state.position[0])<.55;
  r.step(idle.with(6,Number(aimed)));
 }
 assert.equal(r.state.node,'debrief');assert.equal(r.state.actor,null);assert.ok(r.state.road.hull>0);assert.equal(r.state.weapon.shots,3);
});
