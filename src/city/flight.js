// SPDX-License-Identifier: Apache-2.0
import {clamp} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {world,PAD,SURVEY} from './scene.js';
export const AIR_RADIUS=1.45, AIR_HALF_HEIGHT=.55, PAD_HEIGHT=1.2, AIR_CEILING=32;
export const AIR_BOUNDS=Object.freeze([-64,-72,64,64]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function initialAircraft(layout=null){return {id:'vtol-09',position:[...(layout?.pad??PAD)],altitude:PAD_HEIGHT,yaw:0,speed:0,hull:100,pilot:null,mission:'ready'};}
// Conservative swept center against a Minkowski-expanded 3D box. Contact inclusive.
function hits(a,b,min,max){
 let lo=0,hi=1;
 for(let i=0;i<3;i++){
  const pad=i===1?AIR_HALF_HEIGHT:AIR_RADIUS,d=b[i]-a[i],l=min[i]-pad,h=max[i]+pad;
  if(d===0){if(a[i]<l||a[i]>h)return false;continue;}
  const t0=(l-a[i])/d,t1=(h-a[i])/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)return false;
 }return true;
}
export function airClear(a,b,car,geometry=world){
 const inside=p=>p.every(Number.isFinite)&&p[0]>AIR_BOUNDS[0]+AIR_RADIUS&&p[0]<AIR_BOUNDS[2]-AIR_RADIUS&&p[2]>AIR_BOUNDS[1]+AIR_RADIUS&&p[2]<AIR_BOUNDS[3]-AIR_RADIUS&&p[1]>=PAD_HEIGHT&&p[1]<=AIR_CEILING;
 return inside(a)&&inside(b)&&!geometry.boxes.some(q=>hits(a,b,q.min,q.max))&&!hits(a,b,[car[0]-2,0,car[1]-2],[car[0]+2,1.47,car[1]+2]);
}
const pose=a=>[a.position[0],a.altitude,a.position[1]];
// Authored districts supply a validated landing pad, an optional survey and
// the same swept-volume predicate used to admit routes in their district.
function clearFlight(from,to,car,geometry,layout){
 return layout?layout.clearAir(from,to,car):airClear(from,to,car,geometry);
}
export function canLaunch(a,car,geometry=world,layout=null){
 const pad=layout?.pad??PAD;
 return a.pilot===null&&a.hull>0&&a.speed===0&&a.altitude===PAD_HEIGHT&&distance(a.position,pad)===0&&clearFlight(pose(a),pose(a),car,geometry,layout);
}
export function canLand(a,car,geometry=world,layout=null){
 const pad=layout?.pad??PAD,dest=[pad[0],PAD_HEIGHT,pad[1]];
 return a.pilot!==null&&a.speed===0&&distance(a.position,pad)<=1&&a.altitude<=1.6&&clearFlight(pose(a),dest,car,geometry,layout);
}
export function flightStep(a,{forward,steer,lift,brake},car,geometry=world,math=null,profile=null,layout=null){
 const yaw=steer?(math?math.wrap(a.yaw-steer*(profile?.turn??.035)):wrap(a.yaw-steer*(profile?.turn??.035))):a.yaw;
 let speed=a.speed;
 if(brake)speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(profile?.braking??1));
 else if(forward)speed=clamp(speed+forward*(profile?.acceleration??.3),-8,profile?.maxSpeed??18);
 else speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-.25);
 if(math)speed=math.scalar(speed);
 const rawAltitude=clamp(a.altitude+lift*(profile?.lift??8)/60,PAD_HEIGHT,layout?.ceiling??AIR_CEILING),altitude=math?math.scalar(rawAltitude):rawAltitude;
 const rawPosition=[a.position[0]-Math.sin(yaw)*speed/60,a.position[1]-Math.cos(yaw)*speed/60],position=math?math.point(rawPosition):rawPosition;
 const from=pose(a),to=[position[0],altitude,position[1]];
 if(!clearFlight(from,to,car,geometry,layout)){
  // Rejected translation retains the prior legal pose. No repeated idle damage.
  return {aircraft:{...a,speed:0,hull:Math.max(0,a.hull-(Math.abs(speed)>=1||lift?Math.ceil(5*(profile?.impactScale??1)):0))},notice:'air-impact'};
 }
 const survey=layout?layout.survey:SURVEY;
 const surveyed=survey&&a.mission==='ready'&&Math.hypot(to[0]-survey[0],to[1]-survey[1],to[2]-survey[2])<=3;
 return {aircraft:{...a,position,altitude,yaw,speed,mission:surveyed?'surveyed':a.mission},notice:surveyed?'surveyed':'none'};
}
export function landAircraft(a,layout=null){return {...a,position:[...(layout?.pad??PAD)],altitude:PAD_HEIGHT,yaw:0,speed:0,pilot:null,mission:a.mission==='surveyed'?'complete':a.mission};}
