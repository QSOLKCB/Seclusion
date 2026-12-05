// SPDX-License-Identifier: Apache-2.0
import {fields} from '../armoury/equipment.js';
import {MOUNTED_PROFILES} from './equipment.js';
import {freeze} from './catalogue.js';
import {chooseHostileBranch} from './missions.js';
import {PARK,PAD,DOOR_BOX} from '../city/scene.js';
import {actorBodies,sweepClear} from '../playability/actors.js';
export const HOSTILE_ACTION_FORMAT='seclusion.hostile-action.v1';
const reject=reason=>({ok:false,reason});
export function hostileQuote(s,op,kind,item){
 const p=MOUNTED_PROFILES.find(p=>p.id===item&&p.kind===kind);if(!p||!['buy','equip'].includes(op))return reject('Unknown compatible mounted equipment.');
 if(op==='buy'&&s.hostile.ownedRigs.includes(item))return reject('Mounted equipment is already owned.');
 if(op==='equip'&&(!s.hostile.ownedRigs.includes(item)||s.hostile.rigs[kind]===item))return reject('Own an unequipped compatible instrument first.');
 return {ok:true,total:op==='buy'?p.cost:0};
}
export function reduceHostileAction(s,raw,world,objectives,segmentEnd=Infinity){
 if(!fields(raw,['format','seq','op','kind','item','expectedTotal'])||raw.format!==HOSTILE_ACTION_FORMAT||!Number.isSafeInteger(raw.seq)||raw.seq<0||raw.seq>32768||!['buy','equip','choose','recover'].includes(raw.op)||!['road','air','faction','checkpoint'].includes(raw.kind)||typeof raw.item!=='string'||raw.item.length>48||!Number.isSafeInteger(raw.expectedTotal)||raw.expectedTotal<0||raw.expectedTotal>1000)throw TypeError('Invalid Hostile City action');
 if(raw.seq!==s.hostile.nextSequence)return reject('Stale operation or workshop request.');
 let next=s,reason='';
 if(raw.op==='choose'){
  if(raw.kind!=='faction'||raw.expectedTotal!==0)return reject('Invalid faction action.');
  const result=chooseHostileBranch(s,raw.item,world,objectives);if(!result.ok)return result;next=result.state;reason=result.reason;
 }else if(raw.op==='recover'){
  if(raw.kind!=='checkpoint'||raw.item!=='garage09'||raw.expectedTotal!==0||!(['dead','crashed'].includes(s.phase)||s.phase==='running'&&s.vehicle.hull===0))return reject('Checkpoint recovery is available after defeat, a crash or a disabled road machine.');
  const actors=actorBodies(s),door=s.annex.doorOpen?[]:[{id:'door',min:[DOOR_BOX[0],0,DOOR_BOX[1]],max:[DOOR_BOX[2],2.5,DOOR_BOX[3]]}];
  const obstacle=(id,p,half)=>({id,min:p.map((n,i)=>n-half[i]),max:p.map((n,i)=>n+half[i])});
  const open=(p,half,extra=[])=>world.queries.clear(p,p,half)&&sweepClear(p,p,half,[...actors,...door,...extra]);
  // Finite deterministic recovery search: relocate owned machines, never foes,
  // loot or history. Core static geometry and all current living bodies qualify
  // every candidate. Alternatives avoid a frozen actor trapping a dead campaign.
  const offsets=[[0,0],...[4,8,12,16,20].flatMap(r=>[[r,0],[-r,0],[0,r],[0,-r],[r,r],[-r,r],[r,-r],[-r,-r]])];
  let placement=null;
  for(const [cx,cz] of offsets){
   const car=[PARK[0]+cx,.735,PARK[1]+cz];if(!open(car,[2,.735,2]))continue;
   const carBody=obstacle('recovered-road',car,[2,.735,2]);
   for(const [ax,az] of offsets){
    const air=[PAD[0]+ax,1.2,PAD[1]+az];if(!open(air,[1.45,.55,1.45],[carBody]))continue;
    const airBody=obstacle('recovered-air',air,[1.45,.55,1.45]);
    for(const [x,z] of [[0,23],...offsets.map(([x,z])=>[x,23+z])]){
     const foot=[x,.9,z];if(open(foot,[.3,.9,.3],[carBody,airBody])){placement={car:[car[0],car[2]],air:[air[0],air[2]],foot:[x,z]};break;}
    }if(placement)break;
   }if(placement)break;
  }
  if(!placement)return reject('No admitted recovery placement is available; the unchanged history has been preserved.');
  const p=placement.foot;
  const ammo=s.weapon.mag+s.weapon.reserve===0?12:0,health=Math.max(75,s.health),road=Math.max(50,s.vehicle.hull),air=Math.max(50,s.aircraft.hull),mounted={...s.playability.mounted};
  for(const kind of ['road','air']){const w=mounted[kind];if(!w.mag&&!w.reserve)mounted[kind]={...w,reserve:12,granted:w.granted+12};}
  next={...s,phase:'running',mode:'ground',position:p,yaw:0,pitch:0,health,weapon:{...s.weapon,reserve:s.weapon.reserve+ammo,cooldown:0},gear:{...s.gear,reloadLeft:0,reloadDuration:0,heat:0},
   vehicle:{...s.vehicle,position:placement.car,hull:road,speed:0,driver:null},aircraft:{...s.aircraft,position:placement.air,altitude:1.2,hull:air,speed:0,pilot:null},genesis:freeze({...s.genesis,elevation:0,layer:'surface'}),
   playability:freeze({...s.playability,ammoGranted:s.playability.ammoGranted+ammo,medicalGranted:s.playability.medicalGranted+health-s.health,repairGranted:s.playability.repairGranted+road-s.vehicle.hull+air-s.aircraft.hull,mounted}),
   hostile:freeze({...s.hostile,recoveries:s.hostile.recoveries+1}),notice:'Recovered at Garage 09. Cargo, defeated opponents and collected supplies remain recorded.'};reason=next.notice;
 }else{
  if(s.phase!=='running'||s.mode!=='ground'||s.genesis.elevation!==0)return reject('Fit mounted equipment on foot at a surface workshop.');
  const asset=raw.kind==='road'?s.vehicle:s.aircraft;
  const core=raw.kind==='road'?[3.2,24]:[2.6,-23.4];
  const sites=[core,...world.generated.sites.filter(p=>['garage','trading'].includes(p.kind)).map(p=>p.position)];
  if(!sites.some(p=>Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<=2&&world.queries.clearGround(s.position,p,0))||asset.speed||Math.hypot(s.position[0]-asset.position[0],s.position[1]-asset.position[1])>8||raw.kind==='air'&&asset.altitude>1.6)return reject('Park the owned machine beside a workshop and approach it on foot.');
  const quote=hostileQuote(s,raw.op,raw.kind,raw.item);if(!quote.ok)return quote;if(quote.total!==raw.expectedTotal)return reject('Mounted equipment quote changed.');if(s.credits<quote.total)return reject('Insufficient credits.');
  const h=s.hostile,w=s.playability.mounted[raw.kind],p=MOUNTED_PROFILES.find(p=>p.id===raw.item);if(w.reloadLeft)return reject('Finish the mounted reload first.');
  const overflow=raw.op==='equip'?Math.max(0,w.mag-p.capacity):0;if(w.reserve+overflow>96)return reject('Use mounted cells before fitting the smaller magazine.');
  next={...s,credits:s.credits-quote.total,economy:{...s.economy,spent:s.economy.spent+quote.total},
   hostile:freeze({...h,rigs:raw.op==='equip'?{...h.rigs,[raw.kind]:raw.item}:h.rigs,ownedRigs:raw.op==='buy'?[...h.ownedRigs,raw.item]:h.ownedRigs}),
   playability:raw.op==='equip'?freeze({...s.playability,mounted:{...s.playability.mounted,[raw.kind]:{...w,mag:w.mag-overflow,reserve:w.reserve+overflow}}}):s.playability,notice:raw.op==='buy'?'Mounted equipment purchased.':'Mounted equipment fitted.'};reason=next.notice;
 }
 next={...next,...(raw.op==='recover'&&next.tick>=segmentEnd?{phase:'checkpoint'}:{}),hostile:freeze({...next.hostile,nextSequence:s.hostile.nextSequence+1})};return {ok:true,state:next,record:Object.freeze({...raw}),reason};
}
