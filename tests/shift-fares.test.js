// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Shift,MAX_ACTIONS,IMPORT_LIMIT} from '../src/shift/run.js';
import {quote,checkNight,KITS,actionCost} from '../src/shift/fares.js';
import {directions} from '../src/shift/map.js';
import {saveShift,SLOT,BACKUP} from '../src/shift/save.js';

const go={forward:1,steer:0,brake:false,fire:false};
const combat={...go,fire:true};
const park={forward:0,steer:0,brake:true,fire:true};
function until(run,input,done,limit=1200){
  for(let t=0;t<limit && !done(run.state);t++)run.step(input);
  assert.ok(done(run.state));
  return run.state;
}
function reject(run,action){
  const state=run.state,raw=run.export();
  assert.equal(run.act(action),false);
  assert.equal(run.state,state);
  assert.equal(run.export(),raw);
}
function firstFare(){
  const run=Shift.night();
  until(run,combat,s=>s.fares===1);
  return run;
}

test('The first ride pays once, even without firing. Shots and takedowns never mint credits',()=>{
  for(const cmd of [go,combat]){
    const run=Shift.night();
    const {offers}=run.state;
    assert.deepEqual(offers.map(a=>a.tip),[50,80,100]);
    assert.equal(new Set(offers.flatMap(a=>[a.pickup,a.drop])).size,6);
    assert.equal(offers[0].price,180);
    assert.equal(quote(run.state,run.world).base,220);
    for(const id of ['arc','tow','unknown','__proto__',null])reject(run,id);
    const pickup=until(run,cmd,s=>s.carrying);
    assert.equal(pickup.credits,0);
    assert.equal(pickup.earned,0);
    if(cmd.fire)assert.ok(pickup.kills>0 && pickup.hits>0);
    for(const id of ['fare1','roam','repair','arc'])reject(run,id);
    const drop=until(run,cmd,s=>s.fares===1);
    assert.equal(drop.credits,270);
    assert.equal(drop.earned,270);
    assert.equal(drop.spent,0);
    assert.equal(drop.carrying,false);
    assert.notEqual(drop.offers[0].rider,offers[0].rider);
    for(let i=0;i<30;i++)assert.equal(run.step(cmd).credits,270);
    assert.equal(Shift.restore(run.export()).export(),run.export());
  }
});

test('Free drive, switching offers and releasing a passenger are optional, cost no time and give no payout',()=>{
  const run=Shift.night(0xffffffff);
  assert.ok(run.act('fare2'));
  assert.equal(run.state.target,run.state.offers[2].pickup);
  assert.ok(run.act('roam'));
  assert.equal(run.state.tick,0);
  for(let i=0;i<125;i++)run.step(go);
  assert.equal(run.state.carrying,false);
  assert.ok(run.act('fare0'));
  assert.equal(run.step(go).carrying,true);
  assert.ok(run.act('release'));
  reject(run,'release');
  assert.equal(run.state.credits,0);
  assert.equal(run.state.fares,0);
  assert.equal(run.step(go).carrying,false);
  assert.equal(Shift.restore(run.export()).export(),run.export());
});

test('Tip conditions are independent of base pay, and the discovery bonus applies only once per district',()=>{
  const run=Shift.night();
  for(let i=0;i<3;i++){
    const s={...run.state,selected:i,carrying:true,trip:{tick:0,shots:0,hull:100}};
    const q=quote(s,run.world);
    assert.equal(q.tip,s.offers[i].tip);
    assert.equal(q.discovery,40);
    s.visited=q.bit;
    assert.equal(quote(s,run.world).base,q.base-40);
    if(i===0)s.vehicle={hull:99};
    if(i===1){
      s.tick=s.offers[1].seconds*60;
      assert.equal(quote(s,run.world).tip,80);
      s.tick++;
    }
    if(i===2)s.shots++;
    assert.equal(quote(s,run.world).tip,0);
    assert.equal(quote(s,run.world).base,q.base-40);
  }
});

test('Garage purchases debit exactly once, preserve cooldown, and survive a mixed classic/night slot rotation',async()=>{
  const run=firstFare(), tick=run.state.tick, cooldown=run.state.nextPulse;
  assert.ok(run.act('arc'));
  assert.equal(run.state.weapon,'arc');
  assert.equal(run.state.credits,90);
  assert.equal(run.state.tick,tick);
  assert.equal(run.state.spent,180);
  reject(run,'arc');
  reject(run,'motor');
  assert.ok(run.act('pulse') && run.act('arc'));
  assert.equal(run.state.nextPulse,cooldown);
  assert.equal(run.state.credits,90);
  const shots=run.state.shots;
  const fired=until(run,{...combat,aim:12},s=>s.shots>shots);
  assert.equal(fired.nextPulse-fired.tick,5);
  assert.equal(fired.effects.findLast(e=>e.kind==='shot').weapon,'arc');
  const previous=new Shift().export(),slots=new Map([[SLOT,previous]]);
  await saveShift({getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v)},run,()=>true);
  assert.equal(slots.get(BACKUP),previous);
  assert.equal((await Shift.restoreAsync(slots.get(SLOT))).export(),run.export());
  const data=JSON.parse(run.export());
  assert.equal(data.rules,'seclusion.shift.v3');
  for(const edited of [{...data.result,credits:99999},{...data.result,weapon:'nova'},{...data.result,parts:['pulse','title']}]){
    assert.throws(()=>Shift.restore(JSON.stringify({...data,result:edited})),/mismatch/);
  }
},10000);

test('Street brakes shorten the stop, armour halves damage and bodywork charges for an actual repair',()=>{
  const stock=firstFare(), saved=stock.export();
  const quick=Shift.restore(saved), protectedCab=Shift.restore(saved);
  assert.ok(quick.act('brakes'));
  assert.ok(protectedCab.act('armor'));
  reject(stock,'repair');
  const start=stock.state.vehicle.speed;
  assert.equal(quick.step(park).vehicle.speed,start-1.65);
  assert.equal(stock.step(park).vehicle.speed,start-1.1);
  const impact=until(stock,park,s=>s.vehicle.hull<100);
  const shielded=until(protectedCab,park,s=>s.tick===impact.tick);
  assert.equal(impact.vehicle.hull,92);
  assert.equal(shielded.vehicle.hull,96);
  assert.ok(stock.act('repair'));
  assert.equal(stock.state.vehicle.hull,100);
  assert.equal(stock.state.credits,impact.credits-60);
  reject(stock,'repair');
  assert.equal(Shift.restore(stock.export()).export(),stock.export());
},10000);

test('Firing attracts patrols for four seconds, then the alert clears without another shot',()=>{
  const run=Shift.night();
  const first=run.step(park);
  assert.equal(first.hotUntil,first.tick+240);
  const quiet={...park,fire:false};
  until(run,quiet,s=>s.tick===first.hotUntil);
  assert.equal(run.state.hotUntil,run.state.tick);
  assert.equal(run.state.shots,1);
  assert.equal(run.state.credits,0);
  assert.ok(run.step(park).hotUntil>first.hotUntil);
});

test('Emergency towing keeps purchased parts, cancels a ride and cannot be repeated for free repairs',()=>{
  const run=firstFare();
  assert.ok(run.act('arc'));
  const crash=until(run,park,s=>s.phase==='stranded',5000);
  assert.equal(crash.vehicle.hull,0);
  assert.ok(crash.effects.some(e=>e.kind==='blast' && e.model==='cab'));
  assert.throws(()=>run.step(go));
  reject(run,'repair');
  assert.ok(run.act('tow'));
  assert.equal(run.state.tick,crash.tick);
  assert.equal(run.state.credits,15);
  assert.equal(run.state.weapon,'arc');
  assert.equal(run.state.tows,1);
  assert.equal(run.state.vehicle.hull,100);
  reject(run,'tow');
  assert.equal(Shift.restore(run.export()).export(),run.export());
  const broke=Shift.night();
  until(broke,combat,s=>s.carrying);
  until(broke,park,s=>s.phase==='stranded',4000);
  assert.ok(broke.state.carrying && broke.act('tow'));
  assert.equal(broke.state.carrying,false);
  assert.equal(broke.state.credits,0);
  assert.equal(broke.state.fares,0);
},10000);

test('Invalid ledger, tow counter, corrupted offers and malformed transactions fail closed',()=>{
  const run=Shift.night();
  for(const change of [s=>s.tows=-1,s=>s.credits=200,s=>s.offers[1].price=-1,s=>s.offers[0].drop=999,s=>s.parts.push('armor')]){
    const s=structuredClone(run.state);
    change(s);
    assert.throws(()=>checkNight(s,run.world,null,null),/SHIFT-(METER|OFFERS)/);
  }
  const raw=run.export(), data=JSON.parse(raw);
  for(const commands of ['!','!?','!5','!1!1','!1!0'.repeat(MAX_ACTIONS/2+1)]){
    assert.throws(()=>Shift.restore(JSON.stringify({...data,commands})));
  }
  assert.throws(()=>Shift.restore(raw.padEnd(IMPORT_LIMIT+1)),/size exceeded/);
  assert.equal(run.export(),raw);
  assert.throws(()=>{run.state.offers[0].price=1;});
  assert.throws(()=>{run.state.parts.push('title');});
  reject(new Shift(),'arc');
});

test('1000 fare changes preserve the city, clock, equipment and cash, including across replay',()=>{
  const run=Shift.night(42),first=run.state;
  for(let i=0;i<1000;i++){
    assert.ok(run.act('fare'+(1+i%2)));
    assert.equal(run.state.credits,0);
    assert.equal(run.state.tick,0);
    assert.equal(run.state.offers,first.offers);
    assert.equal(run.state.parts,first.parts);
  }
  assert.equal(Shift.restore(run.export()).export(),run.export());
});

test('Restart restores the original city and edition, clears purchases, aim, history and the action budget',()=>{
  const run=firstFare();
  assert.ok(run.act('arc'));
  run.step({...combat,aim:8});
  for(const drive of [Shift.restore(run.export()),new Shift(0xffffffff)]){
    const world=drive.world, night=!!drive.state.offers;
    const initial=night?Shift.night(world.seed):new Shift(world.seed);
    drive.step({...combat,aim:-2});
    drive.restart();
    assert.equal(drive.world,world);
    assert.equal(drive.export(),initial.export());
    if(night){
      for(let i=0;i<MAX_ACTIONS;i++)assert.ok(drive.act('fare'+(1+i%2)));
      reject(drive,'roam');
      drive.restart();
      assert.ok(drive.act('roam'));
      drive.restart();
    }
    for(let i=0;i<40;i++)assert.deepEqual(drive.step(go),initial.step(go));
    assert.equal(drive.export(),initial.export());
  }
});

test('An open-ended drive visits three fare types, earns the cab and replays with purchased upgrades',()=>{
  const run=Shift.night(2096), seen=new Set(), bought=[];
  const goals=['arc','armor','motor','brakes','nova','title'];
  let bonus=0,topSpeed=0,novaFired=false;
  for(let n=0;n<54000;n++){
    if(run.state.phase==='stranded')assert.ok(run.act('tow'));
    const before=run.state;
    const {bearing}=directions(run.world,before);
    const turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const steer=Math.abs(turn)<.021?0:Math.sign(turn), brake=Math.abs(turn)>.15;
    const s=run.step({steer,brake,forward:brake?0:1,fire:!before.carrying||before.selected!==2});
    topSpeed=Math.max(topSpeed,s.vehicle.speed);
    if(s.weapon==='nova' && s.shots>before.shots){
      assert.equal(s.nextPulse-s.tick,24);
      novaFired=true;
    }
    if(s.fares===before.fares)continue;
    const q=quote(before,run.world);
    assert.equal(s.earned-before.earned,q.base+s.effects.at(-1).tip);
    seen.add(before.selected);
    if(before.selected===2)bonus+=s.effects.at(-1).tip;
    const id=goals[bought.length];
    if(id && run.act(id)){
      assert.equal(s.credits-run.state.credits,KITS[id].cost);
      bought.push(id);
    }
    if(run.state.parts.includes('title') && q.owner===50)break;
    assert.ok(run.act('fare'+s.fares%3) || run.state.selected===s.fares%3);
  }
  assert.deepEqual(bought,goals);
  assert.equal(topSpeed,50);
  assert.ok(novaFired);
  assert.equal(seen.size,3);
  assert.ok(bonus>=100 && run.state.fares>=7);
  assert.equal(actionCost(run.state,'tow'),0);
  assert.equal(quote(run.state,run.world).owner,50);
  assert.equal(Shift.restore(run.export()).export(),run.export());
},90000);
