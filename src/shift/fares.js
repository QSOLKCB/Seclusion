// SPDX-License-Identifier: Apache-2.0
import {invariant} from '../city/invariants.js';
import {districtAt} from './world.js';

export const KITS=Object.freeze({
  pulse:{name:'Pulse',cost:0,delay:9,damage:1,color:'#68f5e2',detail:'Standard issue · steady fire'},
  arc:{name:'Arc',cost:180,delay:5,damage:1,color:'#c794ff',detail:'Rapid fire · 12 bursts per second'},
  nova:{name:'Nova',cost:450,delay:24,damage:4,color:'#ff994b',detail:'Heavy burst · 4× damage, slow recharge'},
  comet:{name:'Comet',cost:950,delay:72,damage:4,color:'#a7ff57',detail:'Twin missile launcher · locks up to two clear hostiles · 1.2 s recharge'},
  brakes:{name:'Street brakes',cost:140,detail:'50% more braking power'},
  armor:{name:'Armour',cost:220,detail:'Halves fire and traffic damage, rounded up'},
  motor:{name:'Overdrive',cost:320,detail:'Faster starts · 180 km/h top speed'},
  repair:{name:'Bodywork',cost:60,detail:'Restore up to 50 hull'},
  title:{name:'Buy the cab',cost:1500,detail:'Own Cab 09 · free tows and +50 CR per fare'}
});
for(const item of Object.values(KITS))Object.freeze(item);
export const ACTIONS=Object.freeze(['fare0','fare1','fare2','release','pulse','arc','nova','brakes','armor','motor','repair','title','tow','roam','comet']);
const TIPS=[50,80,100];
const distance=(world,a,b)=>Math.hypot(...world.stops[a].position.map((v,i)=>v-world.stops[b].position[i]));
const district=(world,i)=>districtAt(world.stops[i].position);
const indexes=Array.from({length:32},(_,i)=>i);

// Seed independent of traffic and gunfire. Pick up close to the last drop,
// then choose among a local ride, a rush fare and a long quiet trip.
function dispatch(world,origin,round,lastRider=-1){
  let seed=(world.seed^Math.imul(round+1,0x9e3779b1)^origin)>>>0;
  function pick(list){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return list[Math.floor(seed*list.length/4294967296)];
  }
  const near=indexes.filter(i=>i!==origin).sort((a,b)=>distance(world,origin,a)-distance(world,origin,b));
  const pickups=[],drops=[];
  const available=near.filter(i=>(round!==0 || i!==0) && district(world,i)!==lastRider);
  for(let i=0;i<3;i++){
    const options=available.filter(p=>!pickups.some(q=>district(world,p)===district(world,q)));
    const pickup=round===0 && !i?0:!i?options[0]:pick(options.slice(0,i*3));
    pickups.push(pickup);
  }
  return Object.freeze(pickups.map((pickup,i)=>{
    const choices=indexes.filter(d=>!pickups.includes(d)&&!drops.includes(d))
      .sort((a,b)=>distance(world,pickup,a)-distance(world,pickup,b));
    const drop=round===0 && !i?1:pick(choices.slice([0,6,16][i],[6,16,26][i]));
    drops.push(drop);
    const meters=Math.round(distance(world,pickup,drop));
    const [x,z]=world.stops[pickup].position,[u,v]=world.stops[drop].position;
    return Object.freeze({pickup,drop,rider:district(world,pickup),meters,
      price:140+10*Math.round(meters/100),tip:TIPS[i],
      seconds:i===1?Math.ceil((Math.abs(u-x)+Math.abs(v-z))/25)+12:0});
  }));
}

export function startNight(world){
  return {offers:dispatch(world,1,0),selected:0,roaming:false,trip:null,visited:0,earned:0,spent:0,
    parts:Object.freeze(['pulse']),weapon:'pulse',tows:0,charges:0,hotUntil:0};
}

export function quote(s,world,i=s.selected){
  const a=s.offers[i],bit=1<<district(world,a.drop);
  const discovery=(s.visited&bit)?0:40;
  const owner=s.parts.includes('title')?50:0;
  const trip=s.carrying && i===s.selected?s.trip:null;
  const left=a.seconds*60-(trip?s.tick-trip.tick:0);
  const ok=!trip || (i===0?s.vehicle.hull===trip.hull:i===1?left>=0:s.shots===trip.shots);
  const task=['No damage',Math.max(0,Math.ceil(left/60))+' s left','No firing'][i];
  return {base:a.price+discovery+owner,discovery,owner,tip:ok?a.tip:0,task,bit};
}

export function meter(s,world) {
  if(s.roaming)return;
  const stop=world.stops[s.target].position,p=s.vehicle.position;
  if(Math.hypot(p[0]-stop[0],p[1]-stop[1])>15 || !world.clearGround(p,stop,0))return;
  if(!s.carrying){
    s.carrying=true;
    s.trip=Object.freeze({tick:s.tick,hull:s.vehicle.hull,shots:s.shots});
    s.target=s.offers[s.selected].drop;
    s.effects.push({kind:'pickup',position:stop,tick:s.tick});
    return;
  }
  const {base,tip,bit}=quote(s,world);
  const total=base+tip;
  s.effects.push({kind:'delivery',position:stop,tick:s.tick,total,tip,hull:s.vehicle.hull});
  s.earned+=total;s.credits+=total;s.visited|=bit;s.fares++;
  s.vehicle.hull=Math.min(100,s.vehicle.hull+25);
  s.offers=dispatch(world,s.target,s.fares,s.offers[s.selected].rider);
  s.selected=0;s.carrying=false;s.trip=null;
  s.target=s.offers[0].pickup;
}

export function actionCost(s,id){
  if(id==='tow')return s.parts.includes('title')?0:Math.min(75,s.credits);
  return s.parts.includes(id)?0:KITS[id]?.cost??0;
}

export function rejection(s,id){
  if(!s.offers || !ACTIONS.includes(id))return 'Unknown service';
  if(id==='comet' && !s.afterglow)return 'Unknown service';
  if(id==='comet' && s.fares<5)return 'Unlock at 5 fares · '+s.fares+'/5';
  if(id==='tow')return s.phase==='stranded'?'':'Cab is not stranded';
  if(s.phase!=='running')return 'Shift unavailable';
  if(id==='roam')return s.carrying?'Passenger aboard':s.roaming?'Off duty':'';
  if(id==='release')return s.carrying?'':'No passenger';
  if(id.startsWith('fare'))return s.carrying?'Passenger aboard':!s.roaming && s.selected===Number(id.at(-1))?'Tracking':'';
  if(s.weapon===id)return 'Equipped';
  if(s.parts.includes(id))return KITS[id].delay?'':'Installed';
  if(s.carrying)return 'Drop off first';
  if(id==='repair' && s.vehicle.hull===100)return 'Full hull';
  const short=actionCost(s,id)-s.credits;
  return short>0?'Need '+short+' CR':'';
}

// A stop at dispatch or in the garage is a recorded transaction. No tick,
// traffic update, cooldown reset or fare settlement can occur here.
export function transact(previous,id){
  if(rejection(previous,id))return null;
  const cost=actionCost(previous,id);
  const s={...previous,vehicle:{...previous.vehicle},credits:previous.credits-cost,spent:previous.spent+cost};
  if(id==='roam')s.roaming=true;
  else if(id.startsWith('fare')){
    s.roaming=false;
    s.selected=Number(id.at(-1));
    s.target=s.offers[s.selected].pickup;
  }else if(id==='release'||id==='tow'){
    s.carrying=false;s.trip=null;s.target=s.offers[s.selected].pickup;
    if(id==='release')s.roaming=true;
    if(id==='tow'){
      s.vehicle.hull=100;s.phase='running';s.vulnerable=null;s.hotUntil=0;s.tows++;
      s.charges+=cost;
      s.effects=[];
    }
  }else if(id==='repair'){
    s.charges+=cost;
    s.vehicle.hull=Math.min(100,s.vehicle.hull+50);
  }else{
    if(!s.parts.includes(id))s.parts=Object.freeze([...s.parts,id]);
    if(KITS[id].delay)s.weapon=id;
  }
  return s;
}

// Offers are frozen at construction and checked whenever a new set is
// published. Their scalar fields cannot change on subsequent driving ticks.
function checkOffers(offers,world){
  invariant(offers.length===3 && new Set(offers.flatMap(a=>[a.pickup,a.drop])).size===6 &&
    new Set(offers.map(a=>a.rider)).size===3 && offers.every((a,i)=>{
      if(!Number.isInteger(a.pickup) || !world.stops[a.pickup] ||
        !Number.isInteger(a.drop) || !world.stops[a.drop])return false;
      const [x,z]=world.stops[a.pickup].position,[u,v]=world.stops[a.drop].position;
      return a.rider===district(world,a.pickup) && a.meters===Math.round(Math.hypot(x-u,z-v)) &&
        a.price===140+10*Math.round(a.meters/100) && a.tip===TIPS[i] &&
        a.seconds===(i===1?Math.ceil((Math.abs(u-x)+Math.abs(v-z))/25)+12:0);
    }),'SHIFT-OFFERS','Invalid rider, destination or quote');
}

export function checkNight(s,world,previous,action){
  if(s.offers!==previous?.offers)checkOffers(s.offers,world);
  invariant(!s.parts.includes('comet') || (s.afterglow===true && s.fares>=5),
    'SHIFT-COMET','Launcher requires five deliveries in Afterglow');
  const offer=s.offers[s.selected];
  const pay=previous && !action && previous.carrying && !s.carrying;
  let delta=0;
  if(pay){
    const e=s.effects.at(-1);
    const ride=quote({...previous,tick:s.tick,shots:s.shots,vehicle:{hull:e.hull}},world);
    delta=ride.base+ride.tip;
    invariant(e.kind==='delivery' && e.tick===s.tick && e.tip===ride.tip && e.total===delta &&
      s.visited===(previous.visited|ride.bit) && s.vehicle.hull===Math.min(100,e.hull+25),
      'SHIFT-PAYOUT','Incorrect fare receipt');
  }
  const spent=s.parts.reduce((sum,id)=>sum+KITS[id].cost,s.charges);
  invariant(s.offers.length===3 && offer && s.tows===(previous?.tows??0)+Number(action==='tow') &&
    Number.isInteger(s.hotUntil) && s.hotUntil>=0 && s.hotUntil<=s.tick+240 && s.carrying===!!s.trip && !(s.carrying && s.roaming) &&
    s.target===(s.carrying?offer.drop:offer.pickup) && !!world.stops[s.target] &&
    Number.isSafeInteger(s.credits) && s.credits>=0 && s.spent===spent &&
    s.credits===s.earned-s.spent && s.hits<=s.shots && s.parts.includes(s.weapon) &&
    KITS[s.weapon].delay>0 && new Set(s.parts).size===s.parts.length &&
    (!previous || (pay || s.offers===previous.offers) && s.fares===previous.fares+Number(pay) &&
      s.earned===previous.earned+delta && (pay || s.visited===previous.visited) &&
      s.spent===previous.spent+(action?actionCost(previous,action):0)),
    'SHIFT-METER','Invalid fare, balance or equipment');
}
