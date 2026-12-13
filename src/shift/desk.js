// SPDX-License-Identifier: Apache-2.0
import {RIDERS,drawPortrait} from './riders.js';
import {KITS,actionCost,quote,rejection} from './fares.js';
import {DISTRICTS,districtAt} from './world.js';

const $=id=>document.getElementById(id);
const title=['Local','Express','Quiet'];
const km=m=>m<1000?m+' m':(m/1000).toFixed(1)+' km';
function node(tag,text){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  return el;
}
function button(id){
  const el=node('button');
  el.dataset.service=id;
  return el;
}
function tipText(s,i,cost){
  const task=i===1 && !s.carrying?s.offers[i].seconds+' s':cost.task;
  return cost.tip?task+' +'+cost.tip:'Tip lost · fare safe';
}

export function radio(s,world){
  $('radio').hidden=!s.offers;
  if(!s.offers)return;
  const offer=s.offers[s.selected], rider=RIDERS[offer.rider], cost=quote(s,world);
  const face=$('face');
  face.hidden=s.roaming;
  if(!s.roaming && face.dataset.rider!==String(offer.rider)){
    drawPortrait(face,offer.rider);
    face.dataset.rider=offer.rider;
  }
  $('ride-type').textContent=s.roaming?'Off duty':(s.carrying?'On board':'B Fares')+' · '+cost.base+' CR';
  $('heat').hidden=s.hotUntil<=s.tick;
  $('heat-time').textContent=Math.ceil((s.hotUntil-s.tick)/60)+' s';
  $('passenger').textContent=s.roaming?'Find a passenger':rider.name;
  $('tip').textContent=s.roaming?'B · View fares':tipText(s,s.selected,cost);
  $('cycle').textContent=KITS[s.weapon].name+'  ›';
  $('cycle').style.color=KITS[s.weapon].color;
}

function rideRow(s,world,i){
  const offer=s.offers[i],rider=RIDERS[offer.rider],cost=quote(s,world,i);
  const pick=world.stops[offer.pickup],drop=world.stops[offer.drop];
  const row=button('fare'+i),face=node('canvas'),body=node('div'),pay=node('div');
  drawPortrait(face,offer.rider);
  const distance=Math.round(Math.hypot(...pick.position.map((v,j)=>v-s.vehicle.position[j])));
  const selected=i===s.selected && !s.roaming;
  row.setAttribute('aria-pressed',String(selected));
  const tag=s.carrying?'On board':selected?'Tracking':km(distance)+' away';
  body.append(node('small',tag+' · '+rider.job),node('b',rider.name),
    node('span',pick.name+' → '+drop.name),
    node('small',DISTRICTS[districtAt(drop.position)]+' · '+km(offer.meters)+(cost.discovery?' · New +40':'')));
  pay.append(node('small',title[i]),node('b',cost.base+' CR'),node('span',tipText(s,i,cost)));
  row.append(face,body,pay);
  return row;
}

function kitRow(s,id){
  const k=KITS[id], row=button(id), why=rejection(s,id);
  const price=actionCost(s,id);
  row.disabled=!!why;
  const cost=node('strong',price?price+' CR':why||'Equip');
  row.append(node('b',k.name),cost,node('span',k.detail));
  if(why && price)row.append(node('small',why));
  if(k.delay)row.style.setProperty('--accent',k.color);
  if(id===s.weapon || s.parts.includes(id))row.classList.add('owned');
  return row;
}

// Rebuild only when the paused player changes tab or commits a transaction.
export function showDesk(s,world,tab,message=''){
  const shopping=tab==='garage';
  $('wallet').textContent=s.credits+' CR';
  $('fares-tab').setAttribute('aria-pressed',String(!shopping));
  $('garage-tab').setAttribute('aria-pressed',String(shopping));
  $('receipt').textContent=message;
  $('parts').hidden=!shopping;
  $('offers').hidden=shopping;
  if(shopping){
    $('brief').textContent=s.carrying?'Switch owned weapons now. Finish the ride before buying.':
      'Spend fare money between rides. Purchases last for this shift.';
    $('parts').replaceChildren(...Object.keys(KITS).map(id=>kitRow(s,id)));
  }else{
    const rows=s.carrying?[s.selected]:[0,1,2];
    $('brief').textContent=s.carrying?'“'+RIDERS[s.offers[s.selected].rider].line+'”':
      'Cross the gold ring to board. Drop off in teal. Fares include 40 CR for a new district. Tips are extra.';
    const opt=button(s.carrying?'release':'roam');
    opt.textContent=s.carrying?'End ride without pay':s.roaming?'Off duty':'Go off duty · free drive';
    opt.disabled=s.roaming;
    $('offers').replaceChildren(...rows.map(i=>rideRow(s,world,i)),opt);
  }
}
