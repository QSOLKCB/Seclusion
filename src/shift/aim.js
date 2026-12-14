// SPDX-License-Identifier: Apache-2.0
// The city is planar. Pulses track road height. The command stores a bearing
// relative to the driver, independent of resolution, field of view or HUD.
export const AIM_LIMIT=240;
export const AIM_UNIT=Math.PI/720;
export const RANGE=145;

// Match the pinhole projection at the horizon. Clip to the windscreen on
// narrow phones and limit the mount to 60 degrees left and right on ultrawide.
export function sightLine(aspect){
  const fov=aspect<1?78:66;
  const extent=aspect*Math.tan(fov*Math.PI/360);
  const limit=Math.min(AIM_LIMIT,Math.floor(Math.atan(.92*extent)/AIM_UNIT));
  return {fov,limit,aimAt(u){
    return Math.min(limit,Math.max(-limit,Math.round(Math.atan(u*extent)/AIM_UNIT)));
  }};
}

// Shared by the live sight and the simulation after cab movement. Undefined
// retains v1 forward assist (nearest visible hostile). For manual aim prefer
// the best aligned hostile within 5 degrees or one vehicle half-width.
const spread=Math.sin(5*Math.PI/180);
export function sight(state,world,aim,exclude=-1){
  const launcher=state.afterglow && state.weapon==='comet';
  const {position:from,yaw}=state.vehicle;
  const angle=aim===undefined?yaw:yaw-aim*AIM_UNIT;
  const dx=-Math.sin(angle),dz=-Math.cos(angle);
  const reach=launcher?210:RANGE;
  let target=-1,range=reach,best=Infinity,blocked=false;
  for(const [i,a] of state.actors.entries()){
    if(!a || i===exclude || a.kind==='traffic')continue;
    const x=a.position[0]-from[0], z=a.position[1]-from[1];
    const d=Math.hypot(x,z), forward=dx*x+dz*z;
    if(d>=reach || forward<=0)continue;
    const lateral=Math.abs(dx*z-dz*x);
    const error=lateral/d;
    if(aim===undefined){
      if(d>=range || forward<.91*d)continue;
    }else if(lateral>Math.max(1.1,spread*d) || error>best || (error===best && d>=range))continue;
    if(!world.clearGround(from,a.position,0))continue;
    if(state.afterglow && crossing(state,from,a.position)){
      blocked=true;
      continue;
    }
    target=i;
    range=d;
    best=error;
  }
  if(state.afterglow && target<0){
    // A miss also needs a clear lane. Otherwise the visible bolt would
    // pass through a taxi even though traffic cannot be selected.
    blocked ||= crossing(state,from,[from[0]+dx*range,from[1]+dz*range],world);
    if(blocked || launcher)return {target,range,dx,dz,hold:blocked?'Traffic crossing':'No lock'};
  }
  return {target,range,dx,dz};
}

// Every car mesh fits a two-metre radius. Test the closed segment, not
// the infinite road, so a following car never shields a nearer interceptor.
export function crossing(state,from,to,world){
  const x=to[0]-from[0],z=to[1]-from[1],length2=x*x+z*z;
  for(const a of state.actors){
    if(a?.kind!=='traffic')continue;
    const u=a.position[0]-from[0],v=a.position[1]-from[1];
    const t=length2?Math.max(0,Math.min(1,(u*x+v*z)/length2)):0;
    if((u-t*x)**2+(v-t*z)**2<=4 &&
      (!world || world.clearGround(from,[from[0]+t*x,from[1]+t*z],0)))return true;
  }
  return false;
}
