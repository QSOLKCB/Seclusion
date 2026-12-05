// SPDX-License-Identifier: Apache-2.0
// Original bounded Free City contracts and trades. The Seclusion owner alone
// publishes these pure candidates and journals the admitted commands.
import {fields} from '../armoury/equipment.js';
import {machineCapacity} from '../machines/domain.js';
import {repairPrice} from '../underworld/economy.js';
import {hostileWeaponStats} from '../hostile/equipment.js';
import {invariant} from '../city/invariants.js';

export const CITY_ACTION_FORMAT='seclusion.city-action.v1';
export const CATALOGUE='free-city.jobs.v1';
export const CITY_ACTION_LIMIT=32768,ACTIVE_CONTRACT_LIMIT=3,STOCK_LIMIT=64,QUANTITY_LIMIT=8;
const own=value=>{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const item of Object.values(value))own(item);
  Object.freeze(value);
 }
 return value;
};
export const COMMODITIES=own([
 {id:'alloy',title:'Salvaged alloy',base:12,spread:4},
 {id:'cells',title:'Power cells',base:18,spread:5},
 {id:'wire',title:'Signal wire',base:9,spread:3},
 {id:'medical',title:'Medical supplies',base:16,spread:4}
]);
export const MARKETS=own([
 {id:'garage09',title:'Garage 09 stores',faction:'guild'},
 {id:'east-market',title:'East Works exchange',faction:'guild'},
 {id:'vtol-market',title:'VTOL maintenance market',faction:'guild'},
 {id:'circuit-contact',title:'Black Circuit counter',faction:'syndicate'}
]);
const objective=(kind,site,extra={})=>({kind,...(site?{site}:{}),...extra});
export const CONTRACTS=own([
 {template:'courier',title:'Exchange Pouch',type:'Courier delivery',issuer:'garage09',faction:'guild',minimumReputation:-10,
  reward:45,xp:10,reputation:1,prerequisite:null,payload:'exchange-pouch',deadline:null,actors:[],
  description:'Carry the garage dispatch pouch to the Exchange counter, then return for payment.',
  objectives:[objective('deliver','exchange-contact',{cargo:'exchange-pouch'}),objective('return','garage09')]},
 {template:'salvage',title:'West Verge Recovery',type:'Salvage recovery',issuer:'east-market',faction:'guild',minimumReputation:-10,
  reward:55,xp:10,reputation:1,prerequisite:null,payload:null,deadline:null,actors:[],
  description:'Recover the marked salvage case at the west verge. The West Works patrol guards the road to the yard. Find a way around it or clear the lane.',
  objectives:[objective('collect','salvage-yard',{cargo:'salvage-case'}),objective('return','east-market')]},
 {template:'recon',title:'High Signal',type:'Reconnaissance',issuer:'vtol-market',faction:'guild',minimumReputation:-10,
  reward:70,xp:15,reputation:1,prerequisite:'aircraft',payload:null,deadline:null,actors:[],
  description:'Inspect West Works and scan the airborne signal above East Works, then report to the VTOL contact.',
  objectives:[objective('scan','west-works'),objective('scan','recon-air'),objective('return','vtol-market')]},
 {template:'recovery',title:'Missing Instrument',type:'Equipment recovery',issuer:'circuit-contact',faction:'syndicate',minimumReputation:-1,
  reward:75,xp:15,reputation:1,prerequisite:null,payload:null,deadline:null,actors:['recovery-guard'],
  description:'Disable the locker guard, recover the sealed instrument case and return it to Black Circuit.',
  objectives:[objective('collect','recovery-locker',{cargo:'instrument-case',guard:'recovery-guard'}),objective('return','circuit-contact')]},
 {template:'investigation',title:'Works Audit',type:'Facility investigation',issuer:'guild-office',faction:'guild',minimumReputation:0,
  reward:85,xp:20,reputation:2,prerequisite:null,payload:null,deadline:null,actors:['works-sentry'],
  description:'Disable the Works sentry, inspect both maintenance terminals in order and return the recovered record.',
  objectives:[objective('inspect','west-terminal-a',{guard:'works-sentry'}),objective('inspect','west-terminal-b',{cargo:'works-record'}),objective('return','guild-office')]},
 {template:'escort',title:'Hauler Passage',type:'Vehicle escort',issuer:'guild-office',faction:'guild',minimumReputation:1,
  reward:90,xp:20,reputation:2,prerequisite:'car',payload:null,deadline:null,actors:['escort-hauler','escort-raider'],
  description:'Meet the hauler on the northern road and accompany it by car to the western unloading point. Protect its hull.',
  objectives:[objective('escort',null,{actor:'escort-hauler',waypoint:3}),objective('return','guild-office')]},
 {template:'interception',title:'Circuit Breaker',type:'Hostile-unit interception',issuer:'circuit-contact',faction:'syndicate',minimumReputation:0,
  reward:95,xp:20,reputation:2,prerequisite:'ammunition',payload:null,deadline:null,actors:['intercept-unit'],
  description:'Disable the designated hostile unit and return to Black Circuit. Other patrols do not count toward this job.',
  objectives:[objective('defeat',null,{actor:'intercept-unit'}),objective('return','circuit-contact')]},
 {template:'emergency',title:'East Works Relief',type:'Emergency supply transport',issuer:'garage09',faction:'guild',minimumReputation:-10,
  reward:65,xp:10,reputation:1,prerequisite:null,payload:'relief-crate',deadline:7200,actors:[],
  description:'Deliver a sealed medical crate to East Works before 7,200 simulation ticks elapse, then return for payment. Pausing pauses the deadline.',
  objectives:[objective('deliver','east-market',{cargo:'relief-crate'}),objective('return','garage09')]}
]);
export const SALVAGE_RESOURCES=own([
 {id:'verge-alloy',site:'salvage-yard',commodity:'alloy',quantity:1},
 {id:'works-wire',site:'west-works',commodity:'wire',quantity:1}
]);
const templates=new Map(CONTRACTS.map(d=>[d.template,d]));
const commodities=new Map(COMMODITIES.map(d=>[d.id,d]));
const markets=new Map(MARKETS.map(d=>[d.id,d]));
const STATUSES=Object.freeze(['AVAILABLE','ACCEPTED','ACTIVE','COMPLETED','FAILED','CANCELLED']);
const terminal=status=>['COMPLETED','FAILED','CANCELLED'].includes(status);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const seedOK=seed=>int(seed,0,0xffffffff);
const cap=n=>Math.max(-10,Math.min(10,n));
const fail=message=>{throw new TypeError(message);};
const hash=(seed,key)=>{let n=seed>>>0;for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619)>>>0;return n;};
const contractId=(seed,template)=>'fc1-'+seed.toString(16).padStart(8,'0')+'-'+template+'-0';
export function catalogueFor(seed){
 if(!seedOK(seed))fail('Invalid Free City seed');
 return own(CONTRACTS.map(d=>({...d,id:contractId(seed,d.template)})));
}
export function getContractDefinition(id,seed){return catalogueFor(seed).find(d=>d.id===id)??null;}
export function initialFreeCity(seed){
 if(!seedOK(seed))fail('Invalid Free City seed');
 return own({catalogue:CATALOGUE,seed,nextSequence:0,
  contracts:CONTRACTS.map(d=>({id:contractId(seed,d.template),template:d.template,status:'AVAILABLE',stage:0,acceptedTick:null,activatedTick:null,closedTick:null,reason:null})),
  goods:Object.fromEntries(COMMODITIES.map(c=>[c.id,0])),sealedCargo:[],
  stocks:Object.fromEntries(MARKETS.map(m=>[m.id,Object.fromEntries(COMMODITIES.map(c=>[c.id,12+hash(seed,m.id+'/'+c.id)%9]))])),
  recoveredResources:[]});
}
export function cargoUnits(state){
 return state.inventory.length+(state.freeCity?Object.values(state.freeCity.goods).reduce((a,b)=>a+b,0)+state.freeCity.sealedCargo.reduce((a,b)=>a+b.quantity,0):0);
}
export function activeMissionActors(freeCity){
 if(!freeCity)return Object.freeze([]);
 return Object.freeze(freeCity.contracts.filter(c=>c.status==='ACTIVE').flatMap(c=>templates.get(c.template).actors));
}
export function admitCityAction(raw){
 const op=raw&&Object.getPrototypeOf(raw)===Object.prototype?Object.getOwnPropertyDescriptor(raw,'op')?.value:null;
 const names=['format','seq','op',...(['accept','cancel'].includes(op)?['contractId']:['buy','sell'].includes(op)?['siteId','commodityId','quantity','expectedTotal']:op==='service'?['siteId','service','expectedTotal']:[])];
 if(!['accept','cancel','buy','sell','service'].includes(op)||!fields(raw,names)||raw.format!==CITY_ACTION_FORMAT||!int(raw.seq,0,CITY_ACTION_LIMIT-1))fail('Invalid city action');
 if(['accept','cancel'].includes(op)){
  if(typeof raw.contractId!=='string'||!/^fc1-[0-9a-f]{8}-(courier|salvage|recon|recovery|investigation|escort|interception|emergency)-0$/.test(raw.contractId))fail('Invalid contract identity');
 }else{
  if(!markets.has(raw.siteId)||!int(raw.expectedTotal,0,100000))fail('Invalid market or quote');
  if(op==='service'){
   if(!['ammo','medical','repair-car','repair-air'].includes(raw.service))fail('Invalid service');
  }else if(!commodities.has(raw.commodityId)||!int(raw.quantity,1,QUANTITY_LIMIT))fail('Invalid commodity quantity');
 }
 return Object.freeze(Object.fromEntries(names.map(k=>[k,raw[k]])));
}
const reject=reason=>({ok:false,reason});
function stateWith(state,freeCity,patch={}){return {...state,...patch,freeCity:own(freeCity)};}
function replaceContract(fc,record){return {...fc,contracts:fc.contracts.map(c=>c.id===record.id?record:c)};}
const removeCargo=(fc,id)=>({...fc,sealedCargo:fc.sealedCargo.filter(c=>c.contractId!==id)});
const actor=(state,id)=>state.encounters?.find(n=>n.id===id);
const defeated=(state,id)=>{const n=actor(state,id);return Boolean(n&&n.status==='defeated'&&n.hp===0);};
const ownsPayload=(fc,id,kind)=>fc.sealedCargo.some(c=>c.contractId===id&&c.kind===kind&&c.quantity===1);
function expectedPayload(c){
 if(c.status!=='ACTIVE')return null;
 const d=templates.get(c.template);let kind=d.payload;
 for(let i=0;i<c.stage;i++){
  const target=d.objectives[i];
  if(target.kind==='deliver')kind=null;else if(target.cargo)kind=target.cargo;
 }
 return kind;
}
function prerequisite(state,d){
 if(state.economy.factions[d.faction]<d.minimumReputation)return 'Faction standing is too low for this contract.';
 if(d.prerequisite==='aircraft'&&(state.annex.status!=='returned'||state.aircraft.hull===0))return 'Recover the annex and prepare an intact aircraft first.';
 if(d.prerequisite==='car'&&(state.mission.status!=='delivered'||state.vehicle.hull===0))return 'Complete the original dispatch and prepare an intact car first.';
 if(d.prerequisite==='ammunition'&&state.weapon.mag+state.weapon.reserve===0)return 'Acquire ammunition before accepting interception work.';
 return null;
}
function unitPrice(state,siteId,commodityId,stock){
 const c=commodities.get(commodityId),m=markets.get(siteId),reputation=state.economy.factions[m.faction];
 return Math.max(2,c.base+(hash(state.freeCity.seed,siteId+'/'+commodityId+'/price')%7)-3+Math.floor((24-stock)/4)-Math.trunc(reputation/2));
}
export function quoteTrade(state,siteId,commodityId,quantity,direction){
 if(!state.freeCity||!markets.has(siteId)||!commodities.has(commodityId)||!int(quantity,1,QUANTITY_LIMIT)||!['buy','sell'].includes(direction))fail('Invalid trade quote request');
 const stock=state.freeCity.stocks[siteId][commodityId];
 if(direction==='buy'&&stock<quantity)return reject('Merchant stock is insufficient.');
 if(direction==='sell'&&stock+quantity>STOCK_LIMIT)return reject('Merchant inventory is full.');
 const prices=Array.from({length:quantity},(_,i)=>direction==='buy'?unitPrice(state,siteId,commodityId,stock-i):Math.max(1,unitPrice(state,siteId,commodityId,stock+i+1)-commodities.get(commodityId).spread));
 return own({ok:true,seq:state.freeCity.nextSequence,siteId,commodityId,quantity,direction,total:prices.reduce((a,b)=>a+b,0),unitPrices:prices});
}
function finishAction(state,fc,record,patch,reason){
 return {ok:true,reason,state:stateWith(state,{...fc,nextSequence:fc.nextSequence+1},patch),record};
}
function ledger(economy,earned,spent){return own({...economy,earned:economy.earned+earned,spent:economy.spent+spent});}
export function reduceCityAction(state,raw,context){
 const record=admitCityAction(raw),fc=state.freeCity;
 if(!fc)fail('Free City edition required');
 if(state.phase!=='running')return reject('The campaign is not running.');
 if(record.seq!==fc.nextSequence)return reject('Stale or duplicate city action.');
 if(fc.nextSequence>=CITY_ACTION_LIMIT)return reject('City action budget reached.');
 if(record.op==='accept'||record.op==='cancel'){
  const c=fc.contracts.find(c=>c.id===record.contractId);if(!c)return reject('Unknown contract.');
  const d=templates.get(c.template);
  if(record.op==='cancel'){
   if(!['ACCEPTED','ACTIVE'].includes(c.status))return reject('Only accepted or active contracts can be cancelled.');
   return finishAction(state,removeCargo(replaceContract(fc,{...c,status:'CANCELLED',closedTick:state.tick,reason:'cancelled'}),c.id),record,{},'Contract cancelled; no reward.');
  }
  if(c.status!=='AVAILABLE')return reject('Contract is no longer available.');
  if(state.mode!=='ground'||!context.canReach(state,d.issuer))return reject('Visit the issuing contact on foot.');
  if(fc.contracts.filter(c=>['ACCEPTED','ACTIVE'].includes(c.status)).length>=ACTIVE_CONTRACT_LIMIT)return reject('Accepted contract limit reached.');
  const missing=prerequisite(state,d);if(missing)return reject(missing);
  return finishAction(state,replaceContract(fc,{...c,status:'ACCEPTED',acceptedTick:state.tick}),record,{},'Contract accepted. Interact with the contact to begin.');
 }
 if(state.mode!=='ground'||!context.canReach(state,record.siteId))return reject('Visit this market on foot.');
 if(record.op==='service'){
  if(record.siteId==='circuit-contact')return reject('This counter has no service bay.');
  let fee,patch={};
  if(record.service==='ammo'){
   if(state.weapon.reserve>(state.playability?90:18))return reject('Reserve ammunition is full.');
   fee=24;patch.weapon={...state.weapon,reserve:state.weapon.reserve+6};
  }else if(record.service==='medical'){
   if(state.health===100)return reject('No treatment is needed.');
   fee=20;patch.health=Math.min(100,state.health+25);
  }else{
   const car=record.service==='repair-car',asset=car?state.vehicle:state.aircraft;
   if(!car&&record.siteId!=='vtol-market')return reject('Aircraft service requires the VTOL market.');
   if((car?asset.driver:asset.pilot)!==null||asset.speed!==0||!context.canService(state,record.siteId,car?'car':'air'))return reject('Park the unoccupied asset inside the service area.');
   fee=repairPrice(state.economy,asset.hull);if(!fee)return reject('The asset is undamaged.');
   patch[car?'vehicle':'aircraft']={...asset,hull:100};
  }
  if(record.expectedTotal!==fee)return reject('Service quote changed.');
  if(state.credits<fee)return reject('Insufficient credits.');
  let economy=ledger(state.economy,0,fee);
  if(record.service==='ammo')economy=own({...economy,ammoBought:economy.ammoBought+6});
  if(record.service.startsWith('repair-'))economy=own({...economy,repairs:economy.repairs+1});
  return finishAction(state,fc,record,{...patch,credits:state.credits-fee,economy},'Service completed.');
 }
 const q=quoteTrade(state,record.siteId,record.commodityId,record.quantity,record.op);if(!q.ok)return q;
 if(record.expectedTotal!==q.total)return reject('Trade quote changed.');
 const buying=record.op==='buy',quantity=record.quantity,key=record.commodityId,sign=buying?1:-1;
 if(buying&&cargoUnits(state)+quantity>machineCapacity(state))return reject('Cargo capacity exceeded.');
 if(buying&&state.credits<q.total)return reject('Insufficient credits.');
 if(!buying&&fc.goods[key]<quantity)return reject('Commodity inventory is insufficient.');
 const freeCity={...fc,goods:{...fc.goods,[key]:fc.goods[key]+sign*quantity},stocks:{...fc.stocks,[record.siteId]:{...fc.stocks[record.siteId],[key]:fc.stocks[record.siteId][key]-sign*quantity}}};
 return finishAction(state,freeCity,record,{credits:state.credits-sign*q.total,economy:ledger(state.economy,buying?0:q.total,buying?q.total:0)},buying?'Commodity purchased.':'Commodity sold.');
}

export function resolveCityInteraction(state,context){
 if(!state.freeCity||state.phase!=='running')return null;
 for(const c of state.freeCity.contracts){
  const d=templates.get(c.template),site=c.status==='ACCEPTED'?d.issuer:c.status==='ACTIVE'?d.objectives[c.stage]?.site:null;
  if(site&&context.canReach(state,site))return site;
 }
 for(const r of SALVAGE_RESOURCES)if(!state.freeCity.recoveredResources.includes(r.id)&&context.canReach(state,r.site))return r.site;
 return null;
}
function closeContract(state,c,status,reason){
 const freeCity=removeCargo(replaceContract(state.freeCity,{...c,status,closedTick:state.tick,reason}),c.id);
 if(status!=='COMPLETED')return stateWith(state,freeCity,{notice:'contract-'+status.toLowerCase()});
 const d=templates.get(c.template),economy=own({...state.economy,earned:state.economy.earned+d.reward,xp:state.economy.xp+d.xp,
  factions:{...state.economy.factions,[d.faction]:cap(state.economy.factions[d.faction]+d.reputation)}});
 return stateWith(state,freeCity,{credits:state.credits+d.reward,economy,notice:'contract-completed'});
}
function addPayload(state,c,kind){
 if(cargoUnits(state)>=machineCapacity(state))return null;
 invariant(!state.freeCity.sealedCargo.some(p=>p.contractId===c.id),'INV-DATA-FC-001','Duplicate contract cargo');
 return {...state.freeCity,sealedCargo:[...state.freeCity.sealedCargo,{contractId:c.id,kind,quantity:1}]};
}
export function advanceCity(before,candidate,{interactedSite=null}={},context){
 if(!before.freeCity||!candidate.freeCity)fail('Free City edition required');
 invariant(candidate.tick===before.tick+1,'INV-TIME-FC-001','Contract progress requires one accepted tick');
 let next=candidate;
 const unavailable=candidate.health===0||candidate.aircraft.hull===0;
 for(const c of next.freeCity.contracts){
  if(!['ACCEPTED','ACTIVE'].includes(c.status))continue;
  const d=templates.get(c.template);
  if(unavailable){next=closeContract(next,c,'FAILED','courier-unavailable');continue;}
  if(c.status==='ACTIVE'&&d.deadline!==null&&c.stage===0&&next.tick-c.activatedTick>=d.deadline){next=closeContract(next,c,'FAILED','deadline');continue;}
  if(c.status==='ACTIVE'&&c.template==='escort'){
   const n=actor(next,'escort-hauler');
   invariant(Boolean(n),'INV-LIFE-FC-001','Missing escort actor');
   if(n.hp===0||n.status==='defeated'){next=closeContract(next,c,'FAILED','escort-lost');continue;}
  }
  if(c.status==='ACTIVE'){
   const target=d.objectives[c.stage];
   if(target?.kind==='defeat'&&defeated(next,target.actor))next=stateWith(next,replaceContract(next.freeCity,{...c,stage:c.stage+1}));
   else if(target?.kind==='escort'){
    const n=actor(next,target.actor);
    if(n?.status==='arrived'&&n.hp>0&&n.waypoint===target.waypoint)next=stateWith(next,replaceContract(next.freeCity,{...c,stage:c.stage+1}));
   }
  }
 }
 if(!interactedSite)return next;
 // This identity is internal to the kernel, never accepted as a replay success
 // command. Recheck actual spatial admission before using it.
 if(!context.canReach(next,interactedSite))return next;
 for(const c of next.freeCity.contracts){
  const d=templates.get(c.template);
  if(c.status==='ACCEPTED'&&d.issuer===interactedSite){
   const payload=d.payload?addPayload(next,c,d.payload):next.freeCity;
   if(!payload)return {...next,notice:'cargo-full'};
   return stateWith(next,replaceContract(payload,{...c,status:'ACTIVE',activatedTick:next.tick}),{notice:'contract-active'});
  }
  if(c.status!=='ACTIVE')continue;
  const target=d.objectives[c.stage];if(target?.site!==interactedSite)continue;
  if(target.guard&&!defeated(next,target.guard))return {...next,notice:'contract-guard-active'};
  let fc=next.freeCity;
  if(target.kind==='return'){
   const required=expectedPayload(c);
   invariant(!required||ownsPayload(fc,c.id,required),'INV-STATE-FC-001','Missing recovered contract cargo');
   return closeContract(next,c,'COMPLETED',null);
  }
  if(target.kind==='deliver'){
   invariant(ownsPayload(fc,c.id,target.cargo),'INV-STATE-FC-001','Missing accepted delivery cargo');
   fc=removeCargo(fc,c.id);
  }else if(target.cargo){
   fc=addPayload(next,c,target.cargo);if(!fc)return {...next,notice:'cargo-full'};
  }
  return stateWith(next,replaceContract(fc,{...c,stage:c.stage+1}),{notice:'contract-objective'});
 }
 const resource=SALVAGE_RESOURCES.find(r=>r.site===interactedSite&&!next.freeCity.recoveredResources.includes(r.id));
 if(!resource)return next;
 if(cargoUnits(next)+resource.quantity>machineCapacity(next))return {...next,notice:'cargo-full'};
 return stateWith(next,{...next.freeCity,goods:{...next.freeCity.goods,[resource.commodity]:next.freeCity.goods[resource.commodity]+resource.quantity},recoveredResources:[...next.freeCity.recoveredResources,resource.id]},{notice:'city-salvaged'});
}

export function assertFreeCity(before,state,{seed=state.freeCity?.seed}={}){
 const fc=state.freeCity;
 invariant(['running','checkpoint','dead','crashed'].includes(state.phase)&&(state.health===0?state.phase==='dead':state.aircraft.hull===0?state.phase==='crashed':['running','checkpoint'].includes(state.phase)),'INV-STATE-FC-011','Free City run phase');
 invariant(fields(fc,['catalogue','seed','nextSequence','contracts','goods','sealedCargo','stocks','recoveredResources'])&&fc.catalogue===CATALOGUE&&seedOK(fc.seed)&&fc.seed===seed,'INV-DATA-FC-002','City state identity');
 invariant(int(fc.nextSequence,0,CITY_ACTION_LIMIT)&&(!before.freeCity||fc.nextSequence>=before.freeCity.nextSequence&&fc.nextSequence<=before.freeCity.nextSequence+1),'INV-STATE-FC-002','City action sequence');
 invariant(Array.isArray(fc.contracts)&&fc.contracts.length===CONTRACTS.length,'INV-DATA-FC-003','Contract catalogue size');
 for(const [i,c] of fc.contracts.entries()){
  const d=CONTRACTS[i],old=before.freeCity?.contracts[i];
  invariant(fields(c,['id','template','status','stage','acceptedTick','activatedTick','closedTick','reason'])&&c.id===contractId(fc.seed,d.template)&&c.template===d.template&&STATUSES.includes(c.status)&&int(c.stage,0,d.objectives.length-1),'INV-DATA-FC-004','Contract identity or objective');
  invariant((c.status==='AVAILABLE'?c.acceptedTick===null:int(c.acceptedTick,0,state.tick))&&(c.activatedTick===null||int(c.activatedTick,c.acceptedTick,state.tick))&&(terminal(c.status)?int(c.closedTick,c.acceptedTick,state.tick):c.closedTick===null),'INV-TIME-FC-002','Contract lifecycle ticks');
  invariant((c.status==='ACTIVE'||c.status==='COMPLETED'?c.activatedTick!==null:true)&&(c.status==='COMPLETED'?c.stage===d.objectives.length-1&&c.reason===null:true),'INV-STATE-FC-003','Contract terminal progress');
  invariant((['AVAILABLE','ACCEPTED'].includes(c.status)?c.activatedTick===null:true)&&(c.status==='FAILED'?['courier-unavailable','deadline','escort-lost'].includes(c.reason):c.status==='CANCELLED'?c.reason==='cancelled':c.reason===null),'INV-DATA-FC-006','Contract lifecycle reason');
  invariant(!old||!terminal(old.status)||JSON.stringify(old)===JSON.stringify(c),'INV-LIFE-FC-002','Terminal contract changed');
  invariant(!old||old.status===c.status||({AVAILABLE:['ACCEPTED'],ACCEPTED:['ACTIVE','FAILED','CANCELLED'],ACTIVE:['COMPLETED','FAILED','CANCELLED']}[old.status]??[]).includes(c.status),'INV-STATE-FC-008','Contract lifecycle edge');
  invariant(!old||c.stage>=old.stage&&c.stage<=old.stage+1,'INV-STATE-FC-009','Contract objective ordering');
  invariant((c.status!=='AVAILABLE'&&c.status!=='ACCEPTED'||c.stage===0)&&(!old||old.acceptedTick===null||old.acceptedTick===c.acceptedTick)&&(!old||old.activatedTick===null||old.activatedTick===c.activatedTick),'INV-TIME-FC-003','Contract activation identity');
 }
 invariant(fc.contracts.filter(c=>['ACCEPTED','ACTIVE'].includes(c.status)).length<=ACTIVE_CONTRACT_LIMIT,'INV-LIFE-FC-003','Active contract quota');
 invariant(fields(fc.goods,COMMODITIES.map(c=>c.id))&&Object.values(fc.goods).every(n=>int(n,0,QUANTITY_LIMIT))&&cargoUnits(state)<=machineCapacity(state),'INV-STATE-FC-004','Shared cargo capacity');
 invariant(fields(fc.stocks,MARKETS.map(m=>m.id))&&MARKETS.every(m=>fields(fc.stocks[m.id],COMMODITIES.map(c=>c.id))&&Object.values(fc.stocks[m.id]).every(n=>int(n,0,STOCK_LIMIT))),'INV-STATE-FC-005','Merchant stock bounds');
 invariant(Array.isArray(fc.sealedCargo)&&fc.sealedCargo.length<=ACTIVE_CONTRACT_LIMIT&&new Set(fc.sealedCargo.map(p=>p.contractId)).size===fc.sealedCargo.length&&fc.sealedCargo.every(p=>fields(p,['contractId','kind','quantity'])&&p.quantity===1&&fc.contracts.some(c=>c.id===p.contractId&&expectedPayload(c)===p.kind))&&fc.contracts.every(c=>!expectedPayload(c)||ownsPayload(fc,c.id,expectedPayload(c))),'INV-DATA-FC-005','Scoped contract cargo');
 invariant(Array.isArray(fc.recoveredResources)&&fc.recoveredResources.length<=SALVAGE_RESOURCES.length&&new Set(fc.recoveredResources).size===fc.recoveredResources.length&&fc.recoveredResources.every(id=>SALVAGE_RESOURCES.some(r=>r.id===id))&&(!before.freeCity||before.freeCity.recoveredResources.every(id=>fc.recoveredResources.includes(id))),'INV-LIFE-FC-004','Finite salvage lifecycle');
 invariant(int(state.economy.earned,0,Number.MAX_SAFE_INTEGER)&&int(state.economy.spent,0,state.economy.earned)&&int(state.credits,0,Number.MAX_SAFE_INTEGER)&&state.credits===state.economy.earned-state.economy.spent,'INV-STATE-FC-006','Shared credit conservation');
 for(const c of COMMODITIES){
  const supplied=MARKETS.reduce((n,m)=>n+12+hash(fc.seed,m.id+'/'+c.id)%9,0)+SALVAGE_RESOURCES.filter(r=>r.commodity===c.id&&fc.recoveredResources.includes(r.id)).reduce((n,r)=>n+r.quantity,0);
  invariant(fc.goods[c.id]+MARKETS.reduce((n,m)=>n+fc.stocks[m.id][c.id],0)===supplied,'INV-STATE-FC-007','Commodity conservation '+c.id);
 }
 invariant(Object.values(state.economy.factions).every(n=>int(n,-10,10))&&int(state.economy.xp,0,Number.MAX_SAFE_INTEGER)&&[state.health,state.vehicle.hull,state.aircraft.hull].every(n=>int(n,0,100)),'INV-MATH-FC-001','Service and faction bounds');
 invariant(int(state.weapon.mag,0,state.hostile?hostileWeaponStats(state.gear.equipped).capacity:6)&&int(state.weapon.reserve,0,state.playability?96:24)&&int(state.weapon.shots,0,Number.MAX_SAFE_INTEGER)&&int(state.economy.ammoBought,0,Number.MAX_SAFE_INTEGER)&&state.weapon.mag+state.weapon.reserve+state.weapon.shots===(state.playability?state.playability.initialRounds+state.playability.ammoGranted:18)+state.economy.ammoBought,'INV-STATE-FC-010','Shared ammunition conservation');
}
