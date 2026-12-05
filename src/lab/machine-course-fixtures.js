// SPDX-License-Identifier: Apache-2.0
// Navigate only from the displayed machine pose and the current practice marker.
// All changes, including braking, lift and the pulse, go through the public command API.
import {MachinePractice} from '../machines/practice.js';

export function courseCommand(run){
  const g=run.target,m=run.state.machine,air=run.course.kind==='air';
  const dx=g.x-m.position[0],dz=g.z-m.position[1],range=Math.hypot(dx,dz);
  const heading=Math.atan2(-dx,-dz)-m.yaw;
  const bearing=Math.atan2(Math.sin(heading),Math.cos(heading));
  const desiredTurn=range>.15 ? Math.max(-127,Math.min(127,Math.round(bearing*180))) : 0;
  const alt=g.altitude-(m.altitude??0);
  const lift=air&&Math.abs(alt)>.1?Math.sign(alt):0;
  let forward=1,brake=0,fire=0;
  if (g.type==='land'||run.course.id==='landing'){
    forward=0;brake=1;
  } else if(g.type==='target'){
    forward=Number(range>14&&Math.abs(bearing)<.4);
    brake=Number(!forward);
    fire=Number(range<=18&&range>=1&&Math.abs(bearing)<.16&&Math.abs(alt)<1);
  } else if(g.type==='stop'&&range<=1.5){
    forward=0;brake=1;
  } else if(g.type!=='speed'&&g.type!=='stop'){
    const cap=Math.abs(bearing)>.4?2.5:6;
    forward=Number(m.speed<cap);brake=Number(m.speed>cap+.25);
  }
  return [0,forward,desiredTurn,0,0,brake,fire,0,lift,0];
}

export function completeCourse(build,id,seed=2096){
  const run=new MachinePractice(build,id,seed);
  while(run.state.phase==='running')run.step(courseCommand(run));
  return run;
}
