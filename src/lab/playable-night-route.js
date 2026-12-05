// SPDX-License-Identifier: Apache-2.0
// Current v10 command driver. Historical long-night-route.js remains unchanged.
import {chapterWalk,chapterBoard} from './chapter-fixtures.js';
import {CAR_RADIUS,FOOT_RADIUS} from '../city/spatial.js';
import {AIR_RADIUS,PAD_HEIGHT} from '../city/flight.js';
import {distance,atSite} from '../foundry/chapter-movement.js';

const command=changes=>Object.assign(Array(10).fill(0),changes);
const use=command({4:1}),brake=command({5:1}),idle=command({});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const quant=n=>Math.min(127,Math.max(-127,Math.round(n)));
const heading=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1]);
function until(run,condition,controller,limit=1900){
 for(let i=0;i<limit&&!condition(run.state);i++){
  if(run.state.phase!=='running')break;
  run.step(controller(run.state));
 }
 if(!condition(run.state))throw Error('Route stopped at '+run.state.node+' '+run.state.phase+' '+JSON.stringify(run.state.position));
}
function roadLeg(run,dest){
 until(run,s=>distance(s.position,dest)<.65,s=>{
  const angle=wrap(heading(s.position,dest)-s.yaw),distanceLeft=distance(s.position,dest);
  // A low-speed steering arc stays within the six-metre loading lanes.
  const speed=Math.abs(angle)>.22?.8:Math.min(8,distanceLeft*2.3);
  return command({1:1,5:s.road.speed>speed?1:0,0:Math.abs(angle)<.015?0:-Math.sign(angle)});
 });
 until(run,s=>s.road.speed===0,()=>brake);
}
function chapterFly(run,target,altitude){
 until(run,s=>Math.abs(s.air.altitude-altitude)<.15,s=>command({8:Math.sign(altitude-s.air.altitude)}),3600);
 until(run,s=>distance(s.position,target)<.7,s=>{
  const angle=wrap(heading(s.position,target)-s.yaw);
  return command({1:Math.abs(angle)<.1?1:0,5:Math.abs(angle)>.35||s.air.speed>distance(s.position,target)*2.5?1:0,0:Math.abs(angle)<.018?0:-Math.sign(angle)});
 },3600);
 until(run,s=>s.air.speed===0,()=>brake);
}
function chapterDismount(run){
 if(run.state.mode==='air'){
  const pad=Object.values(run.compiled.sites).find(s=>s.kind==='pad');
  chapterFly(run,pad.position,run.state.air.altitude);
  until(run,s=>s.air.altitude<=PAD_HEIGHT+.1,()=>command({8:-1}));
 }
 run.step(use);if(run.state.mode!=='ground')throw Error('Could not disembark '+run.state.notice);
}
function drive(run,dest) {
 const a=run.state.position,{geometry}=run.compiled,air=[{position:run.state.air.position,radius:AIR_RADIUS}];
 const legal=(p,q)=>{
  if(!geometry.clearGround(p,q,CAR_RADIUS,air))return false;
  const count=Math.ceil(distance(p,q)*2);
  for(let i=0;i<=count;i++){const t=i/Math.max(count,1);if(!geometry.onRoad([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]))return false;}
  return true;
 };
 if(!legal(a,dest)){
  const via=[[a[0],dest[1]],[dest[0],a[1]]].find(p=>legal(a,p)&&legal(p,dest));
  if(!via)throw Error('No clear loading lane to '+dest);
  roadLeg(run,via);
 }
 roadLeg(run,dest);
}
function approach(run,site){
 const [x,z]=site.position,occupied=[{position:run.state.road.position,radius:CAR_RADIUS},{position:run.state.air.position,radius:AIR_RADIUS}];
 const opts=[[0,0],[1.1,0],[-1.1,0],[0,1.1],[0,-1.1],[1.1,1.1],[1.1,-1.1],[-1.1,1.1],[-1.1,-1.1]];
 for(const [dx,dz] of opts){
  const p=[x+dx,z+dz],geo=run.compiled.geometry;
  if(!geo.clearGround(p,p,FOOT_RADIUS+.02,occupied)||!atSite(run.compiled,{...run.state,position:p},site,1.8))continue;
  chapterWalk(run,p,.16);return;
 }
 throw Error('No safe adjacent interaction at '+site.id);
}
function opponent(run,node,observe){
 const site=run.target,air=run.state.actor.kind==='interceptor';
 if(air){if(run.state.mode!=='air')chapterBoard(run,'air');chapterFly(run,[site.position[0],site.position[1]+5],8);}
 else{
  if(run.state.mode!=='ground')chapterDismount(run);
  const [x,z]=site.position;
  const parked=[{position:run.state.road.position,radius:CAR_RADIUS},{position:run.state.air.position,radius:AIR_RADIUS}];
  const p=[[0,4],[4,0],[-4,0],[0,-4],[0,3],[3,0],[-3,0],[0,-3]].map(([dx,dz])=>[x+dx,z+dz])
   .find(p=>run.compiled.geometry.clearGround(p,p,FOOT_RADIUS+.03,parked)&&run.compiled.geometry.clearGround(p,site.position,.05,parked));
  if(!p)throw Error('No unobstructed encounter approach');
  chapterWalk(run,p,.15);
 }
 let seen=false;
 until(run,s=>s.node!==node.id,s=>{
  const mount=s.mode!=='ground'?s.mounted[s.mode]:null,w=mount??s.weapon;
  const [x,y,z]=s.actor.position,dx=x-s.position[0],dz=z-s.position[1],angle=wrap(Math.atan2(-dx,-dz)-s.yaw-(mount?.yaw??0));
  const pitch=Math.atan2(y-(air?s.air.altitude:1.59),Math.hypot(dx,dz))-(mount?.pitch??s.pitch);
  const aligned=Math.abs(angle)<.065&&Math.abs(pitch)<.06;
  if(aligned&&!seen){observe(node,run,'engaged');seen=true;}
  return command({2:quant(angle/.004),3:quant(pitch/.004),6:aligned&&w.mag?1:0,7:w.mag?0:1,5:1});
 },450);
}

export function finishPlayableNightOperation(run,faction=run.initialFaction,observe=()=>{}){
 for(let n=0;run.state.phase==='running'&&n<=64;n++){
  const node=run.compiled.nodes[run.state.node],target=run.target;observe(node,run,'objective');
  if(node.op==='branch')run.step(idle);
  else if(node.op==='defeat')opponent(run,node,observe);
  else if(node.op==='enter'){
   if(run.state.mode!=='ground')chapterDismount(run);chapterBoard(run,node.mode);
  }else if(node.op==='air-waypoint'||node.op==='reach'&&node.mode==='air'){
   if(run.state.mode!=='air')chapterBoard(run,'air');chapterFly(run,target.position,target.altitude);
  }else if(node.op==='reach'&&node.mode==='road'){
   if(run.state.mode!=='road')chapterBoard(run,'road');drive(run,target.position);
  }else{
   if(run.state.mode!=='ground')chapterDismount(run);
   approach(run,target);
   if(run.state.node===node.id)run.step(node.op==='choice'?command({9:faction==='guild'?13:14}):use);
  }
  if(run.state.node===node.id&&run.state.phase!=='clear')throw Error('Objective blocked: '+node.id+' · '+run.state.notice);
 }
 if(run.state.phase!=='clear')throw Error('Linked operation did not clear');
 return run;
}
