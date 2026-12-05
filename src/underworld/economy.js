// SPDX-License-Identifier: Apache-2.0
import {GARAGE,PAD,PAD_EXIT} from '../air/scene.js';
export const ACTION=Object.freeze({collect:1,guild:2,syndicate:3,repairCar:4,repairAir:5,ammo:6,heal:7});
export const CAPACITY=e=>e.xp>=100?4:3;
export const rank=e=>1+Math.floor(e.xp/100);
export const initialEconomy=()=>({xp:0,factions:{guild:0,syndicate:0},salvage:{annex:'unavailable',survey:'unavailable'},earned:0,spent:0,ammoBought:0,repairs:0});
const near=(p,q,r)=>Math.hypot(p[0]-q[0],p[1]-q[1])<=r;
const cap=n=>Math.max(-10,Math.min(10,n));
export function advanceProgress(before,{mission,annex,aircraft,economy}){
 let e=economy;
 if(before.mission.status!=='delivered'&&mission.status==='delivered')e={...e,xp:e.xp+40,earned:e.earned+150,factions:{...e.factions,guild:cap(e.factions.guild+1)}};
 if(before.annex.status!=='returned'&&annex.status==='returned')e={...e,xp:e.xp+40,salvage:{...e.salvage,annex:'available'}};
 if(before.aircraft.mission!=='complete'&&aircraft.mission==='complete')e={...e,xp:e.xp+40,salvage:{...e.salvage,survey:'available'}};
 return e;
}
export function repairPrice(e,hull){return Math.max(0,100-hull)*(e.factions.guild>=3?1:2);}
export function transact(s,action,reachable,capacity=CAPACITY(s.economy)){
 let {vehicle,aircraft,inventory,credits,health,weapon,economy}=s;
 const result=notice=>({vehicle,aircraft,inventory,credits,health,weapon,economy,notice});
 if(s.mode!=='ground')return result('ground-required');
 const atGarage=reachable(s.position,GARAGE,2),atMarket=reachable(s.position,PAD_EXIT,2),atService=atGarage||atMarket;
 if(action===ACTION.collect){
  if(!atMarket)return result('market-required');
  const id=['annex','survey'].find(k=>economy.salvage[k]==='available');
  if(!id)return result('no-salvage');
  if(inventory.length>=capacity)return result('cargo-full');
  inventory=[...inventory,'scrap-'+id];economy={...economy,salvage:{...economy.salvage,[id]:'held'}};return result('salvaged');
 }
 if(action===ACTION.guild||action===ACTION.syndicate){
  if(!atMarket)return result('market-required');
  const id=['annex','survey'].find(k=>economy.salvage[k]==='held'&&inventory.includes('scrap-'+k));
  if(!id)return result('no-salvage');
  const buyer=action===ACTION.guild?'guild':'syndicate',rival=buyer==='guild'?'syndicate':'guild',price=buyer==='guild'?60:90;
  inventory=inventory.filter(k=>k!=='scrap-'+id);credits+=price;
  economy={...economy,xp:economy.xp+20,earned:economy.earned+price,salvage:{...economy.salvage,[id]:'sold'},factions:{...economy.factions,[buyer]:cap(economy.factions[buyer]+2),[rival]:cap(economy.factions[rival]-1)}};
  return result('sold-'+buyer);
 }
 if(!atService)return result('service-required');
 if(action===ACTION.repairCar||action===ACTION.repairAir){
  const car=action===ACTION.repairCar,asset=car?vehicle:aircraft,site=atGarage?GARAGE:PAD_EXIT;
  if((car?asset.driver!==null:asset.pilot!==null)||asset.speed!==0||!near(asset.position,site,car?6:3)||(!car&&!atMarket))return result('asset-unavailable');
  const price=repairPrice(economy,asset.hull);if(!price)return result('undamaged');if(credits<price)return result('insufficient');
  credits-=price;economy={...economy,spent:economy.spent+price,repairs:economy.repairs+1};
  if(car)vehicle={...vehicle,hull:100};else aircraft={...aircraft,hull:100};return result(car?'car-repaired':'air-repaired');
 }
 if(action===ACTION.ammo){
  if(weapon.reserve>(s.playability?90:18))return result('ammo-full');if(credits<24)return result('insufficient');
  credits-=24;weapon={...weapon,reserve:weapon.reserve+6};economy={...economy,spent:economy.spent+24,ammoBought:economy.ammoBought+6};return result('ammo-bought');
 }
 if(action===ACTION.heal){
  if(health===100)return result('healthy');if(credits<20)return result('insufficient');
  credits-=20;health=Math.min(100,health+25);economy={...economy,spent:economy.spent+20};return result('healed');
 }
 return result('unknown-action');
}
