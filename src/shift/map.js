// SPDX-License-Identifier: Apache-2.0
import {DISTRICTS, HALF, width, BELT, BELT_WIDTH} from './world.js';

// Suggest the next turn along the through streets. The player can always
// cut across a yard or take a parallel road. No route influences simulation.
export function directions(world,state) {
  const {position:p,yaw}=state.vehicle;
  const [x,z]=p, stop=world.stops[state.target], goal=stop.position;
  const [tx,tz]=goal;
  const nearest=v=>world.axes.reduce((a,b)=>Math.abs(a-v)<Math.abs(b-v)?a:b);
  const a=nearest(x),b=nearest(z);
  // Test the whole width of the cab before displaying even a short leg.
  // The one mid-block stop may require two turns from a parallel street.
  const paths=[
    // Aim toward the centre of the intersection, not along the wall.
    [goal], [[a,tz],goal], [[tx,b],goal],
    [[x,tz],goal], [[tx,z],goal],
    [[a,z],[a,tz],goal], [[x,b],[tx,b],goal],
    [[a,z],[a,b],[tx,b],goal], [[x,b],[a,b],[a,tz],goal]
  ];
  const path=paths.find(legs=>legs.every((q,i)=>world.clearGround(i?legs[i-1]:p,q,2)));
  const route=[p,...(path??[])];
  const [u,v]=route.find(([u,v])=>Math.hypot(x-u,z-v)>12)??goal;
  return {stop,route,bearing:Math.atan2(u-x,z-v)+yaw,distance:Math.round(Math.hypot(tx-x,tz-z))};
}

export function drawMap(canvas,world,state,guide,full) {
  const g=canvas.getContext('2d'),size=canvas.width,half=size/2;
  const {position:[x,z],yaw}=state.vehicle;
  const scale=full ? size/(2*HALF) : size/490;
  const color=state.carrying?'#68f5e2':'#ffcf39';
  g.fillStyle='#111629';
  g.fillRect(0,0,size,size);
  g.save();
  g.translate(half,half);
  if(!full)g.rotate(yaw);
  g.scale(scale,scale);
  if(!full)g.translate(-x,-z);
  g.fillStyle='#282a41';g.fillRect(-HALF,-HALF,2*HALF,2*HALF);
  for(const {min,size:[w,,d]} of world.boxes) {
    if(!full && (min[0]>x+350||min[0]+w<x-350||min[2]>z+350||min[2]+d<z-350))continue;
    g.fillStyle='#101220';
    g.fillRect(min[0],min[2],w,d);
  }
  world.axes.forEach((v,i)=>{
    const w=width(i);
    g.fillStyle=w>24?'#69718d':'#4d5673';
    g.fillRect(v-w/2,-1984,w,3968);
    g.fillRect(-1984,v-w/2,3968,w);
  });
  g.beginPath();
  for(const point of BELT)g.lineTo(...point);
  g.closePath();g.lineWidth=BELT_WIDTH;g.strokeStyle='#a67666';g.stroke();
  if(full) {
    g.font='bold 79px sans-serif';g.textAlign='center';
    for(let i=0;i<16;i++){
      const x=i%4*1024-1536, z=Math.floor(i/4)*1024-1536;
      g.lineWidth=20;g.strokeStyle='#100e1e';
      g.strokeText(DISTRICTS[i],x,z);
      g.fillStyle='#c3c7ec';g.fillText(DISTRICTS[i],x,z);
    }
  }
  if(state.offers && !state.carrying){
    for(const [i,a] of state.offers.entries()){
      if(!state.roaming && i===state.selected)continue;
      const [x,z]=world.stops[a.pickup].position;
      g.fillStyle='#ffcf39';g.fillRect(x-(full?28:6),z-(full?28:6),full?56:12,full?56:12);
    }
  }
  g.beginPath();
  if(!state.roaming)for(const [a,b] of guide.route)g.lineTo(a,b);
  g.lineWidth=(full?7:5)/scale;g.strokeStyle=color;g.stroke();
  if(!full)for(const a of state.actors) {
    const threat=a.kind!=='traffic';
    g.beginPath();g.arc(...a.position,threat?9:5,0,Math.PI*2);
    g.fillStyle=threat?'#ff425e':'#bac4db';g.fill();
  }
  if(!state.roaming){
    g.beginPath();g.arc(...guide.stop.position,full?54:15,0,Math.PI*2);
    g.fillStyle=color;g.fill();
  }
  g.translate(x,z);
  g.rotate(-yaw);
  g.scale(1/scale,1/scale);
  g.beginPath();g.moveTo(0,-21);g.lineTo(15,16);g.lineTo(0,10);g.lineTo(-15,16);g.closePath();
  g.strokeStyle='#111124';g.lineWidth=6;g.stroke();g.fillStyle='white';g.fill();
  g.restore();
}
