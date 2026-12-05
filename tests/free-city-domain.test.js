import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Seclusion,FREE_CITY_RULES} from '../src/city/state.js';
import {InvariantError} from '../src/city/invariants.js';
import {CITY_ACTION_FORMAT,CITY_ACTION_LIMIT,CONTRACTS,COMMODITIES,MARKETS,catalogueFor,initialFreeCity,cargoUnits,admitCityAction,quoteTrade,reduceCityAction,advanceCity,resolveCityInteraction,activeMissionActors,assertFreeCity} from '../src/free-city/domain.js';
import {FREE_CITY_SITES,FREE_CITY_WORLD} from '../src/free-city/world.js';
import {reconcileEncounters,stepEncounters,encounterHitDistance} from '../src/free-city/encounters.js';

// These are reducer-boundary fixtures, not campaign playthroughs. They construct
// admitted spatial positions and prerequisite ledger states, then execute the
// actual domain and NPC reducers. Public-input routes have their own fixtures.
function fixture(seed=2096){
 const run=new Seclusion(seed,FREE_CITY_RULES),base=run.state;
 return {state:{...base,annex:{...base.annex,status:'returned',doorOpen:true},mission:{...base.mission,status:'delivered'},credits:1000,economy:{...base.economy,earned:1000,xp:120,factions:{guild:3,syndicate:3}}},context:run.cityContext};
}
const record=(s,op,extra)=>({format:CITY_ACTION_FORMAT,seq:s.freeCity.nextSequence,op,...extra});
const contract=(s,name)=>s.freeCity.contracts.find(c=>c.template===name);
const definition=name=>CONTRACTS.find(d=>d.template===name);
function place(s,id){
 const site=FREE_CITY_SITES[id],air=site.mode==='air';
 return {...s,mode:site.mode,position:[...site.position],vehicle:{...s.vehicle,driver:null,speed:0},aircraft:{...s.aircraft,pilot:air?s.player:null,speed:0,...(air?{position:[...site.position],altitude:site.altitude}:{})}};
}
function action(s,context,op,extra){
 const result=reduceCityAction(s,record(s,op,extra),context);assert.equal(result.ok,true,result.reason);
 const next={...result.state,encounters:reconcileEncounters(result.state.encounters,activeMissionActors(result.state.freeCity))};
 assertFreeCity(s,next,context);return next;
}
function tick(s,context,id=null,patch={}){
 const candidate={...s,...patch,tick:s.tick+1};
 const next=advanceCity(s,candidate,{interactedSite:id},context);
 next.encounters=reconcileEncounters(next.encounters,activeMissionActors(next.freeCity));assertFreeCity(s,next,context);return next;
}
function begin(s,context,name){
 const d=definition(name);s=place(s,d.issuer);s=action(s,context,'accept',{contractId:contract(s,name).id});
 assert.equal(contract(s,name).status,'ACCEPTED');assert.equal(s.credits,1000);
 assert.equal(resolveCityInteraction(s,context),d.issuer);s=tick(s,context,d.issuer);
 assert.equal(contract(s,name).status,'ACTIVE');return s;
}
function shoot(s,context,id){
 const index=s.encounters.findIndex(n=>n.id===id),target=s.encounters[index],position=[target.position[0],target.position[1]-2.5];
 const aim=encounterHitDistance(s.encounters,position,Math.PI,0,true,s.vehicle.position,18,FREE_CITY_WORLD);
 assert.equal(aim.index,index,'actual unobstructed shot selects the designated actor');
 const result=stepEncounters(s.encounters,{tick:s.tick+1,mode:'ground',position,door:true,car:s.vehicle.position,activeActors:activeMissionActors(s.freeCity),hit:aim.index,damage:2});
 return tick({...s,position,mode:'ground'},context,null,{encounters:result.encounters,health:Math.max(0,s.health-result.hurt)});
}
function disable(s,context,id){for(let i=0;i<4&&s.encounters.find(n=>n.id===id).hp;i++)s=shoot(s,context,id);assert.equal(s.encounters.find(n=>n.id===id).status,'defeated');return s;}
function interact(s,context,id){s=place(s,id);assert.equal(context.canReach(s,id),true,id+' spatial fixture');return tick(s,context,id);}

test('Free City catalogue has eight stable seed identities and owned initial records',()=>{
 const a=catalogueFor(2096),b=catalogueFor(2097);assert.equal(a.length,8);assert.equal(new Set(a.map(d=>d.id)).size,8);
 assert.deepEqual(a,catalogueFor(2096));assert.ok(a.every((d,i)=>d.id!==b[i].id));
 assert.deepEqual(a.map(d=>d.template),['courier','salvage','recon','recovery','investigation','escort','interception','emergency']);
 assert.equal(Object.isFrozen(a[0].objectives),true);assert.throws(()=>{a[0].reward=999;});
 for(const seed of [-1,NaN,Infinity,2**32,'2096'])assert.throws(()=>initialFreeCity(seed));
 const {state,context}=fixture();assertFreeCity(state,state,context);assert.equal(cargoUnits(state),0);
});

test('city command admission rejects extra fields, accessors, malformed identities and success injection',()=>{
 const {state}=fixture(),valid=record(state,'accept',{contractId:contract(state,'courier').id});
 assert.deepEqual(admitCityAction(valid),valid);assert.equal(Object.isFrozen(admitCityAction(valid)),true);
 let getterReads=0;const accessor={...valid};Object.defineProperty(accessor,'contractId',{enumerable:true,get(){getterReads++;return valid.contractId;}});
 const bad=[null,[],{...valid,extra:1},{...valid,seq:-1},{...valid,seq:CITY_ACTION_LIMIT},{...valid,contractId:'courier'},{...valid,op:'complete'},Object.assign(Object.create(valid),valid),accessor];
 for(const item of bad)assert.throws(()=>admitCityAction(item),TypeError);assert.equal(getterReads,0);
 for(const quantity of [0,-1,1.5,NaN,Infinity,9])assert.throws(()=>admitCityAction(record(state,'buy',{siteId:'garage09',commodityId:'alloy',quantity,expectedTotal:1})));
});

test('all eight reducers require their actual objectives and debrief before awarding once',()=>{
 for(const d of CONTRACTS){
  const {state,context}=fixture();let s=begin(state,context,d.template);
  const early=interact(s,context,d.issuer);assert.equal(contract(early,d.template).status,'ACTIVE');assert.equal(early.credits,1000);s=early;
  if(d.template==='escort'){
   s=disable(s,context,'escort-raider');let steps=0;
   while(s.encounters.find(n=>n.id==='escort-hauler').status!=='arrived'&&steps++<2000){
    const hauler=s.encounters.find(n=>n.id==='escort-hauler');
    const p=hauler.waypoint<2?[hauler.position[0]+3.5,hauler.position[1]]:[hauler.position[0],hauler.position[1]-3.5];
    s={...s,mode:'street',position:p,vehicle:{...s.vehicle,position:p,driver:s.player}};
    const result=stepEncounters(s.encounters,{tick:s.tick+1,mode:s.mode,position:p,door:true,car:p,activeActors:activeMissionActors(s.freeCity)});
    s=tick(s,context,null,{encounters:result.encounters});
   }
   assert.ok(steps>500&&steps<2000,'escort traverses its real bounded route');assert.equal(contract(s,d.template).stage,1);
  }else if(d.template==='interception'){
   assert.equal(contract(tick(s,context),d.template).stage,0);s=disable(s,context,'intercept-unit');assert.equal(contract(s,d.template).stage,1);
  }else{
   for(const target of d.objectives.slice(0,-1)){
    if(target.guard){const blocked=interact(s,context,target.site);assert.equal(contract(blocked,d.template).stage,contract(s,d.template).stage);assert.equal(blocked.notice,'contract-guard-active');s=disable(blocked,context,target.guard);}
    const prior=contract(s,d.template).stage;s=interact(s,context,target.site);assert.equal(contract(s,d.template).stage,prior+1);
   }
  }
  s=interact(s,context,d.issuer);assert.equal(contract(s,d.template).status,'COMPLETED',d.template);assert.equal(s.credits,1000+d.reward);
  assert.equal(s.freeCity.sealedCargo.length,0);assert.equal(activeMissionActors(s.freeCity).length,0);
  const again=interact(s,context,d.issuer);assert.equal(again.credits,s.credits);assert.deepEqual(contract(again,d.template),contract(s,d.template));
  const duplicate=reduceCityAction(s,record(s,'accept',{contractId:contract(s,d.template).id}),context);assert.equal(duplicate.ok,false);
 }
});

test('cancellation and physical failure preserve prior rewards and remove only scoped cargo',()=>{
 for(const name of ['courier','emergency','recovery']){
  const {state,context}=fixture();let s=begin({...state,inventory:['scrap-annex']},context,name);
  if(name==='recovery'){s=disable(s,context,'recovery-guard');s=interact(s,context,'recovery-locker');}
  assert.equal(s.freeCity.sealedCargo.length,1);
  const before=JSON.stringify(s),cancelled=action(s,context,'cancel',{contractId:contract(s,name).id});
  assert.equal(JSON.stringify(s),before);assert.equal(contract(cancelled,name).status,'CANCELLED');assert.equal(cancelled.credits,1000);
  assert.deepEqual(cancelled.inventory,['scrap-annex']);assert.equal(cancelled.freeCity.sealedCargo.length,0);
  assert.equal(activeMissionActors(cancelled.freeCity).length,0);assert.equal(reduceCityAction(cancelled,record(cancelled,'cancel',{contractId:contract(cancelled,name).id}),context).ok,false);
  for(const patch of [{health:0,phase:'dead'},{aircraft:{...s.aircraft,hull:0},phase:'crashed'}]){
   const failed=tick(s,context,null,patch);assert.equal(contract(failed,name).status,'FAILED');assert.equal(failed.credits,1000);assert.equal(failed.freeCity.sealedCargo.length,0);
  }
 }
});

test('deadline is exact simulation time and checkpoint does not fail or reset active jobs',()=>{
 const {state,context}=fixture();let s=begin(state,context,'emergency');const activated=contract(s,'emergency').activatedTick;
 s={...s,tick:activated+7198};s=tick(s,context,null,{phase:'checkpoint'});assert.equal(contract(s,'emergency').status,'ACTIVE');assert.equal(contract(s,'emergency').activatedTick,activated);
 const failed=tick({...s,phase:'running'},context);assert.equal(contract(failed,'emergency').status,'FAILED');assert.equal(contract(failed,'emergency').reason,'deadline');assert.equal(failed.credits,1000);
 const delivered=interact({...s,tick:activated+7198,phase:'running'},context,'east-market');assert.equal(contract(delivered,'emergency').stage,1);
 const lateReturn=interact({...delivered,tick:activated+9000},context,'garage09');assert.equal(contract(lateReturn,'emergency').status,'COMPLETED');
});

test('acceptance enforces standing, mandatory prerequisites, contact range and bounded work',()=>{
 const {state,context}=fixture();
 for(const [name,patch] of [['escort',{mission:{...state.mission,status:'available'}}],['recon',{annex:{...state.annex,status:'locked'}}],['interception',{weapon:{...state.weapon,mag:0,reserve:0,shots:18}}],['recovery',{economy:{...state.economy,factions:{guild:3,syndicate:-2}}}]]){
  const s=place({...state,...patch},definition(name).issuer),before=JSON.stringify(s);assert.equal(reduceCityAction(s,record(s,'accept',{contractId:contract(s,name).id}),context).ok,false);assert.equal(JSON.stringify(s),before);
 }
 assert.equal(reduceCityAction(state,record(state,'accept',{contractId:contract(state,'recovery').id}),context).ok,false);
 let s=state;for(const name of ['courier','emergency','salvage']){s=place(s,definition(name).issuer);s=action(s,context,'accept',{contractId:contract(s,name).id});}
 s=place(s,'guild-office');assert.equal(reduceCityAction(s,record(s,'accept',{contractId:contract(s,'investigation').id}),context).ok,false);
});

test('quoted commodity transactions conserve shared stock, credits and inventory atomically',()=>{
 const {state,context}=fixture();let s=place({...state,inventory:['relay-core']},'garage09'),initial=s;
 const buy=quoteTrade(s,'garage09','alloy',2,'buy'),request=record(s,'buy',{siteId:'garage09',commodityId:'alloy',quantity:2,expectedTotal:buy.total});
 const before=JSON.stringify(s);assert.equal(reduceCityAction(s,{...request,expectedTotal:buy.total+1},context).ok,false);assert.equal(JSON.stringify(s),before);
 s=action(s,context,'buy',{siteId:'garage09',commodityId:'alloy',quantity:2,expectedTotal:buy.total});assert.equal(s.freeCity.goods.alloy,2);assert.equal(cargoUnits(s),3);
 assert.equal(reduceCityAction(s,request,context).ok,false);assert.deepEqual(s.inventory,['relay-core']);
 const sell=quoteTrade(s,'garage09','alloy',2,'sell');s=action(s,context,'sell',{siteId:'garage09',commodityId:'alloy',quantity:2,expectedTotal:sell.total});
 assert.equal(s.freeCity.goods.alloy,0);assert.deepEqual(s.freeCity.stocks,initial.freeCity.stocks);assert.equal(s.credits,initial.credits-buy.total+sell.total);assert.equal(buy.total-sell.total,8);
 for(const [op,quantity] of [['sell',1],['buy',4]]){const q=quoteTrade(s,'garage09','alloy',quantity,op);assert.equal(reduceCityAction(s,record(s,op,{siteId:'garage09',commodityId:'alloy',quantity,expectedTotal:q.total}),context).ok,false);}
 const poor={...s,credits:0,economy:{...s.economy,spent:s.economy.earned}},q=quoteTrade(poor,'garage09','alloy',1,'buy');assert.equal(reduceCityAction(poor,record(poor,'buy',{siteId:'garage09',commodityId:'alloy',quantity:1,expectedTotal:q.total}),context).ok,false);
 const friendly=quoteTrade(s,'garage09','cells',1,'buy'),hostile=quoteTrade({...s,economy:{...s.economy,factions:{...s.economy.factions,guild:-3}}},'garage09','cells',1,'buy');assert.ok(friendly.total<hostile.total);
});

test('shared cargo cannot be overfilled by sealed jobs or finite salvage and inventory is retained',()=>{
 const {state,context}=fixture();let s=place({...state,inventory:['a','b','c','d']},'garage09');s=action(s,context,'accept',{contractId:contract(s,'courier').id});
 s=tick(s,context,'garage09');assert.equal(contract(s,'courier').status,'ACCEPTED');assert.equal(s.notice,'cargo-full');assert.equal(s.freeCity.sealedCargo.length,0);
 s=place(s,'salvage-yard');s=tick(s,context,'salvage-yard');assert.equal(s.notice,'cargo-full');assert.equal(s.freeCity.recoveredResources.length,0);
 let available=place(state,'salvage-yard');available=tick(available,context,'salvage-yard');assert.equal(available.freeCity.goods.alloy,1);assert.deepEqual(available.freeCity.recoveredResources,['verge-alloy']);
 const repeated=tick(available,context,'salvage-yard');assert.deepEqual(repeated.freeCity.goods,available.freeCity.goods);assert.deepEqual(repeated.freeCity.stocks,available.freeCity.stocks);
});

test('service transactions share ammunition, health and repair accounting and reject occupied assets',()=>{
 const {state,context}=fixture();let s=place({...state,health:70,vehicle:{...state.vehicle,hull:85}},'garage09');
 for(const [service,fee] of [['ammo',24],['medical',20],['repair-car',15]])s=action(s,context,'service',{siteId:'garage09',service,expectedTotal:fee});
 assert.equal(s.credits,941);assert.equal(s.weapon.reserve,18);assert.equal(s.economy.ammoBought,6);assert.equal(s.health,95);assert.equal(s.vehicle.hull,100);assert.equal(s.economy.repairs,1);
 for(const patch of [{vehicle:{...s.vehicle,hull:90,driver:s.player}},{vehicle:{...s.vehicle,hull:90,speed:1}},{vehicle:{...s.vehicle,hull:90,position:[40,44]}}])assert.equal(reduceCityAction({...s,...patch},record(s,'service',{siteId:'garage09',service:'repair-car',expectedTotal:10}),context).ok,false);
 const air=place({...s,aircraft:{...s.aircraft,hull:90}},'vtol-market');const repaired=action(air,context,'service',{siteId:'vtol-market',service:'repair-air',expectedTotal:10});assert.equal(repaired.aircraft.hull,100);
 assert.equal(reduceCityAction(s,record(s,'service',{siteId:'garage09',service:'repair-air',expectedTotal:10}),context).ok,false);
});

test('integrity faults expose impossible cargo, quantities, rewards and lifecycle jumps',()=>{
 const {state,context}=fixture();const active=begin(state,context,'courier');
 const cases=[
  {...active,freeCity:{...active.freeCity,sealedCargo:[]}},
  {...state,freeCity:{...state.freeCity,goods:{...state.freeCity.goods,alloy:1}}},
  {...state,freeCity:{...state.freeCity,goods:{...state.freeCity.goods,cells:NaN}}},
  {...state,credits:1001},
  {...state,weapon:{...state.weapon,shots:1}},
  {...state,freeCity:{...state.freeCity,contracts:state.freeCity.contracts.map((c,i)=>i?c:{...c,status:'COMPLETED',stage:1,acceptedTick:0,activatedTick:0,closedTick:0})}}
 ];
 for(const candidate of cases)assert.throws(()=>assertFreeCity(candidate===cases[0]?active:state,candidate,context),InvariantError);
 assert.throws(()=>advanceCity(state,{...state,tick:state.tick+2},{},context),InvariantError);
 assert.equal(Object.isFrozen(active.freeCity.sealedCargo[0]),true);
});

test('Free City phases distinguish checkpoints from death and crash without admitting a terminal old finale',()=>{
 const {state,context}=fixture();
 for(const patch of [{phase:'complete'},{phase:'unknown'},{phase:'dead'},{phase:'crashed'},{phase:'running',health:0},{phase:'checkpoint',aircraft:{...state.aircraft,hull:0}},{phase:'crashed',health:0,aircraft:{...state.aircraft,hull:0}}]){
  assert.throws(()=>assertFreeCity(state,{...state,...patch},context),e=>e instanceof InvariantError&&e.id==='INV-STATE-FC-011');
 }
 for(const patch of [{phase:'checkpoint'},{phase:'dead',health:0},{phase:'crashed',aircraft:{...state.aircraft,hull:0}},{phase:'dead',health:0,aircraft:{...state.aircraft,hull:0}}])assert.doesNotThrow(()=>assertFreeCity(state,{...state,...patch},context));
});
