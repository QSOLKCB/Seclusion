// SPDX-License-Identifier: Apache-2.0
import {invariant} from '../city/invariants.js';
import {canLaunch,canLand,landAircraft} from '../city/flight.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';
import {genesisPads,genesisAirLayout,genesisDistrict} from './integration.js';
import {sweepClear,actorBodies} from '../playability/actors.js';
import {cargoUnits} from '../free-city/domain.js';
import {machineCapacity} from '../machines/domain.js';
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const core={id:'garage09',name:'Garage 09',position:[3.2,24],elevation:0,layer:'surface'};
export function genesisObjectives(world){
 const g=world.generated,order=[...g.districts].sort((a,b)=>distance(a.center,[0,80])-distance(b.center,[0,80])||a.id.localeCompare(b.id));
 const nearest=order.find(d=>d.center[1]>0&&d.center[0]>0)??order[0],remote=order.at(-1);
 const site=(district,kind)=>g.sites.find(s=>s.district===district.id&&s.kind===kind);
 const stage=(id,label,s,mode='ground',interaction='use',extra={})=>({id,label,siteId:s.id,position:s.position,elevation:s.elevation,layer:s.layer,mode,interaction,radius:mode==='air'?6:mode==='street'?5:1.6,...extra});
 const road=site(nearest,'garage'),supply=site(nearest,'interior-objective'),maintenance=site(nearest,'maintenance-objective');
 const survey=g.sites.filter(s=>s.kind==='air-waypoint'),remotePad=site(remote,'landing-pad');
 const remoteRoom=g.sites.filter(s=>s.district===remote.id&&s.kind==='interior-objective').sort((a,b)=>distance(a.position,remotePad.position)-distance(b.position,remotePad.position))[0];
 return freeze([
  {id:'genesis-supply-route',label:'Open the supply route',reward:225,stages:[
   stage('drive','Drive through the northern gate to '+road.name,road,'street','reach'),
   stage('recover','Recover the district supply case inside the marked room',supply,'ground','use',{take:'genesis-supply-case'}),
   stage('return','Return the supply case to Garage 09',core,'ground','use',{deliver:'genesis-supply-case'})]},
  {id:'genesis-carrier-route',label:'Reconnect the district carriers',reward:300,stages:[
   ...survey.map((s,i)=>stage('survey-'+i,'Survey '+s.name,s,'air','reach')),
   stage('land','Land at '+remotePad.name,remotePad,'ground','reach',{elevation:0,radius:5}),
   stage('recover','Recover the remote carrier record from the marked interior',remoteRoom,'ground','use',{take:'genesis-carrier-record'}),
   stage('return','Return the carrier record to Garage 09',core,'ground','use',{deliver:'genesis-carrier-record'})]},
  {id:'genesis-maintenance',label:'Restore the underground relay',reward:250,stages:[
   stage('lift','Use the maintenance lift inside the marked building',site(nearest,'underground-access'),'ground','reach'),
   stage('regulator','Recover the regulator in the underground maintenance room',maintenance,'ground','use',{take:'genesis-regulator'}),
   stage('return','Return the regulator to Garage 09',core,'ground','use',{deliver:'genesis-regulator'})]},
  {id:'genesis-depot-circuit',label:'Connect the district motor depots',reward:350,stages:[
   ...order.map((d,i)=>stage('depot-'+i,'Deliver the route signal to '+site(d,'garage').name,site(d,'garage'),'street','reach')),
   stage('return','Report the completed road circuit at Garage 09',core)]}
 ]);
}
export const initialGenesis=world=>freeze({spec:world.generated.spec,contentId:world.generated.contentId,layer:'surface',elevation:0,operation:0,stage:0,completed:[],collected:[],rewardEarned:0,salvageEarned:0,repairKits:0,repairUsed:0,emergencyClaims:0,visited:['district-09']});
export function objectiveFor(s,objectives){return objectives[s.genesis.operation]?.stages[s.genesis.stage]??null;}
function at(s,t,world){
 if(s.mode!==t.mode||(t.mode!=='air'&&s.genesis.layer!==t.layer)||distance(s.position,t.position)>t.radius)return false;
 if(t.mode==='air')return Math.abs(s.aircraft.altitude-t.elevation)<=t.radius;
 return s.genesis.elevation===t.elevation&&world.queries.clearGround(s.position,t.position,0,t.elevation);
}
function completeStage(s,objectives){
 const g=s.genesis,op=objectives[g.operation],target=op.stages[g.stage];let inventory=s.inventory;
 if(target.take){if(cargoUnits(s)>=machineCapacity(s))return {...s,notice:'cargo-full'};inventory=[...inventory,target.take];}
 if(target.deliver){if(!inventory.includes(target.deliver))return {...s,notice:'Required operation cargo is missing.'};inventory=inventory.filter(id=>id!==target.deliver);}
 const done=g.stage+1===op.stages.length,reward=done?op.reward:0;
 return {...s,inventory,credits:s.credits+reward,economy:{...s.economy,earned:s.economy.earned+reward,xp:s.economy.xp+(done?30:0)},
  genesis:freeze({...g,operation:g.operation+(done?1:0),stage:done?0:g.stage+1,completed:done?[...g.completed,op.id]:g.completed,rewardEarned:g.rewardEarned+reward}),
  notice:done?op.label+' complete · '+reward+' credits.':'Objective complete. Follow the next district marker.'};
}
const indexCache=new WeakMap();
const catalogueCache=new WeakMap();
function sitesById(world){
 if(!catalogueCache.has(world))catalogueCache.set(world,new Map(world.generated.sites.map(site=>[site.id,site])));
 return catalogueCache.get(world);
}
function nearby(world,p){
 let buckets=indexCache.get(world);
 if(!buckets){buckets=new Map();for(const s of world.generated.sites){const key=Math.floor(s.position[0]/64)+','+Math.floor(s.position[1]/64);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(s);}indexCache.set(world,buckets);}
 const x=Math.floor(p[0]/64),z=Math.floor(p[1]/64),result=[];
 for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)result.push(...buckets.get((x+dx)+','+(z+dz))??[]);
 return result.sort((a,b)=>distance(a.position,p)-distance(b.position,p)||(a.id<b.id?-1:a.id>b.id?1:0));
}
function supplies(s,world){
 if(s.mode!=='ground')return null;
 for(const p of nearby(world,s.position)){
  if(!['ammo','medical','repair','salvage'].includes(p.kind)||s.genesis.collected.includes(p.id)||p.layer!==s.genesis.layer||p.elevation!==s.genesis.elevation||distance(s.position,p.position)>1.6||!world.queries.clearGround(s.position,p.position,0,p.elevation))continue;
  let patch={},ledger={},progress={};
  if(p.kind==='ammo'){
   if(s.weapon.reserve>78)continue;patch.weapon={...s.weapon,reserve:s.weapon.reserve+18};ledger.ammoGranted=s.playability.ammoGranted+18;
  }else if(p.kind==='medical'){
   if(s.health===100)continue;const amount=Math.min(35,100-s.health);patch.health=s.health+amount;ledger.medicalGranted=s.playability.medicalGranted+amount;
  }else if(p.kind==='repair')progress.repairKits=s.genesis.repairKits+1;
  else{patch.credits=s.credits+15;patch.economy={...s.economy,earned:s.economy.earned+15};progress.salvageEarned=s.genesis.salvageEarned+15;}
  return {position:p.position,state:{...s,...patch,playability:freeze({...s.playability,...ledger}),genesis:freeze({...s.genesis,...progress,collected:[...s.genesis.collected,p.id]}),notice:p.kind==='repair'?'Repair kit collected. Press E beside a damaged machine to apply it.':p.kind==='salvage'?'Salvage recovered · 15 credits.':'pickup-'+p.kind}};
 }return null;
}
function depot(s,world){
 const site=nearby(world,s.position).find(p=>p.kind==='trading'&&p.layer===s.genesis.layer&&distance(s.position,p.position)<=1.6&&world.queries.clearGround(s.position,p.position,0,0));
 if(!site)return null;
 const empty=s.weapon.mag+s.weapon.reserve===0,health=Math.max(s.health,35),medical=health-s.health;
 let mounted={...s.playability.mounted},vehicle=s.vehicle,aircraft=s.aircraft,repair=0,issued=empty||medical>0;
 for(const [kind,key] of [['road','vehicle'],['air','aircraft']]){
  const asset=s[key],w=mounted[kind];
  if(asset.speed||distance(s.position,asset.position)>8||(kind==='air'&&asset.altitude>1.6)||!world.queries.clearGround(s.position,asset.position,0,0))continue;
  if(!w.mag&&!w.reserve){mounted[kind]={...w,reserve:12,granted:w.granted+12};issued=true;}
  if(asset.hull<25){repair+=25-asset.hull;if(kind==='road')vehicle={...asset,hull:25};else aircraft={...asset,hull:25};issued=true;}
 }
 if(!issued)return {...s,notice:'Cooperative emergency supplies are available when ammunition, health or nearby machine hull are depleted.'};
 return {...s,health,vehicle,aircraft,weapon:empty?{...s.weapon,reserve:6}:s.weapon,
  playability:freeze({...s.playability,ammoGranted:s.playability.ammoGranted+(empty?6:0),medicalGranted:s.playability.medicalGranted+medical,repairGranted:s.playability.repairGranted+repair,mounted}),
  genesis:freeze({...s.genesis,emergencyClaims:s.genesis.emergencyClaims+1}),notice:'Cooperative emergency supplies issued. Press R to reload.'};
}
export function genesisUse(s,world,objectives,space){
 const t=objectiveFor(s,objectives);
 if(t?.interaction==='use'&&at(s,t,world))return completeStage(s,objectives);
 if(s.mode==='ground'){
  const supplied=supplies(s,world),supplyDistance=supplied?distance(s.position,supplied.position):Infinity;
  for(const lift of world.generated.lifts){
   const source=s.genesis.layer==='surface'?lift.upper:lift.lower,dest=s.genesis.layer==='surface'?lift.lower:lift.upper;
   if(source.layer!==s.genesis.layer||distance(s.position,[source.position[0],source.position[2]])>supplyDistance||distance(s.position,[source.position[0],source.position[2]])>1.6||!world.queries.clearGround(s.position,[source.position[0],source.position[2]],.3,source.elevation))continue;
   const p=[dest.position[0],dest.position[2]];
   if(!space.clear(p,p,.3,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true,dest.elevation)||!sweepClear([p[0],dest.elevation+.9,p[1]],[p[0],dest.elevation+.9,p[1]],[.3,.9,.3],actorBodies(s)))return {...s,notice:'Lift destination obstructed.'};
   return {...s,position:p,genesis:freeze({...s.genesis,layer:dest.layer,elevation:dest.elevation}),notice:dest.elevation?'Maintenance level · E at the lift to return.':'Street level.'};
  }
  if(supplied)return supplied.state;
  const assistance=depot(s,world);if(assistance)return assistance;
  if(s.genesis.elevation===0&&s.genesis.repairKits)for(const key of ['vehicle','aircraft']){
   const asset=s[key];if(asset.hull===100||asset.speed||distance(s.position,asset.position)>3.2||(key==='aircraft'&&asset.altitude>1.6)||!world.queries.clearGround(s.position,asset.position,0,0))continue;
   const amount=Math.min(35,100-asset.hull);
   return {...s,[key]:{...asset,hull:asset.hull+amount},playability:freeze({...s.playability,repairGranted:s.playability.repairGranted+amount}),
    genesis:freeze({...s.genesis,repairKits:s.genesis.repairKits-1,repairUsed:s.genesis.repairUsed+1}),notice:'Repair kit applied · '+amount+' hull restored.'};
  }
  if(s.genesis.elevation===0&&distance(s.position,s.aircraft.position)<=2.8){
   const layout=genesisAirLayout(world,s);
   if(canLaunch(s.aircraft,s.vehicle.position,world,layout)&&space.clear(s.position,s.aircraft.position,.3,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,false,0))
    return {...s,mode:'air',position:s.aircraft.position,yaw:s.aircraft.yaw,pitch:0,aircraft:{...s.aircraft,pilot:s.player},notice:'launched'};
  }
 }else if(s.mode==='air'){
  const pad=genesisPads(world).find(p=>distance(s.position,p.position)<=1),layout=pad&&genesisAirLayout(world,s,pad);
  if(!pad||!canLand(s.aircraft,s.vehicle.position,world,layout))return {...s,notice:'Land over a marked apron, descend and stop before pressing E.'};
  for(const [x,z] of [[2.6,0],[-2.6,0],[0,2.6],[0,-2.6]]){
   const p=math.point([pad.position[0]+x,pad.position[1]+z]);
   if(!space.clear(pad.position,p,.3,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,false,0)||!sweepClear([p[0],.9,p[1]],[p[0],.9,p[1]],[.3,.9,.3],actorBodies(s)))continue;
   return {...s,mode:'ground',position:p,yaw:0,pitch:0,aircraft:landAircraft(s.aircraft,layout),genesis:freeze({...s.genesis,layer:'surface',elevation:0}),notice:'landed'};
  }return {...s,notice:'Landing exit obstructed.'};
 }
 return null;
}
export function advanceGenesis(before,s,world,objectives){
 const t=objectiveFor(s,objectives);
 if(before.genesis.operation===s.genesis.operation&&before.genesis.stage===s.genesis.stage&&t?.interaction==='reach'&&at(s,t,world))s=completeStage(s,objectives);
 const district=genesisDistrict(world,s.position),g=s.genesis;
 return {...s,district,genesis:freeze({...g,visited:g.visited.includes(district)?g.visited:[...g.visited,district]})};
}
export function assertGenesis(before,s,world,objectives){
 const g=s.genesis,b=before.genesis;
 invariant(g.contentId===world.generated.contentId&&JSON.stringify(g.spec)===JSON.stringify(world.generated.spec),'INV-GEN-DATA-001','Admitted generator identity');
 invariant(g.layer==='surface'?g.elevation===0:g.elevation===-4.8&&world.generated.lifts.some(l=>l.lower.layer===g.layer),'INV-GEN-SPACE-001','Known gameplay layer');
 invariant(s.mode==='ground'||g.elevation===0,'INV-GEN-SPACE-002','Machines remain on the surface');
 invariant(Number.isInteger(g.operation)&&g.operation>=b.operation&&g.operation<=objectives.length&&g.operation<=b.operation+1&&Number.isInteger(g.stage)&&g.stage>=0&&g.stage<(objectives[g.operation]?.stages.length??1),'INV-GEN-PROGRESS-001','Bounded operation progression');
 invariant(g.completed.length===g.operation&&g.completed.every((id,i)=>id===objectives[i].id)&&g.rewardEarned===objectives.slice(0,g.operation).reduce((n,o)=>n+o.reward,0),'INV-GEN-REWARD-001','Each operation rewards once');
 const sites=sitesById(world);
 invariant(new Set(g.collected).size===g.collected.length&&b.collected.every(id=>g.collected.includes(id))&&g.collected.every(id=>['ammo','medical','repair','salvage'].includes(sites.get(id)?.kind)),'INV-GEN-SUPPLY-001','Finite generated supply custody');
 const count=kind=>g.collected.filter(id=>sites.get(id)?.kind===kind).length;
 invariant(Number.isSafeInteger(g.repairKits)&&g.repairKits>=0&&Number.isSafeInteger(g.repairUsed)&&g.repairUsed>=b.repairUsed&&g.repairKits+g.repairUsed===count('repair')&&g.salvageEarned===count('salvage')*15&&Number.isSafeInteger(g.emergencyClaims)&&g.emergencyClaims>=b.emergencyClaims,'INV-GEN-SUPPLY-002','Repair custody and bounded salvage rewards');
}
