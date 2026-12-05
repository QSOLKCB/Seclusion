// SPDX-License-Identifier: Apache-2.0
import {compileChapter,compileRecordedChapter,admitChapter,scopeDistricts} from './chapter.js';
import {readDocument,identifier,rows} from './chapter-data.js';
import {atSite,distance,move,transfer} from './chapter-movement.js';
import {admitCityCommand} from '../city/state.js';
import {hitDistance} from '../city/combat.js';
import {initialAircraft} from '../city/flight.js';
import {invariant,InvariantError} from '../city/invariants.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {admitBuild,FRAMES,machineStats} from '../machines/domain.js';
import {fields,loadout as equipment,stats,initialGear,weaponTick,aimAngles} from '../armoury/equipment.js';

import {LINKED_RULES,SOLID_LINKED_RULES,LINKED_SEGMENTS,admitLink,admitMounted} from './linked-data.js';
import {spawnOpponent,stepOpponent} from './opposition.js';
import {admitOpponentSpawn,solidChapterGeometry,assertSolidChapter} from './solid-opposition.js';
import {mountedTick} from '../playability/resources.js';
import {ChapterDurationError,CHAPTER_TICK_LIMIT} from './chapter-duration.js';
const historicalPlayback=Symbol('standalone v2 playback'),archivedRuns=new WeakSet();
export const CHAPTER_RULES='seclusion.chapter-run.v2', CHAPTER_TICKS=CHAPTER_TICK_LIMIT, CHAPTER_RUN_BYTES=1024*1024;
const DISPATCHED_RULES='seclusion.dispatched-chapter.v1';
function admitDispatch(value){
 if(value===null)return null;
 if(!fields(value,['campaign','operation','prior','districts'])||typeof value.prior!=='string'||!/^[a-f0-9]{64}$/.test(value.prior))throw TypeError('Invalid assignment identity.');
 const districts=rows(value.districts,16,'district access',1).map(identifier).sort();
 if(new Set(districts).size!==districts.length)throw Error('Duplicate access district.');
 return Object.freeze({campaign:identifier(value.campaign),operation:identifier(value.operation),prior:value.prior,districts:Object.freeze(districts)});
}
const factions=['neutral','guild','circuit'];
const body=build=>FRAMES.find(f=>f.id===build.frame);
function admitLoadout(raw) {
 if(raw===null)return null;
 if(!fields(raw,['road','air','equipment']))throw TypeError('Invalid chapter loadout');
 const road=admitBuild(raw.road),air=admitBuild(raw.air);
 if(body(road).kind!=='road'||body(air).kind!=='air')throw TypeError('Wrong deployed machine kind');
 return Object.freeze({road,air,equipment:equipment(raw.equipment)});
}
const freezePose=v=>Object.freeze({...v,position:Object.freeze(v.position)});
function freezeState(s) {
 return Object.freeze({...s,position:Object.freeze(s.position),road:freezePose(s.road),air:freezePose(s.air),
  weapon:Object.freeze(s.weapon),visited:Object.freeze(s.visited)});
}
function targetHit(s,target,compiled,spec){
 const origin=[s.position[0],s.mode==='air'?s.air.altitude:1.59,s.position[1]];
 const [x,z]=target.position;
 const [yaw,pitch]=aimAngles(s.yaw,s.pitch,2096,s.weapon.shots,spec.spread),cos=Math.cos(pitch);
 const ray=[-Math.sin(yaw)*cos,Math.sin(pitch),-Math.cos(yaw)*cos];
 const reach=hitDistance(origin,ray,[x-.45,.25,z-.45],[x+.45,1.95,z+.45],18);
 if(reach===Infinity||compiled.world.boxes.some(b=>hitDistance(origin,ray,b.min,b.max,reach)<=reach))return false;
 for(const kind of ['road','air']){
  if(s.mode===kind)continue;
  const m=s[kind],r=kind==='air'?1.45:2,y=kind==='air'?m.altitude:0;
  const [mx,mz]=m.position;
  if(hitDistance(origin,ray,[mx-r,kind==='air'?y-.55:0,mz-r],[mx+r,kind==='air'?y+.55:1.47,mz+r],reach)<=reach)return false;
 }
 return true;
}
function checkState(before,after,node,startTick,initialCredits,totalRounds){
 invariant(after.tick===before.tick+1&&after.tick<=startTick+CHAPTER_TICKS,'INV-TIME-CHAPTER-001','Bounded accepted tick');
 invariant(after.road.driver===(after.mode==='road'?'courier':null)&&after.air.pilot===(after.mode==='air'?'courier':null)&&
  (after.mode==='road'||after.road.speed===0)&&(after.mode==='air'||after.air.speed===0),'INV-STATE-CHAPTER-001','Exclusive machine control');
 invariant([after.yaw,after.pitch,...after.position,...after.road.position,...after.air.position,after.air.altitude].every(Number.isFinite)&&
  (after.mode==='ground'||distance(after.position,after[after.mode].position)===0),'INV-SPACE-CHAPTER-001','Finite owned pose');
 invariant(after.health>=0&&after.health<=100&&after.road.hull>=0&&after.road.hull<=100&&after.air.hull>=0&&after.air.hull<=100&&
  after.weapon.mag+after.weapon.reserve+after.weapon.shots===totalRounds,'INV-LIFE-CHAPTER-001','Health, hull and ammunition');
 invariant(after.credits===initialCredits+(after.phase==='clear'?node.reward:0)&&after.visited.length<=before.visited.length+1&&
  after.inheritedFaction===before.inheritedFaction,'INV-STATE-CHAPTER-002','Single objective, ending and reward');
}

export class ChapterRun {
 #link=null;#origin=null;#index=0;#startTick=0;#opponents=new Map();#totalRounds=18;#rules=LINKED_RULES;
 #compiled;#dispatch;#initialFaction;#loadout;#builds;#layout;#profiles;#spec;#state;#commands=[];#checkpoint=null;#fault=null;
 constructor(raw,faction='neutral',loadout=null,dispatch=null,playback=null,linked=null,rules=LINKED_RULES){
  if(!factions.includes(faction))throw TypeError('Unknown initial chapter faction');
  if(![LINKED_RULES,SOLID_LINKED_RULES].includes(rules)||rules===SOLID_LINKED_RULES&&!linked)throw TypeError('Unknown linked gameplay rules');
  this.#rules=rules;
  this.#dispatch=admitDispatch(dispatch);
  const compiled=playback===historicalPlayback&&!this.#dispatch?compileRecordedChapter(raw):compileChapter(raw);
  if(linked&&(!fields(linked,['operationId','districts','carry','encounters'])||dispatch||playback||!loadout||faction==='neutral'))throw TypeError('Invalid linked chapter departure');
  this.#compiled=this.#dispatch||linked?scopeDistricts(compiled,(this.#dispatch??linked).districts):compiled;this.#initialFaction=faction;this.#loadout=admitLoadout(loadout);
  const {chapter,sites,assets}=this.#compiled;
  const site=kind=>Object.values(sites).find(s=>s.kind===kind);
  const builds={},yaw={};
  for(const placement of chapter.placements){
   const a=assets[placement.asset];if(a.kind==='prop')continue;
   const kind=a.kind==='machine'?body(a.build).kind:'equipment';
   builds[kind]=a.build;yaw[kind]=math.wrap(placement.turn*Math.PI/2);
  }
  this.#builds=this.#loadout??Object.freeze(builds);this.#spec=stats(this.#builds.equipment);
  this.#profiles={road:machineStats(this.#builds.road),air:machineStats(this.#builds.air)};
  this.#layout={pad:site('pad').position,yaw:yaw.air,clearAir:this.#compiled.geometry.clearAir};
  const road={id:body(this.#builds.road).instance,position:site('garage').position,yaw:yaw.road,speed:0,hull:100,driver:null};
  const air={...initialAircraft(this.#layout),id:body(this.#builds.air).instance,yaw:yaw.air};
  this.#state=freezeState({tick:0,mode:'ground',position:site('spawn').position,yaw:0,pitch:0,road,air,
   phase:'running',node:chapter.start,visited:[],inheritedFaction:faction,faction,decision:null,
   item:null,encounterHits:0,health:100,weapon:{mag:6,reserve:12,cooldown:0,shots:0},
   gear:Object.freeze({...initialGear(),owned:Object.freeze([this.#builds.equipment]),equipped:this.#builds.equipment}),
   credits:0,checkpoint:null,debrief:'',notice:''});
  if(linked){
   this.#link=admitLink(linked,this.#compiled,this.#builds.equipment,this.solid);
   const carry=this.#link.carry,s=this.#state;
   this.#totalRounds=carry.weapon.mag+carry.weapon.reserve+carry.weapon.shots;
   this.#opponents=new Map(this.#link.encounters.map(row=>[row.node,row.kind]));
   this.#state=freezeState({...s,health:carry.health,credits:carry.credits,gear:carry.gear,weapon:carry.weapon,
    ...(this.solid?{mounted:carry.mounted}:{}),
    road:{...s.road,hull:carry.roadHull},air:{...s.air,hull:carry.airHull},actor:this.#opponent(s.node,s)});
  }
 }
 #opponent(id,s){
  const kind=this.#opponents.get(id);if(!kind)return null;
  const node=this.#compiled.nodes[id],actor=spawnOpponent(node,this.#compiled.sites[node.site],kind);
  return this.solid?admitOpponentSpawn(actor,s,this.#compiled):actor;
 }
 get solid(){return this.#rules===SOLID_LINKED_RULES;}
 get link(){return this.#link;}
 get segment(){return Object.freeze({index:this.#index,startTick:this.#startTick,ticks:this.#commands.length});}
 get commands(){return this.#commands.map(row=>row.slice());}
 get earned(){return this.#state.credits-(this.#link?.carry.credits??0);}
 get carry(){
  const s=this.#state;
  return Object.freeze({credits:s.credits,health:s.health,roadHull:s.road.hull,airHull:s.air.hull,weapon:s.weapon,gear:s.gear,...(this.solid?{mounted:s.mounted}:{})});
 }
 static continueLinked(before){
  if(!(before instanceof ChapterRun)||!before.#link||before.#fault||before.#state.phase!=='checkpoint'||
   before.#commands.length!==CHAPTER_TICKS||before.#index+1>=LINKED_SEGMENTS)throw Error('A verified closed linked segment is required');
  const run=new ChapterRun(before.chapter,before.initialFaction,before.loadout,null,null,before.#link,before.#rules);
  run.#origin=before;run.#index=before.#index+1;run.#startTick=before.state.tick;
  run.#state=freezeState({...before.state,phase:'running'});run.#checkpoint=before.#checkpoint;
  return run;
 }
 get dispatch(){return this.#dispatch;}
 get chapter(){return this.#compiled.chapter;}
 get compiled(){return this.#compiled;}
 get state(){return this.#state;}
 get initialFaction(){return this.#initialFaction;}
 get loadout(){return this.#loadout;}
 get builds(){return this.#builds;}
 get target(){return this.#compiled.sites[this.#compiled.nodes[this.#state.node].site]??null;}
 get fault(){return this.#fault;}
 step(raw){
  if(archivedRuns.has(this))throw Error('Archived chapter playback is read-only.');
  if(this.#fault)throw this.#fault;
  if(this.#state.phase!=='running')throw Error('Chapter ended');
  const c=admitCityCommand(raw);
  try{return this.#advance(c);}catch(e){if(e instanceof InvariantError)this.#fault=e;throw e;}
 }
 #advance(c){
  const before=this.#state,compiled=this.solid?{...this.#compiled,geometry:solidChapterGeometry(this.#compiled,before)}:this.#compiled,node=compiled.nodes[before.node],site=compiled.sites[node.site];
  const layout=this.solid?{...this.#layout,clearAir:compiled.geometry.clearAir}:this.#layout;
  const use=Boolean(c[4]),action=c[9],tick=before.tick+1;
  let s={...before,tick,notice:''};
  const interact=use&&s.mode==='ground'&&atSite(compiled,s,site)&&
    !['branch','choice','reach','air-waypoint','enter','defeat'].includes(node.op);
  if(use&&!interact)s=transfer(s,compiled,layout,node.op==='enter'?node.mode:null);
  else if(!use)s=move(s,c,compiled,layout,this.#profiles);
  const enabled=!use&&!action&&(s.mode==='ground'||s[s.mode].hull>0);
  let shot=weaponTick(s.weapon,s.gear,{fire:enabled&&c[6]&&(!this.solid||s.mode==='ground'),reload:enabled&&c[7]&&(!this.solid||s.mode==='ground')},this.#spec);
  s.weapon=shot.weapon;s.gear=shot.gear;
  if(this.solid&&s.mode!=='ground'){
   shot=mountedTick(s.mounted[s.mode],{fire:enabled&&c[6],reload:enabled&&c[7],turn:!use?c[2]:0,look:!use?c[3]:0});
   s.mounted=Object.freeze({...s.mounted,[s.mode]:shot.weapon});
  }
  if(this.solid){
   if(shot.notice!=='none')s.notice=shot.notice;
   else if(c[6]||c[7])s.notice=s.gear.reloadLeft?'reloading':!s.weapon.mag&&!s.weapon.reserve?'no-reserve':s.weapon.cooldown?'cooling':'magazine-full';
  }
  let next=null;
  switch(node.op){
   case 'branch':next=(s.decision??s.faction)===node.faction?node.yes:node.no;break;
   case 'choice':
    if(s.mode==='ground'&&atSite(compiled,s,site)&&(action===13||action===14)){
     s.decision=action===13?'guild':'circuit';
     s.faction=s.inheritedFaction==='neutral'?s.decision:s.inheritedFaction;
     next=node[s.decision];
    }
    break;
   case 'enter':
    if(use&&before.mode==='ground'&&s.mode===node.mode&&distance(s.position,site.position)<=3.5)next=node.next;
    break;
   case 'air-waypoint':
   case 'reach': {
    const mode=node.mode??'air';
    if(s.mode!==mode)break;
    if(mode==='air'){
     if(Math.hypot(s.position[0]-site.position[0],s.air.altitude-site.altitude,s.position[1]-site.position[1])<=2&&
      compiled.geometry.clearAir([s.position[0],s.air.altitude,s.position[1]],[site.position[0],site.altitude,site.position[1]],s.road.position))next=node.next;
    }else if(atSite(compiled,s,site,mode==='ground'?1.5:2.5))next=node.next;
    break;
   }
   case 'defeat':
    if(this.#link){
     if(s.health>0&&(s.mode==='ground'||s[s.mode].hull>0)&&
      stepOpponent(s,site,compiled.world,shot.notice==='shot',this.solid&&s.mode!=='ground'?{damage:2,spread:0}:this.#spec,this.#profiles,this.solid?this.#compiled:null))next=node.next;
     break;
    }
    if(shot.notice==='shot'&&targetHit(s,site,compiled,this.#spec)){
     s.encounterHits+=this.#spec.damage;s.notice='Signal sentry hit.';
     if(s.encounterHits>=node.hits){s.encounterHits=0;next=node.next;s.notice='Signal sentry offline.';}
    }
    if(!next&&s.mode==='ground'&&tick%90===0&&atSite(compiled,s,site,9))s.health=Math.max(0,s.health-6);
    break;
   default:
    if(!interact)break;
    if(node.op==='recover'){if(s.item)break;s.item=node.item;}
    if(node.op==='deliver'){if(s.item!==node.item)break;s.item=null;}
    if(node.op==='interact')s.notice=node.dialogue;
    if(node.op==='checkpoint')s.checkpoint=node.id;
    if(node.op==='complete'){s.phase='clear';s.credits=(this.#link?.carry.credits??0)+node.reward;s.debrief=node.label;}
    else next=node.next;
  }
  if(next||s.phase==='clear'){s.visited=[...s.visited,node.id];if(next)s.node=next;}
  if(this.#link&&next)s.actor=this.#opponent(next,s);
  const wrecked=this.#link?s.mode!=='ground'&&s[s.mode].hull===0:s.road.hull===0||s.air.hull===0;
  if(s.health===0||wrecked)s.phase='failed';
  else if(s.phase==='running'&&tick===this.#startTick+CHAPTER_TICKS)
   s.phase=this.#link&&this.#index+1<LINKED_SEGMENTS?'checkpoint':'timeout';
  checkState(before,s,node,this.#startTick,this.#link?.carry.credits??0,this.#totalRounds);
  if(this.solid){assertSolidChapter(s);admitMounted(s.mounted);}
  const candidate=freezeState(s);
  this.#commands.push(c);this.#state=candidate;
  if(next&&node.op==='checkpoint')this.#checkpoint=candidate;
  return candidate;
 }
 #serialize(state){
  if(this.#link){
   const segments=[];
   for(let run=this;run;run=run.#origin){
    if(state.tick>run.#startTick||!run.#index)segments.unshift(run.#commands.slice(0,Math.max(0,state.tick-run.#startTick)));
   }
   // The first state of a continued segment can share the previous tick.
   if(state===this.#state&&this.#index&&this.#commands.length===0)segments.push([]);
   return JSON.stringify({rules:this.#rules,math:math.id,chapter:this.chapter,initialFaction:this.initialFaction,
    loadout:this.loadout,link:this.#link,segments,result:state});
  }
  return JSON.stringify({rules:this.#dispatch?DISPATCHED_RULES:CHAPTER_RULES,...(this.#dispatch?{dispatch:this.#dispatch}:{}),math:math.id,chapter:this.chapter,initialFaction:this.initialFaction,
   loadout:this.loadout,commands:this.#commands.slice(0,state.tick),result:state});
 }
 exportRun(){return this.#serialize(this.#state);}
 exportCheckpoint(){if(!this.#checkpoint)throw Error('Reach a chapter checkpoint first');return this.#serialize(this.#checkpoint);}
}
export function restoreChapter(text,expectedChapter=null){
 const r=readDocument(text,CHAPTER_RUN_BYTES);
 const dispatched=r?.rules===DISPATCHED_RULES;
 if(!fields(r,['rules','math','chapter','initialFaction','loadout','commands','result',...(dispatched?['dispatch']:[])])||
  (!dispatched&&r.rules!==CHAPTER_RULES)||(dispatched&&!r.dispatch)||r.math!==math.id||!Array.isArray(r.commands)||r.commands.length>CHAPTER_TICKS)throw TypeError('Invalid chapter replay');
 let run,archived=false;
 try{run=new ChapterRun(r.chapter,r.initialFaction,r.loadout,dispatched?r.dispatch:null);}
 catch(error){
  if(dispatched||!(error instanceof ChapterDurationError))throw error;
  run=new ChapterRun(r.chapter,r.initialFaction,r.loadout,null,historicalPlayback);
  archived=true;
 }
 if(expectedChapter){
  const expected=archived?compileRecordedChapter(expectedChapter).chapter:admitChapter(expectedChapter);
  if(JSON.stringify(run.chapter)!==JSON.stringify(expected))throw Error('Replay belongs to a different chapter');
 }
 for(const c of r.commands)run.step(c);
 if(JSON.stringify(r.result)!==JSON.stringify(run.state))throw Error('Chapter replay result mismatch');
 if(archived)archivedRuns.add(run);
 return run;
}
export function verifyChapter(text){return restoreChapter(text).state;}
