// SPDX-License-Identifier: Apache-2.0
import {clamp} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';

// canMove must sweep the complete proposed translation in the caller's world.
export function stepRoad(vehicle, {forward, steer, brake}, canMove, math=null, profile=null) {
 const old=vehicle.speed, maximum=profile?.maxSpeed??9;
 let speed=old;
 if(vehicle.hull===0)speed=0;
 else if(brake)speed=Math.sign(old)*Math.max(0,Math.abs(old)-(profile?.braking??.5));
 else if(forward)speed=clamp(old+forward*(profile?.acceleration??.12),-3,maximum);
 else speed=Math.sign(old)*Math.max(0,Math.abs(old)-.06);
 if(math)speed=math.scalar(speed);
 const turn=.012+.018*Math.min(1,Math.abs(speed)/maximum);
 const rate=profile?turn*(profile.turn/.030):turn;
 const bearing=vehicle.yaw-steer*Math.sign(speed)*rate;
 const yaw=speed===0?vehicle.yaw:math?math.wrap(bearing):Math.atan2(Math.sin(bearing),Math.cos(bearing));
 const raw=[vehicle.position[0]-Math.sin(yaw)*speed/60,vehicle.position[1]-Math.cos(yaw)*speed/60];
 const next=math?math.point(raw):raw;
 let position=vehicle.position,hull=vehicle.hull,notice='none';
 if(canMove(position,next))position=next;
 else{
  if(Math.abs(speed)>=1)hull=Math.max(0,hull-Math.ceil(Math.abs(speed)*2*(profile?.impactScale??1)));
  speed=0;notice='impact';
 }
 return {vehicle:{...vehicle,position,yaw,speed,hull},notice};
}
