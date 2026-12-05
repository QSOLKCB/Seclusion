// SPDX-License-Identifier: Apache-2.0
// Route through public fixed-tick commands. Read-only world observations are
// used to choose an input; every handoff, pickup, hit and reward occurs in play.
import {starterChapter} from '../foundry/chapter.js';
import {ChapterRun} from '../foundry/chapter-run.js';
import {AIR_RADIUS, PAD_HEIGHT} from '../city/flight.js';
import {FOOT_RADIUS,CAR_RADIUS} from '../city/spatial.js';
import {distance} from '../foundry/chapter-movement.js';

const row=(changes={})=>Object.assign(Array(10).fill(0),changes);
const idle=row(),use=row({4:1}),brake=row({5:1});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function requireState(ok,message){if(!ok)throw Error(message);}
function bounded(run,until,command,limit=3600){
 for(let i=0;i<limit&&!until(run.state);i++)run.step(typeof command==='function'?command(run.state):command);
 requireState(until(run.state),'Route budget at '+run.state.node+' '+JSON.stringify(run.state.position));
}
const yawTo=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1]);
function footLeg(run,target,tolerance=.12){
 bounded(run,s=>distance(s.position,target)<=tolerance,s=>{
  const angle=wrap(yawTo(s.position,target)-s.yaw);
  return row({1:Math.abs(angle)<.12?1:0,2:Math.max(-127,Math.min(127,Math.round(angle/.004)))});
 });
}
export function chapterWalk(run,target,tolerance=.22){
 requireState(run.state.mode==='ground','Walk while on foot');
 const {geometry}=run.compiled;
 const parked=[{position:run.state.road.position,radius:CAR_RADIUS},{position:run.state.air.position,radius:AIR_RADIUS}];
 const clear=(a,b)=>geometry.clearGround(a,b,FOOT_RADIUS+.02,parked);
 if(clear(run.state.position,target)){footLeg(run,target,tolerance);return;}
 const grid=run.chapter.city.grid,points=[],prior=[],cell=(x,z)=>z*grid.width+x;
 for(let z=0;z<grid.height;z++)for(let x=0;x<grid.width;x++)points.push([2*x+1,2*z+1]);
 let queue=points.map((p,i)=>i).filter(i=>distance(points[i],run.state.position)<5&&clear(run.state.position,points[i]));
 for(const i of queue)prior[i]=-1;
 for(let i=0;i<queue.length;i++){
  const current=queue[i],p=points[current];
  if(clear(p,target)){
   const path=[];for(let n=current;n!==-1;n=prior[n])path.unshift(points[n]);
   for(const point of path)footLeg(run,point,.08);
   footLeg(run,target,tolerance);return;
  }
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const x=current%grid.width+dx,z=Math.floor(current/grid.width)+dz,n=cell(x,z);
   if(x<0||z<0||x>=grid.width||z>=grid.height||prior[n]!==undefined||!clear(p,points[n]))continue;
   prior[n]=current;queue.push(n);
  }
 }
 throw Error('No foot approach to '+target+' from '+run.state.position);
}
export function chapterBoard(run,kind){
 const target=run.state[kind].position,delta=kind==='road'?2.8:2.2;
 const approaches=[[delta,0],[-delta,0],[0,delta],[0,-delta]].map(([x,z])=>[target[0]+x,target[1]+z]);
 const parked=[{position:run.state.road.position,radius:CAR_RADIUS},{position:run.state.air.position,radius:AIR_RADIUS}];
 for(const point of approaches.sort((a,b)=>distance(a,run.state.position)-distance(b,run.state.position))){
  if(!run.compiled.geometry.clearGround(point,point,FOOT_RADIUS,parked))continue;
  chapterWalk(run,point);run.step(use);
  requireState(run.state.mode===kind,'Boarded wrong machine at '+point);return;
 }
 throw Error('No available approach at '+target);
}
export function chapterDrive(run,target){
 bounded(run,s=>distance(s.position,target)<1.1,s=>{
  const bearing=wrap(yawTo(s.position,target)-s.yaw);
  const reverse=Math.abs(bearing)>2.2;
  const angle=reverse?wrap(bearing+Math.PI):bearing;
  return row({1:reverse?-1:1,2:Math.abs(angle)<.022?0:Math.sign(angle)*(reverse?-8:8)});
 });
 bounded(run,s=>s.road.speed===0,brake);
}
export function chapterFly(run,target,altitude){
 bounded(run,s=>Math.abs(s.air.altitude-altitude)<.15,s=>row({8:Math.sign(altitude-s.air.altitude)}));
 bounded(run,s=>distance(s.position,target)<.7,s=>{
  const angle=wrap(yawTo(s.position,target)-s.yaw);
  return row({1:Math.abs(angle)<.1?1:0,5:Math.abs(angle)>.35||s.air.speed>distance(s.position,target)*2.5?1:0,2:Math.abs(angle)<.018?0:Math.sign(angle)*8});
 });
 bounded(run,s=>s.air.speed===0,brake);
}
export function chapterDismount(run){
 if(run.state.mode==='air'){
  const pad=Object.values(run.compiled.sites).find(s=>s.kind==='pad');
  chapterFly(run,pad.position,run.state.air.altitude);
  bounded(run,s=>s.air.altitude<=PAD_HEIGHT+.1,row({8:-1}));
 }
 run.step(use);requireState(run.state.mode==='ground','Could not disembark '+run.state.notice);
}
export function finishChapter(run,decision='guild',observe=()=>{}){
 for(let transitions=0;run.state.phase==='running'&&transitions<=64;transitions++){
  const node=run.compiled.nodes[run.state.node],site=run.target;
  if(node.op==='branch')run.step(idle);
  else if(node.op==='enter'){
   if(run.state.mode!=='ground')chapterDismount(run);
   chapterBoard(run,node.mode);
  }else if(node.op==='air-waypoint'||node.op==='reach'&&node.mode==='air'){
   if(run.state.mode!=='air')chapterBoard(run,'air');
   chapterFly(run,site.position,site.altitude);
  }else if(node.op==='reach'&&node.mode==='road'){
   if(run.state.mode!=='road')chapterBoard(run,'road');
   chapterDrive(run,site.position);
   // Leave the car clear of adjacent mission terminals and pedestrian entrances.
   const road=run.state.road,park=[road.position[0]-Math.sin(road.yaw)*5,road.position[1]-Math.cos(road.yaw)*5];
   if(run.compiled.geometry.onRoad(park)&&run.compiled.geometry.clearGround(road.position,park,CAR_RADIUS,[{position:run.state.air.position,radius:AIR_RADIUS}]))chapterDrive(run,park);
  }else{
   if(run.state.mode!=='ground')chapterDismount(run);
   if(node.op==='defeat'){
    const [x,z]=site.position;chapterWalk(run,[x,z+3]);
    bounded(run,s=>Math.abs(wrap(yawTo(s.position,site.position)-s.yaw))<.008,s=>row({2:Math.max(-127,Math.min(127,Math.round(wrap(yawTo(s.position,site.position)-s.yaw)/.004)))}));
    bounded(run,s=>s.node!==node.id,s=>s.weapon.mag?row({6:1}):row({7:1}),300);
   }else{
    const [x,z]=site.position, obstacles=[{position:run.state.road.position,radius:CAR_RADIUS},{position:run.state.air.position,radius:AIR_RADIUS}];
    const target=[[0,0],[1.25,0],[-1.25,0],[0,1.25],[0,-1.25]].map(([dx,dz])=>[x+dx,z+dz]).find(p=>run.compiled.geometry.clearGround(p,p,FOOT_RADIUS+.02,obstacles));
    requireState(target,'Site obstructed by parked machine: '+site.id);
    chapterWalk(run,target,.2);
    if(run.state.node===node.id)run.step(node.op==='choice'?row({9:decision==='guild'?13:14}):use);
   }
  }
  requireState(run.state.node!==node.id||run.state.phase==='clear','Objective did not advance at '+node.id+' '+run.state.notice);
  observe(node,run);
 }
 requireState(run.state.phase==='clear','Run did not complete');return run;
}
export const playStarter=(decision='guild',faction='neutral')=>finishChapter(new ChapterRun(starterChapter(),faction),decision);
