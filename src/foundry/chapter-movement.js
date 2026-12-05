// SPDX-License-Identifier: Apache-2.0
import {stepRoad} from '../city/road.js';
import {AIR_RADIUS,canLaunch,canLand,landAircraft,flightStep} from '../city/flight.js';
import {CAR_RADIUS,FOOT_RADIUS} from '../city/spatial.js';
import {FREE_CITY_MATH as math} from '../free-city/math.js';

export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const radius=kind=>kind==='road'?CAR_RADIUS:AIR_RADIUS;
const parked=(s,kind)=>({position:s[kind].position,radius:radius(kind)});
const other=kind=>kind==='road'?'air':'road';

export function atSite(compiled,s,site,r=2){
 if(!site)return false;
 const depot=site.kind==='garage'?'road':site.kind==='pad'?'air':null;
 if(distance(s.position,site.position)>(depot&&s.mode==='ground'?3.5:r))return false;
 const obstacles=['road','air'].filter(kind=>s.mode!==kind&&!(depot===kind&&distance(s[kind].position,site.position)<.001));
 return compiled.geometry.clearGround(s.position,site.position,0,obstacles.map(kind=>parked(s,kind)));
}

function exitPosition(s,kind,geometry){
 const v=s[kind],obstacles=[parked(s,other(kind))],occupied=[...obstacles,parked(s,kind)];
 const delta=radius(kind)+FOOT_RADIUS+.3;
 for(const [x,z] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]){
  const p=math.point([v.position[0]+x,v.position[1]+z]);
  if(geometry.clearGround(v.position,p,FOOT_RADIUS,obstacles)&&geometry.clearGround(p,p,FOOT_RADIUS,occupied))return p;
 }
 return null;
}

export function transfer(s,compiled,layout,preferred){
 const geo=compiled.geometry;
 if(s.mode!=='ground'){
  const kind=s.mode,v=s[kind];
  if(v.speed!==0)return {...s,notice:'Stop before disembarking.'};
  if(kind==='air'&&!canLand(v,s.road.position,compiled.world,layout))return {...s,notice:'Return to the pad and descend before landing.'};
  const vehicle=kind==='air'?{...landAircraft(v,layout),yaw:layout.yaw}:{...v,driver:null};
  const next={...s,[kind]:vehicle},position=exitPosition(next,kind,geo);
  if(!position)return {...s,notice:'Exit obstructed.'};
  return {...next,position,mode:'ground',yaw:vehicle.yaw,pitch:0,notice:'On foot.'};
 }
 const kinds=preferred?[preferred]:['road','air'].sort((a,b)=>distance(s.position,s[a].position)-distance(s.position,s[b].position));
 for(const kind of kinds){
  const v=s[kind];
  if(v.hull===0||distance(s.position,v.position)>3.5||
   !geo.clearGround(s.position,v.position,FOOT_RADIUS,[parked(s,other(kind))]))continue;
  if(kind==='air'&&!canLaunch(v,s.road.position,compiled.world,layout))continue;
  const key=kind==='road'?'driver':'pilot';
  return {...s,mode:kind,position:v.position,yaw:v.yaw,pitch:0,[kind]:{...v,[key]:'courier'},notice:kind==='road'?'Driving.':'Airborne.'};
 }
 return {...s,notice:'Nothing within reach.'};
}

export function move(s,c,compiled,layout,profiles){
 const [side,forward,turn,look,,brake,,,lift]=c;
 const pitch=math.angle(clamp(s.pitch+look*.004,-1.35,1.35));
 if(s.mode==='ground'){
  const yaw=turn?math.wrap(s.yaw+turn*.004):s.yaw;
  if(!side&&!forward)return {...s,yaw,pitch};
  const d=4.5/60/Math.hypot(side,forward),cos=Math.cos(yaw),sin=Math.sin(yaw);
  const [x,z]=math.point([s.position[0]+(side*cos-forward*sin)*d,s.position[1]+(-side*sin-forward*cos)*d]);
  const occupied=[parked(s,'road'),parked(s,'air')];
  const p=[[x,z],[x,s.position[1]],[s.position[0],z]].find(to=>compiled.geometry.clearGround(s.position,to,FOOT_RADIUS,occupied));
  return {...s,position:p??s.position,yaw,pitch};
 }
 const steer=clamp(side-(s.mounted?0:turn/8),-1,1);
 if(s.mode==='road'){
  const clear=(a,b)=>compiled.geometry.onRoad(b)&&compiled.geometry.clearGround(a,b,CAR_RADIUS,[parked(s,'air')]);
  const {vehicle:road,notice}=stepRoad(s.road,{forward,steer,brake},clear,math,profiles.road);
  return {...s,road,position:road.position,yaw:road.yaw,pitch:0,notice};
 }
 const {aircraft:air,notice}=flightStep(s.air,{forward,steer,lift,brake},s.road.position,compiled.world,math,profiles.air,layout);
 return {...s,air,position:air.position,yaw:air.yaw,pitch,notice};
}
