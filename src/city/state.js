// SPDX-License-Identifier: Apache-2.0
import {clamp} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {scene,world,GARAGE,PARK,DROP,DOOR,GUARD,PAD,PAD_EXIT,HUB,districtAt} from './scene.js';
import {shotHits,guardSees,guardHitDistance} from './combat.js';
import {initialAircraft,flightStep,canLaunch,canLand,landAircraft,airClear} from './flight.js';
import {initialEconomy,transact,advanceProgress} from '../underworld/economy.js';
import {initialStory,discover,storyAction,leaveTerminal} from '../signal/story.js';
import {invariant,assertState,InvariantError} from './invariants.js';
import {initialGear,trade,identity,stats,weaponTick,aimAngles,fields} from '../armoury/equipment.js';
import {initialPatrols,advancePatrols,assertPatrols,validatePatrolLanes,patrolTarget} from './patrols.js';
export const ARMOURY_RULES='seclusion.city-armoury.v1',PATROL_RULES='seclusion.city-patrol.v1';
export const RULES='seclusion.city-campaign.v1', CONTENT='northern-city.v1', ENGINE='fpsjs-1.0.0/vanillajs-3.5.0';
export const MAX_TICKS=36000, MAX_BYTES=2*1024*1024, REWARD=150;
import {historicalSpatial,createSpatial,CAR_RADIUS,FOOT_RADIUS} from './spatial.js';
export {CAR_RADIUS,FOOT_RADIUS};
import {initialSorties,advanceSortie} from '../machines/sorties.js';
import {stepRoad} from './road.js';
import {initialMachines,machineStats,machineCapacity,reduceMachineAction,assertMachines,MACHINE_ACTION_FORMAT} from '../machines/domain.js';
export const MACHINE_RULES='seclusion.machine-garage.v1', PLAYABILITY_RULES='seclusion.playability.v1',GENESIS_RULES='seclusion.genesis.v1',HOSTILE_RULES='seclusion.hostile-city.v1';
import {hostileCatalogue,initialHostile,HOSTILE_CONTENT} from '../hostile/catalogue.js';
import {hostileWeaponStats,hostileWeaponTick,hostileMountedTick,mountedProfile,reconfigureHandheld} from '../hostile/equipment.js';
import {stepHostiles,collectHostileDrop,assertHostiles} from '../hostile/combat.js';
import {hostileObjectives,hostileMissionUse,advanceHostileMission,assertHostileMission} from '../hostile/missions.js';
import {reduceHostileAction,HOSTILE_ACTION_FORMAT} from '../hostile/actions.js';
import {genesisWorld,createGenesisSpatial,genesisAirLayout} from '../genesis/integration.js';
import {initialGenesis,genesisObjectives,genesisUse,advanceGenesis,assertGenesis} from '../genesis/progression.js';
import {initialPlayability,collectSupply,mountedTick,assertPlayability} from '../playability/resources.js';
import {actorBodies,playerBody,groundClear,sweepClear,advanceSolidPatrols,solidEncounterClear,selectHostile,overlaps,assertSolidActors,solidConflict,encounterNavigation} from '../playability/actors.js';
const machineEdition=edition=>edition===MACHINE_RULES||edition===PLAYABILITY_RULES||edition===GENESIS_RULES||edition===HOSTILE_RULES;
const generatedEdition=edition=>edition===GENESIS_RULES||edition===HOSTILE_RULES;
const PREVIOUS_MACHINE_CONTENT='free-city.machine-garage.sorties.v1';
const MACHINE_CONTENT='free-city.machine-garage.sorties.v2';
const cityEdition=edition=>edition===FREE_CITY_RULES||machineEdition(edition);
const contentFor=edition=>edition===HOSTILE_RULES?HOSTILE_CONTENT:edition===GENESIS_RULES?'seclusion.genesis.content.v1':edition===PLAYABILITY_RULES?'free-city.playability.v1':edition===MACHINE_RULES?MACHINE_CONTENT:cityEdition(edition)?FREE_CITY_CONTENT:CONTENT;
const compatibleContent=(edition,content)=>content===contentFor(edition)||(edition===MACHINE_RULES&&content===PREVIOUS_MACHINE_CONTENT);
function fittedProfile(s,kind){
 const machines=s.machines;
 return machines?machineStats(machines.assets[machines.active[kind]].equipped):null;
}
import {FREE_CITY_MATH} from '../free-city/math.js';
import {FREE_CITY_WORLD,FREE_CITY_CONTENT,FREE_CITY_SITES} from '../free-city/world.js';
import {initialFreeCity,reduceCityAction,resolveCityInteraction,advanceCity,quoteTrade,cargoUnits,activeMissionActors,assertFreeCity,catalogueFor} from '../free-city/domain.js';
import {initialEncounters,encounterHitDistance,stepEncounters,assertEncounters,reconcileEncounters} from '../free-city/encounters.js';
export const FREE_CITY_RULES='seclusion.free-city.v1',FREE_CITY_MAX_BYTES=8*1024*1024,FREE_CITY_SEGMENTS=8;
export class ReplayCapacityError extends RangeError {}
const freeSpatial=createSpatial(FREE_CITY_WORLD,FREE_CITY_MATH),bytes=text=>new TextEncoder().encode(text).length;

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const yawWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function initialCitySupplies(edition){const p=initialPlayability();return generatedEdition(edition)?Object.freeze({...p,...(edition===HOSTILE_RULES?{initialRounds:60}:{}),mounted:Object.freeze({...p.mounted,road:Object.freeze({...p.mounted.road,yaw:FREE_CITY_MATH.wrap(Math.PI)})})}):p;}
function freeze(s){return Object.freeze({...s,position:Object.freeze([...s.position]),inventory:Object.freeze([...s.inventory]),vehicle:Object.freeze({...s.vehicle,position:Object.freeze([...s.vehicle.position])}),mission:Object.freeze({...s.mission}),annex:Object.freeze({...s.annex}),weapon:Object.freeze({...s.weapon}),aircraft:Object.freeze({...s.aircraft,position:Object.freeze([...s.aircraft.position])}),economy:Object.freeze({...s.economy,factions:Object.freeze({...s.economy.factions}),salvage:Object.freeze({...s.economy.salvage})}),story:Object.freeze({...s.story})});}
export function admitCityCommand(c){
 if(!Array.isArray(c)||Object.getPrototypeOf(c)!==Array.prototype||c.length!==10||Reflect.ownKeys(c).length!==11)throw TypeError('Expected ten tick inputs');
 const row=[];for(let i=0;i<10;i++){const n=Object.getOwnPropertyDescriptor(c,i)?.value,max=i===9?14:i===2||i===3?127:1;if(!Number.isInteger(n)||n<((i>=4&&i<8)||i===9?0:-max)||n>max)throw RangeError('Invalid tick input');row.push(n===0?0:n);}return row;
}
export class Seclusion {
 #state;#commands=[];#seed;#fault=null;#edition;#content;#anchor=null;#transactions=0;#space=historicalSpatial;#world=world;#segment=0;#segmentStart=0;#journalBytes=0;#anchorBytes=4;#context=null;#catalogue=null;#generated=null;#objectives=null;#hostileCatalogue=null;#hostileObjectives=null;#guildObjectives=null;
 constructor(seed=2096,edition=RULES,content=contentFor(edition),worldSpec=null){
  if(!compatibleContent(edition,content))throw Error('Unsupported city content');
  this.#content=content;
  if(![RULES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(edition))throw Error('Unknown city edition');this.#edition=edition;
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError('Invalid seed');
  if(cityEdition(edition)){this.#world=FREE_CITY_WORLD;this.#space=freeSpatial;}
  if(generatedEdition(edition)){this.#world=genesisWorld(worldSpec??{seed});if(this.#world.generated.spec.seed!==seed)throw Error('World seed must match the campaign seed.');this.#generated=this.#world.generated;this.#objectives=genesisObjectives(this.#world);this.#space=createGenesisSpatial(this.#world,()=>this.#state);}
  if(edition===HOSTILE_RULES){this.#hostileCatalogue=hostileCatalogue(this.#world);this.#hostileObjectives=hostileObjectives(this.#world);this.#guildObjectives=hostileObjectives(this.#world,'guild');}
  if((edition===PATROL_RULES||cityEdition(edition)))validatePatrolLanes(this.#world);this.#seed=seed;const rng=(Math.imul(seed,1664525)+1013904223)>>>0;
  this.#state=freeze({tick:0,mode:'ground',district:'district-09',player:'courier-01',position:scene.spawn,yaw:0,pitch:0,health:100,credits:0,inventory:[],rng,vehicle:{id:'courier-car-01',position:PARK,yaw:generatedEdition(edition)?FREE_CITY_MATH.wrap(Math.PI):0,speed:0,hull:100,driver:null},mission:{id:'dispatch-09',status:'available',reward:0},annex:{doorOpen:false,guardHP:3,guardCooldown:0,status:'locked'},weapon:{mag:edition===HOSTILE_RULES?12:6,reserve:[PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(edition)?48:12,cooldown:0,shots:0},aircraft:initialAircraft(),economy:initialEconomy(),story:initialStory(),finale:'pending',phase:'running',notice:'garage',...(edition!==RULES?{gear:initialGear()}:{}),...((edition===PATROL_RULES||cityEdition(edition))?{patrols:initialPatrols()}: {}),...(cityEdition(edition)?{freeCity:initialFreeCity(seed),encounters:initialEncounters()}: {}),...(machineEdition(edition)?{machines:initialMachines(),sorties:initialSorties()}:{}),...([PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(edition)?{playability:initialCitySupplies(edition)}:{} ),...(generatedEdition(edition)?{genesis:initialGenesis(this.#world)}:{}),...(edition===HOSTILE_RULES?{hostile:initialHostile(this.#world,this.#hostileCatalogue)}:{})});
 }
 static continueLegacy(legacy){
  if(!(legacy instanceof Seclusion)||legacy.#edition!==RULES||legacy.fault)throw Error('Expected verified legacy city');
  const run=new Seclusion(legacy.#seed,ARMOURY_RULES);
  run.#anchor=legacy.exportRun();run.#state=freeze({...legacy.state,gear:initialGear()});return run;
 }
 static continuePatrol(legacy){
  if(!(legacy instanceof Seclusion)||legacy.#edition!==ARMOURY_RULES||legacy.fault)throw Error('Expected verified Armoury campaign');
  const run=new Seclusion(legacy.#seed,PATROL_RULES);
  run.#anchor=legacy.exportRun();run.#state=freeze({...legacy.state,patrols:initialPatrols()});return run;
 }
 static continueFreeCity(previous){
  if(previous instanceof Seclusion&&machineEdition(previous.#edition))throw Error('Use Machine Garage continuation for this edition');
  return Seclusion.#continueCity(previous,FREE_CITY_RULES);
 }
 static continueHostile(previous,spec=null){return Seclusion.#continueCity(previous,HOSTILE_RULES,contentFor(HOSTILE_RULES),spec);}
 static continueGenesis(previous,spec=null){return Seclusion.#continueCity(previous,GENESIS_RULES,contentFor(GENESIS_RULES),spec);}
 static continuePlayability(previous){if(generatedEdition(previous?.edition))throw Error('Use Genesis continuation to preserve this world.');return Seclusion.#continueCity(previous,PLAYABILITY_RULES);}
 static continueMachines(previous,content=MACHINE_CONTENT){
  if(previous instanceof Seclusion&&[PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(previous.#edition))throw Error('Use Playability continuation for this edition');
  if(previous instanceof Seclusion&&previous.#content===MACHINE_CONTENT&&content===PREVIOUS_MACHINE_CONTENT)throw Error('Cannot downgrade machine content');
  return Seclusion.#continueCity(previous,MACHINE_RULES,content);
 }
 static #continueCity(previous,edition,content=contentFor(edition),spec=null){
  if(!(previous instanceof Seclusion)||previous.fault||!['running','complete','timeout','checkpoint'].includes(previous.state.phase)||previous.state.health===0||previous.state.aircraft.hull===0)throw Error('Expected a viable verified campaign');
  if(cityEdition(previous.#edition)&&previous.#segment>=FREE_CITY_SEGMENTS-1)throw RangeError('Free City continuation limit');
  if(previous.#edition===HOSTILE_RULES&&edition!==HOSTILE_RULES)throw Error('Hostile City history cannot be downgraded.');
  if(generatedEdition(previous.#edition)&&!generatedEdition(edition))throw Error('Generated world history cannot be downgraded.');
  const run=new Seclusion(previous.#seed,edition,content,spec??previous.state.genesis?.spec??null),s=previous.state;
  if(s.genesis&&s.genesis.contentId!==run.#generated.contentId)throw Error('Continuation cannot replace the admitted world. Start a new game to change its settings.');
  run.#segment=cityEdition(previous.#edition)?previous.#segment+1:0;
  run.#segmentStart=s.tick;run.#anchor=previous.exportRun();run.#anchorBytes=bytes(run.#anchor);
  run.#state=freeze({...s,gear:s.gear??initialGear(),patrols:s.patrols??initialPatrols(),freeCity:s.freeCity??initialFreeCity(previous.#seed),encounters:s.encounters??initialEncounters(),phase:'running',notice:'city-continued',...(machineEdition(edition)?{machines:s.machines??initialMachines(),sorties:s.sorties??initialSorties()}:{}),...([PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(edition)?{playability:s.playability??Object.freeze({...initialPlayability(s.tick),initialRounds:18})}:{}),...(generatedEdition(edition)?{genesis:s.genesis??initialGenesis(run.#world)}:{}),...(edition===HOSTILE_RULES?{hostile:s.hostile??initialHostile(run.#world,run.#hostileCatalogue)}:{})});
  if(edition===HOSTILE_RULES&&!s.hostile){
   const fitted=reconfigureHandheld(run.#state,run.#state.gear);if(!fitted.ok)throw Error(fitted.reason+' The previous campaign is unchanged.');
   const changed=fitted.weapon.mag!==s.weapon.mag||run.#state.gear.reloadLeft>0;
   run.#state=freeze({...run.#state,weapon:fitted.weapon,gear:Object.freeze({...run.#state.gear,reloadLeft:0,reloadDuration:0}),notice:changed?'Hostile City continued. Excess loaded cells moved to reserve; press R to start a new reload.':run.#state.notice});
  }
  if([PLAYABILITY_RULES,GENESIS_RULES,HOSTILE_RULES].includes(edition)&&solidConflict(run.#state))throw Error('Move the courier and parked machines away from active opponents before continuing. Original history is unchanged.');
  const {clear}=run.#space,a=s.aircraft;
  if(!clear(s.vehicle.position,s.vehicle.position,CAR_RADIUS,null,s.annex.doorOpen,s.annex.guardHP>0,true)||
   s.mode==='ground'&&!clear(s.position,s.position,FOOT_RADIUS,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true)||
   !(run.#generated?genesisAirLayout(run.#world,run.#state).clearAir([a.position[0],a.altitude,a.position[1]],[a.position[0],a.altitude,a.position[1]],s.vehicle.position):airClear([a.position[0],a.altitude,a.position[1]],[a.position[0],a.altitude,a.position[1]],s.vehicle.position,run.#world)))throw Error('Predecessor pose is incompatible with Free City geometry');
  run.#budget(null,run.#state);assertFreeCity(run.#state,run.#state,run.cityContext);return run;
 }
 get hostileCatalogue(){return this.#hostileCatalogue;}
 get hostileObjectives(){return this.#state?.hostile?.mission.branch==='guild'?this.#guildObjectives:this.#hostileObjectives;}
 get generatedWorld(){return this.#generated;}
 get genesisObjectives(){return this.#objectives;}
 get edition(){return this.#edition;}
 get segment(){return Object.freeze({index:this.#segment,startTick:this.#segmentStart,ticks:this.#state.tick-this.#segmentStart,limit:MAX_TICKS});}
 get cityContext(){
  if(!cityEdition(this.#edition))throw Error('Free City required');
  return this.#context??=Object.freeze({seed:this.#seed,
   canReach:(s,id)=>{
    const site=FREE_CITY_SITES[id];if(!site||(s.genesis?.elevation??0)!==0||s.mode!==site.mode)return false;
    if(site.mode==='air')return Math.hypot(s.position[0]-site.position[0],s.position[1]-site.position[1],s.aircraft.altitude-site.altitude)<=site.radius;
    return distance(s.position,site.position)<=site.radius&&this.#space.clear(s.position,site.position,FOOT_RADIUS,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true);
   },
   canService:(s,id,assetId)=>{
    if(s.mode!=='ground'||!this.cityContext.canReach(s,id))return false;
    const car=assetId==='car',asset=car?s.vehicle:assetId==='air'?s.aircraft:null;
    return Boolean(asset&&(car?asset.driver:asset.pilot)===null&&asset.speed===0&&distance(asset.position,FREE_CITY_SITES[id].position)<=(car?6:12));
   }});
 }
 get catalogue(){return this.#catalogue??=catalogueFor(this.#seed);}
 quote(siteId,commodityId,quantity,direction){return quoteTrade(this.#state,siteId,commodityId,quantity,direction,this.cityContext);}
 cityAction(raw){try{return this.#cityAction(raw);}catch(error){if(error instanceof InvariantError)this.#fault=error;throw error;}}
 #cityAction(raw){
  if(this.#fault)throw this.#fault;
  if(!cityEdition(this.#edition))throw Error('Free City required');
  if(this.#transactions>=4096)return {ok:false,reason:'Segment transaction budget reached; save and continue.'};
  const result=reduceCityAction(this.#state,raw,this.cityContext);if(!result.ok)return result;
  const next=freeze({...result.state,encounters:reconcileEncounters(this.#state.encounters,activeMissionActors(result.state.freeCity),this.#world)});
  if(next.playability&&solidConflict(next))return {ok:false,reason:'Clear the deployment position of opponents and parked machines before accepting this encounter.'};
  try{assertFreeCity(this.#state,next,this.cityContext);assertEncounters(this.#state.encounters,next.encounters,this.#world);}catch(error){this.#fault=error;throw error;}
  this.#budget(result.record,next);this.#append(result.record);this.#transactions++;this.#state=next;
  return {ok:true,reason:result.reason??'City transaction accepted.'};
 }
 #budget(record,next){
  if(!cityEdition(this.#edition))return;
  const metadata={rules:this.#edition,engine:ENGINE,content:this.#content,math:FREE_CITY_MATH.id,seed:this.#seed,segment:this.#segment,startTick:this.#segmentStart,anchor:null,commands:[],result:next,...(this.#generated?{worldSpec:this.#generated.spec}:{})};
  const added=record===null?0:bytes(JSON.stringify(record))+(this.#commands.length?1:0),local=bytes(JSON.stringify(metadata))+this.#journalBytes+added;
  if(local+this.#anchorBytes-4>FREE_CITY_MAX_BYTES)throw new ReplayCapacityError('Replay byte budget reached for this history. Save or export the last accepted state.');
  if(local>MAX_BYTES)throw new ReplayCapacityError('Replay byte budget reached for this segment. Save or export, then continue if history capacity remains.');
 }
 #append(record){if(cityEdition(this.#edition))this.#journalBytes+=bytes(JSON.stringify(record))+(this.#commands.length?1:0);this.#commands.push(record);}

 equipment(op,raw){
  if(this.#fault)throw this.#fault;
  if(this.#edition===RULES)throw Error('Historical city rules');
  const s=this.#state,{reach}=this.#space;
  if(this.#transactions>=(cityEdition(this.#edition)?4096:1024))return {ok:false,reason:'Equipment transaction budget reached.'};
  const near=reach(s.position,GARAGE,2,s.annex.doorOpen)||reach(s.position,PAD_EXIT,2,s.annex.doorOpen)||(s.freeCity&&['garage09','east-market','vtol-market'].some(id=>this.cityContext.canReach(s,id)));
  const result=trade(s,op,raw,near);if(!result.ok)return result;
  const configured=s.hostile?reconfigureHandheld(s,result.gear):{ok:true,weapon:s.weapon};if(!configured.ok)return configured;
  const next=freeze({...s,weapon:configured.weapon,gear:result.gear,credits:s.credits-result.fee,economy:{...s.economy,spent:s.economy.spent+result.fee},notice:op==='equip'?'equipped':'purchased'});
  try{
   invariant(next.credits>=0&&next.credits===next.economy.earned-next.economy.spent&&(s.hostile?next.weapon.mag+next.weapon.reserve===s.weapon.mag+s.weapon.reserve:next.weapon.mag===s.weapon.mag&&next.weapon.reserve===s.weapon.reserve),'INV-STATE-009','Equipment conservation');
   const keys=next.gear.owned.map(identity);invariant(new Set(keys).size===keys.length&&keys.includes(identity(next.gear.equipped)),'INV-DATA-201','Equipment ownership');
  }catch(error){this.#fault=error;throw error;}
  this.#budget({op,loadout:result.loadout},next);this.#append({op,loadout:result.loadout});this.#transactions++;this.#state=next;return {ok:true,reason:op==='equip'?'Equipped.':'Purchased.'};
 }
 machineAction(raw){
  if(this.#fault)throw this.#fault;
  if(!machineEdition(this.#edition))throw Error('Machine Garage required');
  if(this.#transactions>=4096)return {ok:false,reason:'Segment transaction budget reached.'};
  try{
   const result=reduceMachineAction(this.#state,raw,this.cityContext);
   if(!result.ok)return result;
   const next=freeze(result.state);
   assertFreeCity(this.#state,next,this.cityContext);
   this.#budget(result.record,next);
   this.#append(result.record);this.#transactions++;this.#state=next;
   return {ok:true,reason:result.reason};
  }catch(error){if(error instanceof InvariantError)this.#fault=error;throw error;}
 }
 hostileAction(raw){try{return this.#hostileAction(raw);}catch(error){if(error instanceof InvariantError)this.#fault=error;throw error;}}
 #hostileAction(raw){
  if(this.#fault)throw this.#fault;if(this.#edition!==HOSTILE_RULES)throw Error('Hostile City required.');
  if(this.#transactions>=4096)return {ok:false,reason:'Segment transaction budget reached.'};
  const result=reduceHostileAction(this.#state,raw,this.#world,this.hostileObjectives,this.#segmentStart+MAX_TICKS);if(!result.ok)return result;
  const next=freeze(result.state);assertSolidActors(next);assertFreeCity(this.#state,next,this.cityContext);assertPlayability(this.#state,next);assertHostiles(this.#state,next,this.#world,this.#hostileCatalogue);assertHostileMission(this.#state,next,this.hostileObjectives);
  this.#budget(result.record,next);this.#append(result.record);this.#transactions++;this.#state=next;return {ok:true,reason:result.reason};
 }
 get state(){return this.#state;}
 get fault(){return this.#fault;}
 get world(){return this.#world;}
 step(input){try{return this.#step(input);}catch(error){if(error instanceof InvariantError)this.#fault=error;throw error;}}
 #step(input){
  const s=this.#state;if(this.#fault)throw this.#fault;if(s.phase!=='running')throw Error('Run ended');
  let genesis=s.genesis,hostile=s.hostile,hostileHit=null;
  const {clear:baseClear,reach,footMove:oldFootMove,exitPose:oldExitPose}=this.#space;
  const staticClear=(a,b,r,car=null,door=true,guard=false,craft=false)=>this.#generated?baseClear(a,b,r,car,door,guard,craft,r===.3||r===0?genesis.elevation:0):baseClear(a,b,r,car,door,guard,craft),math=s.freeCity?FREE_CITY_MATH:null,wrap=math?math.wrap:yawWrap;
  const solid=Boolean(s.playability),bodies=solid?actorBodies(s):[];
  const clear=(a,b,r,...rest)=>staticClear(a,b,r,...rest)&&(!solid||groundClear({...s,...(genesis?{genesis}:{})},a,b,r,bodies));
  const footMove=(p,d,car,door,guard)=>{if(!solid)return oldFootMove(p,d,car,door,guard);const end=math.point([p[0]+d[0],p[1]+d[1]]);return [end,[end[0],p[1]],[p[0],end[1]]].find(q=>clear(p,q,FOOT_RADIUS,car,door,guard,true))??p;};
  const exitPose=(v,door,guard)=>{if(!solid)return oldExitPose(v,door,guard);const preferred=oldExitPose(v,door,guard),candidates=[preferred,...[[2.6,0],[-2.6,0],[0,2.6],[0,-2.6]].map(([x,z])=>math.point([v.position[0]+x,v.position[1]+z]))];return candidates.find(q=>q&&staticClear(v.position,q,FOOT_RADIUS,null,door,guard,true)&&staticClear(q,q,FOOT_RADIUS,v.position,door,guard,true)&&groundClear(s,q,q,FOOT_RADIUS,bodies))??null;};
  const c=admitCityCommand(input),[side,forward,turn,look,use,brake,fire,reload,lift,action]=c;
  let {mode,position,yaw,pitch,vehicle,inventory,mission,credits,health,annex,weapon,aircraft,economy,story,finale}=s,notice='none';
  let sortieShot=null,sorties=s.sorties,playability=s.playability,liveShot=null;
  const hostileUse=hostile&&use&&!action?(hostileMissionUse(s,this.#world,this.hostileObjectives)??collectHostileDrop(s,this.#world,this.#hostileCatalogue)):null;
  const genUse=hostileUse??(this.#generated&&use&&!action?genesisUse(s,this.#world,this.#objectives,this.#space):null);
  const supply=solid&&use&&!action&&(!genesis||genesis.elevation===0)?collectSupply(s,(a,b,r)=>distance(a,b)<=r&&staticClear(a,b,0,null,s.annex.doorOpen)):null;
  let gear=s.gear,patrols=s.patrols,patrolShot=null,encounters=s.encounters,encounterHit=-1,encounterDamage=0,interactedSite=null;
  annex={...annex,guardCooldown:Math.max(0,annex.guardCooldown-1)};
  weapon={...weapon,cooldown:Math.max(0,weapon.cooldown-1)};
  // Interaction is resolved before movement and consumes the tick on a handoff.
  const terminalReach=(p,car,door,guard)=>distance(p,PAD_EXIT)<=2&&clear(p,PAD_EXIT,FOOT_RADIUS,car.position,door,guard,true);
  if(genUse){({mode,position,yaw,pitch,vehicle,inventory,credits,health,weapon,aircraft,economy,genesis,hostile,playability,notice}=genUse);}
  else if(supply&&supply.playability!==s.playability){({weapon,health,vehicle,playability,notice}=supply);}
  else if(action>=8){
   const result=storyAction(s,action,terminalReach(position,vehicle,annex.doorOpen,annex.guardHP>0));
   ({story,economy,credits,notice}=result);
  }else if(action){
   const result=s.freeCity&&action===1&&cargoUnits(s)>=machineCapacity(s)?{vehicle,aircraft,inventory,credits,health,weapon,economy,notice:'cargo-full'}:transact({...s,weapon,annex},action,(a,b,r)=>reach(a,b,r,annex.doorOpen),machineCapacity(s));
   ({vehicle,aircraft,inventory,credits,health,weapon,economy,notice}=result);
  }else if(use){
   if(mode==='air'){
    if(!canLand(aircraft,vehicle.position,this.#world)||!clear(PAD_EXIT,PAD_EXIT,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0,true)||!clear(PAD,PAD_EXIT,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0))notice='landing-rejected';
    else{aircraft=landAircraft(aircraft);mode='ground';position=PAD_EXIT;yaw=0;pitch=0;notice=aircraft.mission==='complete'?'survey-complete':'landed';}
   }else if(mode==='ground'){
    if(reach(position,HUB,1.55,annex.doorOpen)){
     if(story.ending&&annex.status==='returned'&&aircraft.mission==='complete'){finale='resolved';notice='city-complete';}
     else notice='authorization-locked';
    }else if(annex.status==='returned'&&reach(position,PAD,2.8,annex.doorOpen)){
     if(!canLaunch(aircraft,vehicle.position,this.#world)||!clear(position,PAD,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0))notice='launch-rejected';
     else{aircraft={...aircraft,pilot:s.player};mode='air';position=aircraft.position;yaw=aircraft.yaw;pitch=0;notice='launched';}
    }else if(mission.status==='available'&&reach(position,GARAGE,1.55)){
     if(s.freeCity&&cargoUnits(s)>=machineCapacity(s))notice='cargo-full';
     else{inventory=s.freeCity?[...inventory,'dispatch-token']:['dispatch-token'];mission={...mission,status:'carrying'};notice='accepted';}
    }else if(mission.status==='delivered'&&!annex.doorOpen&&reach(position,DOOR,1.55)){
     annex.doorOpen=true;annex.status='breach';notice='door-open';
    }else if(annex.status==='breach'&&annex.guardHP===0&&reach(position,GUARD,1.55,annex.doorOpen)){
     if(s.freeCity&&cargoUnits(s)>=machineCapacity(s))notice='cargo-full';
     else{inventory=[...inventory,'relay-core'];annex.status='recovered';notice='core-recovered';}
    }else if(s.freeCity&&(interactedSite=resolveCityInteraction(s,this.cityContext))){
     notice='city-interaction';
    }else if((!genesis||genesis.elevation===0)&&reach(position,vehicle.position,3.2,annex.doorOpen)){
     if(vehicle.hull===0)notice='disabled';
     else{mode='street';position=vehicle.position;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,speed:0,driver:s.player};notice='entered';if(annex.status==='recovered'){annex.status='returned';notice='annex-complete';}}
    }else notice='out-of-reach';
   }else if(vehicle.speed!==0)notice='stop-first';
   else if(mission.status==='carrying'&&reach(vehicle.position,DROP,4.5,annex.doorOpen)){
    inventory=s.freeCity?inventory.filter(id=>id!=='dispatch-token'):[];mission={...mission,status:'delivered',reward:REWARD};credits+=REWARD;notice='delivered';
   }else{
    const exit=exitPose(vehicle,annex.doorOpen,annex.guardHP>0);
    if(!exit)notice='blocked-exit';
    else{mode='ground';position=exit;yaw=vehicle.yaw;pitch=0;vehicle={...vehicle,driver:null,speed:0};notice='exited';}
   }
  }else if(mode==='air'){
   const result=flightStep(aircraft,{forward,steer:clamp(side-(solid?0:turn/8),-1,1),lift,brake},vehicle.position,this.#world,math,fittedProfile(s,'air'),this.#generated?genesisAirLayout(this.#world,s):null);
   aircraft=result.aircraft;notice=result.notice;
   if(solid&&!sweepClear([s.aircraft.position[0],s.aircraft.altitude,s.aircraft.position[1]],[aircraft.position[0],aircraft.altitude,aircraft.position[1]],[1.45,.55,1.45],bodies)){aircraft={...s.aircraft,speed:0};notice='air-impact';}
   position=aircraft.position;yaw=aircraft.yaw;pitch=clamp(pitch+look*.004,-1.35,1.35);
  }else if(mode==='ground'){
   yaw=turn?wrap(yaw+turn*.004):yaw;pitch=clamp(pitch+look*.004,-1.35,1.35);
   if(side||forward){const d=4.5/60/Math.hypot(side,forward),sn=Math.sin(yaw),cs=Math.cos(yaw);position=footMove(position,[(side*cs-forward*sn)*d,(-side*sn-forward*cs)*d],vehicle.position,annex.doorOpen,annex.guardHP>0);}
  }else{
   const result=stepRoad(vehicle,{forward,steer:clamp(side-(solid?0:turn/8),-1,1),brake},
    (from,to)=>clear(from,to,CAR_RADIUS,null,annex.doorOpen,annex.guardHP>0,true),math,fittedProfile(s,'road'));
   vehicle=result.vehicle;notice=result.notice;position=vehicle.position;yaw=vehicle.yaw;pitch=0;
  }
  if(solid&&mode!=='ground'){const kind=mode==='air'?'air':'road';if(s.mode!==mode)playability={...playability,mounted:{...playability.mounted,[kind]:{...playability.mounted[kind],yaw:mode==='air'?aircraft.yaw:vehicle.yaw,pitch:0}}};}
  if(supply&&supply.playability===s.playability&&notice==='out-of-reach')notice=supply.notice;
  if(math)pitch=math.angle(pitch);
  if(s.freeCity&&use&&['out-of-reach','landing-rejected'].includes(notice))interactedSite=resolveCityInteraction(s,this.cityContext);
  // Interaction consumes the tick before weapon actions. Mounted combat is versioned in v7.
  const mountedHull=mode==='air'?aircraft.hull:vehicle.hull;
  const mountedCombat=Boolean(sorties)&&mode!=='ground'&&(mountedHull>0||this.#content===PREVIOUS_MACHINE_CONTENT);
  if(gear){
   const enabled=!action&&!use&&(mode==='ground'||(!solid&&mountedCombat)),spec=hostile?hostileWeaponStats(gear.equipped):stats(gear.equipped);
   // Service transactions can add reserve during this tick; weaponTick owns the cooldown decrement.
   const result=(hostile?hostileWeaponTick:weaponTick)({...weapon,cooldown:s.weapon.cooldown},gear,{fire:enabled&&fire,reload:enabled&&reload},spec);
   gear=result.gear;weapon=result.weapon;
   if(result.notice!=='none'&&notice==='none')notice=result.notice;
   if(result.notice==='shot'){
    const [y,p]=aimAngles(yaw,pitch,this.#seed,weapon.shots,spec.spread);
    if(solid)liveShot={yaw:y,pitch:p,damage:spec.damage,range:spec.range??18};
    else if(mode!=='ground')sortieShot={yaw:y,pitch:p,damage:spec.damage};
    else if(patrols)patrolShot={yaw:y,pitch:p,damage:spec.damage,guardDistance:annex.guardHP>0?guardHitDistance(position,y,p,annex.doorOpen,vehicle.position,this.#world):Infinity};
    else if(annex.guardHP>0&&shotHits(position,y,p,annex.doorOpen,vehicle.position,this.#world)){annex.guardHP=Math.max(0,annex.guardHP-spec.damage);notice=annex.guardHP?'guard-hit':'guard-down';}
   }
  }else if(!action&&!use&&mode==='ground'){
   if(reload){const amount=Math.min(6-weapon.mag,weapon.reserve);weapon.mag+=amount;weapon.reserve-=amount;if(amount)notice='reloaded';}
   else if(fire&&weapon.cooldown===0){if(weapon.mag===0)notice='empty';else{weapon.mag--;weapon.shots++;weapon.cooldown=12;notice='shot';if(annex.guardHP>0&&shotHits(position,yaw,pitch,annex.doorOpen,vehicle.position,this.#world)){annex.guardHP--;notice=annex.guardHP?'guard-hit':'guard-down';}}}
  }
  if(solid&&mode!=='ground'){
   const kind=mode==='air'?'air':'road',enabled=!use&&!action&&mountedCombat;
   const result=(hostile?hostileMountedTick:mountedTick)(playability.mounted[kind],{fire:enabled&&fire,reload:enabled&&reload,turn:use?0:turn,look:use?0:look},hostile?mountedProfile(s,kind):undefined);
   playability={...playability,mounted:{...playability.mounted,[kind]:result.weapon}};yaw=result.weapon.yaw;pitch=result.weapon.pitch;
   if(result.notice!=='none')notice=result.notice;
   if(fire&&!mountedCombat)notice='weapon-unavailable';
   if(result.notice==='shot'){const spec=hostile?mountedProfile(s,kind):null;const angles=spec?aimAngles(yaw,pitch,this.#seed,result.weapon.shots,spec.spread):[yaw,pitch];liveShot={yaw:angles[0],pitch:angles[1],damage:spec?.damage??2,range:spec?.range??36};}
  }
  if(solid&&mode==='ground'&&(fire||reload)&&notice==='none'){
   notice=gear.reloadLeft?'reloading':reload?(weapon.reserve?'magazine-full':'no-reserve'):weapon.cooldown?'cooling':weapon.mag?'cooling':weapon.reserve?'empty':'no-reserve';
  }
  if(liveShot){
   const origin=[position[0],mode==='air'?aircraft.altitude:(genesis?.elevation??0)+1.59,position[1]];
   const target=selectHostile({...s,mode,position,vehicle,aircraft,patrols,encounters,annex,sorties,playability},this.#world,origin,liveShot.yaw,liveShot.pitch,liveShot.range??(mode==='ground'?18:36));
   if(target){
    const damage=liveShot.damage;notice='encounter-hit';
    if(target.group==='hostile'){hostileHit={index:target.index,damage};}
    else if(target.group==='guard'){annex.guardHP=Math.max(0,annex.guardHP-damage);notice=annex.guardHP?'guard-hit':'guard-down';}
    else if(target.group==='patrol'){patrols=patrols.map((p,i)=>i===target.index?Object.freeze({...p,hp:Math.max(0,p.hp-damage),cooldown:p.hp<=damage?0:p.cooldown}):p);notice=patrols[target.index].hp?'patrol-hit':'patrol-down';}
    else if(target.group==='encounter'){encounterHit=target.index;encounterDamage=damage;}
    else if(target.group==='sortie'){const q=sorties[target.index],hp=Math.max(0,q.hp-damage);sorties=Object.freeze({...sorties,[target.index]:Object.freeze({hp,cooldown:hp?60:0})});notice=hp?'jammer-hit':'jammer-down';}
   }
  }
  if(mountedCombat){
   const air=mode==='air',kind=air?'air':'road';
   const origin=[position[0],air?aircraft.altitude:1.59,position[1]];
   const result=advanceSortie(sorties,kind,origin,sortieShot,this.#world);
   sorties=result.sorties;
   if(result.damage){
    const hull=Math.max(0,(air?aircraft:vehicle).hull-Math.ceil(result.damage*fittedProfile(s,kind).impactScale));
    if(air)aircraft={...aircraft,hull};else vehicle={...vehicle,hull,speed:hull?vehicle.speed:0};
   }
   if(result.notice!=='none')notice=result.notice;
  }
  if(encounters&&patrolShot){
   const oldTarget=patrolTarget(patrols,s.tick+1,position,patrolShot.yaw,patrolShot.pitch,annex.doorOpen,vehicle.position,Math.min(18,patrolShot.guardDistance),this.#world);
   const target=encounterHitDistance(encounters,position,patrolShot.yaw,patrolShot.pitch,annex.doorOpen,vehicle.position,Math.min(18,patrolShot.guardDistance,oldTarget.distance),this.#world);
   if(target.index>=0){encounterHit=target.index;encounterDamage=patrolShot.damage;patrolShot=null;notice='encounter-hit';}
  }
  if(solid){playability={...playability,patrolPositions:advanceSolidPatrols({...s,tick:s.tick+1,mode,position,vehicle,aircraft,patrols,encounters,annex,sorties,playability},this.#world)};}
  if(patrols){
   const result=advancePatrols(patrols,{tick:s.tick+1,mode,position,door:annex.doorOpen,car:vehicle.position,complete:!s.freeCity&&finale==='resolved',geometry:this.#world,...(solid?{positions:playability.patrolPositions}:{}),...patrolShot});
   patrols=result.patrols;health=Math.max(0,health-result.hurt);
   if(patrolShot&&result.hit<0&&patrolShot.guardDistance!==Infinity){annex.guardHP=Math.max(0,annex.guardHP-patrolShot.damage);notice=annex.guardHP?'guard-hit':'guard-down';}
   else if(result.notice!=='none'&&(notice==='none'||notice==='shot'))notice=result.notice;
  }
  if(mode==='ground'&&annex.guardHP>0&&annex.doorOpen&&position[1]<-27.4&&annex.guardCooldown===0&&guardSees(position,vehicle.position,this.#world)){
   health=Math.max(0,health-8);annex.guardCooldown=90;if(notice==='none')notice='guard-attack';
  }
  if(encounters){
   const result=stepEncounters(encounters,{tick:s.tick+1,mode,position,door:annex.doorOpen,car:vehicle.position,activeActors:activeMissionActors(s.freeCity),hit:encounterHit,damage:encounterDamage,world:this.#world,...(solid?{dynamicClear:solidEncounterClear({...s,mode,position,vehicle,aircraft,patrols,encounters,annex,sorties,playability},this.#world),navigate:encounterNavigation({...s,vehicle,annex},this.#world,staticClear)}:{})});
   encounters=result.encounters;health=Math.max(0,health-result.hurt);
   if(result.notice!=='none'&&['none','shot','encounter-hit'].includes(notice))notice=result.notice;
  }
  economy=advanceProgress(s,{mission,annex,aircraft,economy});
  story=discover(story,{mission,annex,aircraft});
  if(mode!=='ground'||!terminalReach(position,vehicle,annex.doorOpen,annex.guardHP>0))story=leaveTerminal(story);

  const tick=s.tick+1,phase=health===0?'dead':aircraft.hull===0?'crashed':!s.freeCity&&finale==='resolved'?'complete':tick===this.#segmentStart+MAX_TICKS?(s.freeCity?'checkpoint':'timeout'):'running';
  let candidate={...s,...(hostile?{hostile}:{}),...(genesis?{genesis}:{}),...(solid?{playability:Object.freeze({...playability,mounted:Object.freeze(playability.mounted),patrolPositions:Object.freeze(playability.patrolPositions)})}:{}),...(sorties?{sorties}:{}),tick,mode,district:districtAt(position),position,yaw,pitch,vehicle,inventory,mission,credits,health,annex,weapon,aircraft,economy,story,finale,notice,phase,...(gear?{gear}:{}),...(patrols?{patrols}:{}),...(encounters?{encounters}:{})};
  if(s.freeCity){
   const beforeInteraction=candidate;candidate=advanceCity(s,candidate,{interactedSite},this.cityContext);candidate.encounters=reconcileEncounters(candidate.encounters,activeMissionActors(candidate.freeCity),this.#world);
   if(solid&&candidate.encounters.some((a,i)=>a.status==='active'&&encounters[i].status!=='active')&&solidConflict(candidate)){
    // Retry the tick's passive progress without committing the obstructed dispatch.
    candidate=advanceCity(s,beforeInteraction,{interactedSite:null},this.cityContext);candidate.encounters=reconcileEncounters(candidate.encounters,activeMissionActors(candidate.freeCity),this.#world);candidate.notice='deployment-obstructed';
   }
  }
  if(genesis)candidate=advanceGenesis(s,candidate,this.#world,this.#objectives);
  if(hostile){candidate=stepHostiles(candidate,this.#world,this.#hostileCatalogue,hostileHit);candidate=advanceHostileMission(s,candidate,this.#world,this.hostileObjectives);candidate.phase=candidate.health===0?'dead':candidate.aircraft.hull===0?'crashed':candidate.phase;}
  const next=freeze(candidate);
  try{
   if(solid){assertPlayability(s,next);assertSolidActors(next);}
   if(genesis)assertGenesis(s,next,this.#world,this.#objectives);
   if(hostile){assertHostiles(s,next,this.#world,this.#hostileCatalogue);assertHostileMission(s,next,this.hostileObjectives);}
   assertState(s,next,{maxTick:this.#segmentStart+MAX_TICKS,continued:Boolean(s.freeCity),inventoryCapacity:machineCapacity(next),magazineCapacity:hostile?hostileWeaponStats(gear.equipped).capacity:6});if(s.machines)assertMachines(next);if(s.freeCity){assertFreeCity(s,next,this.cityContext);assertEncounters(s.encounters,next.encounters,this.#world);}if(patrols)assertPatrols(s.patrols,patrols);
   if(gear)invariant(Number.isInteger(gear.heat)&&gear.heat>=0&&gear.heat<=100&&Number.isInteger(gear.reloadLeft)&&gear.reloadLeft>=0&&gear.reloadLeft<=(hostile?72:32),'INV-TIME-204','Equipment timer');
   invariant(clear(vehicle.position,vehicle.position,CAR_RADIUS,null,annex.doorOpen,annex.guardHP>0,true),'INV-SPACE-001','Car pose');
   if(mode==='ground')invariant(clear(position,position,FOOT_RADIUS,vehicle.position,annex.doorOpen,annex.guardHP>0,true),'INV-SPACE-002','Courier pose');
   if(mode==='air')invariant(this.#generated?genesisAirLayout(this.#world,next).clearAir([position[0],aircraft.altitude,position[1]],[position[0],aircraft.altitude,position[1]],vehicle.position):airClear([position[0],aircraft.altitude,position[1]],[position[0],aircraft.altitude,position[1]],vehicle.position,this.#world),'INV-SPACE-003','Aircraft pose');
  }catch(error){this.#fault=error;throw error;}
  this.#budget(c,next);this.#append(c);this.#state=next;return next;
 }
 exportRun(){if(cityEdition(this.#edition))return JSON.stringify({rules:this.#edition,engine:ENGINE,content:this.#content,math:FREE_CITY_MATH.id,seed:this.#seed,segment:this.#segment,startTick:this.#segmentStart,anchor:this.#anchor?JSON.parse(this.#anchor):null,commands:this.#commands,result:this.#state,...(this.#generated?{worldSpec:this.#generated.spec}:{})});if(this.#edition!==RULES)return JSON.stringify({rules:this.#edition,engine:ENGINE,content:CONTENT,seed:this.#seed,anchor:this.#anchor?JSON.parse(this.#anchor):null,commands:this.#commands,result:this.#state});return JSON.stringify({rules:RULES,engine:ENGINE,content:CONTENT,seed:this.#seed,commands:this.#commands,result:this.#state});}
}
export function restoreRun(text){
 if(typeof text!=='string'||text.length>FREE_CITY_MAX_BYTES||new TextEncoder().encode(text).length>FREE_CITY_MAX_BYTES)throw RangeError('Replay byte limit');
 const r=JSON.parse(text);
 if(cityEdition(r?.rules)){
  if(!fields(r,['rules','engine','content','math','seed','segment','startTick','anchor','commands','result',...(generatedEdition(r.rules)?['worldSpec']:[])])||r.engine!==ENGINE||!compatibleContent(r.rules,r.content)||r.math!==FREE_CITY_MATH.id||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||!Number.isInteger(r.segment)||r.segment<0||r.segment>=FREE_CITY_SEGMENTS||!Number.isInteger(r.startTick)||r.startTick<0||r.startTick>MAX_TICKS*FREE_CITY_SEGMENTS||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS+4096)throw Error('Invalid Free City replay');
  // Bound ancestry before recursive verification; no trusted checkpoint snapshots.
  let depth=0,parent=r;while(cityEdition(parent?.rules)){if(++depth>FREE_CITY_SEGMENTS)throw Error('Free City ancestry limit');parent=parent.anchor;}
  if(r.anchor!==null&&(![RULES,ARMOURY_RULES,PATROL_RULES,FREE_CITY_RULES,...(r.rules===HOSTILE_RULES?[MACHINE_RULES,PLAYABILITY_RULES,GENESIS_RULES]:r.rules===GENESIS_RULES?[MACHINE_RULES,PLAYABILITY_RULES]:r.rules===PLAYABILITY_RULES?[MACHINE_RULES]:[]),r.rules].includes(r.anchor?.rules)||r.anchor.seed!==r.seed))throw Error('Invalid Free City predecessor');
  const resume=r.rules===HOSTILE_RULES?Seclusion.continueHostile:r.rules===GENESIS_RULES?Seclusion.continueGenesis:r.rules===PLAYABILITY_RULES?Seclusion.continuePlayability:r.rules===MACHINE_RULES?Seclusion.continueMachines:Seclusion.continueFreeCity;
  const run=r.anchor?resume(restoreRun(JSON.stringify(r.anchor)),generatedEdition(r.rules)?r.worldSpec:r.content):new Seclusion(r.seed,r.rules,r.content,r.worldSpec??null);
  if(run.segment.index!==r.segment||run.segment.startTick!==r.startTick)throw Error('Missing or mismatched Free City predecessor');
  for(const c of r.commands){if(Array.isArray(c))run.step(c);else if(r.rules===HOSTILE_RULES&&c?.format===HOSTILE_ACTION_FORMAT){if(!run.hostileAction(c).ok)throw Error('Rejected hostile history');}else if(machineEdition(r.rules)&&c?.format===MACHINE_ACTION_FORMAT){if(!run.machineAction(c).ok)throw Error('Rejected machine history');}else if(c?.format==='seclusion.city-action.v1'){if(!run.cityAction(c).ok)throw Error('Rejected city history');}else if(!fields(c,['op','loadout'])||!run.equipment(c.op,c.loadout).ok)throw Error('Rejected equipment history');}
  if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Free City replay state mismatch');return run;
 }
 if(bytes(text)>MAX_BYTES)throw RangeError('Historical replay byte limit');
 if([ARMOURY_RULES,PATROL_RULES].includes(r?.rules)){
  if(!fields(r,['rules','engine','content','seed','anchor','commands','result',...(generatedEdition(r.rules)?['worldSpec']:[])])||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS+1024||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff)throw Error('Invalid armoury replay');
  const prior=r.rules===PATROL_RULES?ARMOURY_RULES:RULES;
  if(r.anchor!==null&&(r.anchor?.rules!==prior||r.anchor.seed!==r.seed))throw Error('Invalid historical anchor');
  const run=r.anchor?(r.rules===PATROL_RULES?Seclusion.continuePatrol(restoreRun(JSON.stringify(r.anchor))):Seclusion.continueLegacy(restoreRun(JSON.stringify(r.anchor)))):new Seclusion(r.seed,r.rules);
  for(const c of r.commands){if(Array.isArray(c))run.step(c);else if(!fields(c,['op','loadout'])||!run.equipment(c.op,c.loadout).ok)throw Error('Rejected equipment history');}
  if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Armoury replay state mismatch');return run;
 }
 const keys=['rules','engine','content','seed','commands','result'];
 if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||r.rules!==RULES||r.engine!==ENGINE||r.content!==CONTENT||!Array.isArray(r.commands)||r.commands.length>MAX_TICKS)throw TypeError('Unsupported city replay');
 const run=new Seclusion(r.seed);for(const c of r.commands)run.step(c);
 if(JSON.stringify(run.state)!==JSON.stringify(r.result))throw Error('Replay state mismatch');return run;
}
export function verifyCity(text){return restoreRun(text).state;}
