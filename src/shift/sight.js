// SPDX-License-Identifier: Apache-2.0
import {sight} from './aim.js';

const ice='#6dffed', gold='#ffdc42', rose='#ff5362', ink='#0d0c1e';
function label(g,x,y,text,color){
  const width=g.measureText(text).width+14;
  g.fillStyle=ink;
  g.fillRect(x-width/2,y-10,width,20);
  g.fillStyle=color;
  g.fillText(text,x,y);
}

// At most one pulse can fire per tick. A later miss must cancel an old
// confirmation even when the previous hit was less than 17 ticks ago.
export function shotFeedback({tick,effects,offers}){
  const shot=effects.findLast(e=>e.kind==='shot' && tick-e.tick<17);
  const hit=shot && effects.find(e=>e.kind==='hit' && e.tick===shot.tick);
  if(!hit)return {hit:false,text:shot && tick-shot.tick<5?(shot.weapon??'pulse').toUpperCase():''};
  const down=effects.some(e=>e.kind==='blast' && e.tick===hit.tick && e.position===hit.position);
  if(offers)return {hit:true,text:down?'DOWN':'HIT'};
  return {hit:true,text:down?'DOWN +30':'HIT +5'};
}

// This projects accepted state only. A reticle never authorizes a hit.
export function drawSight(canvas,state,world,aim,project){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(devicePixelRatio,2,2048/w,1440/h);
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const g=canvas.getContext('2d');
  g.setTransform(width/w,0,0,height/h,0,0);
  g.clearRect(0,0,w,h);
  g.font='bold '+(w<600?10:12)+'px monospace';
  g.textBaseline='middle';g.textAlign='center';
  const {target,range,dx,dz,hold}=sight(state,world,aim);
  const lock=state.actors[target], [x,z]=state.vehicle.position;
  const [u,v]=lock?project(lock.position[0],1.1,lock.position[1]):project(x+dx*100,1.405,z+dz*100);
  const cx=Math.max(22,Math.min(w-22,w*u)),cy=h*v;
  const labelX=Math.max(67,Math.min(w-67,cx));
  const r=lock?Math.max(17,Math.min(h*.073,h/range)):15;
  const {hit,text}=shotFeedback(state);
  const hurt=state.effects.findLast(e=>e.kind==='incoming' && state.tick-e.tick<25);
  const tint=hit?gold:lock?rose:ice;
  const ready=state.nextPulse<=state.tick;
  // Dark outline stays legible against both the sun and unlit facades.
  g.save();g.translate(cx,cy);
  g.beginPath();
  for(const side of [-1,1])for(const sign of [-1,1]){
    g.moveTo(side*(r-9),sign*r);
    g.lineTo(side*r,sign*r);g.lineTo(side*r,sign*(r-9));
    if(hit){
      g.moveTo(side*4,sign*4);g.lineTo(side*10,sign*10);
    }
  }
  g.moveTo(-r-7,0);g.lineTo(-r+6,0);
  g.moveTo(r-6,0);g.lineTo(r+7,0);
  g.lineWidth=4;g.strokeStyle=ink;g.stroke();
  g.lineWidth=2;g.strokeStyle=tint;g.stroke();
  g.fillStyle=ink;g.fillRect(-3,-3,6,6);
  g.fillStyle=ready?ice:gold;g.fillRect(-2,-2,4,4);
  g.restore();
  if(lock){
    const name=lock.kind==='ram'?'RAMMER':'GUNNER';
    label(g,labelX,cy-r-24,name+' '+Math.round(range)+' M',rose);
    const count=lock.kind==='ram'?3:4;
    for(let i=0;i<count;i++){
      const start=labelX+(i-count/2)*12;
      g.fillStyle=ink;g.fillRect(start,cy-r-13,12,7);
      g.fillStyle=i<lock.hp?rose:'#544860';g.fillRect(start+1,cy-r-12,10,4);
    }
  }
  if(hold && !text)label(g,labelX,cy+r+17,hold.toUpperCase(),gold);
  if(text)label(g,labelX,cy+r+17,text,hit?gold:ice);
  if(hurt){
    const [a,b]=hurt.from, yaw=state.vehicle.yaw;
    const angle=Math.atan2(a-x,z-b)+yaw;
    g.save();
    g.translate(w/2,h*.45);g.rotate(angle);
    g.beginPath();g.arc(0,0,Math.min(w,h)*.165,-1.83,-1.31);
    g.lineWidth=9;g.strokeStyle=ink;g.stroke();
    g.lineWidth=5;g.strokeStyle=rose;g.stroke();
    g.restore();
    label(g,w/2,h*.65,'INCOMING  −'+(hurt.loss??4),rose);
  }
  return lock?.id;
}
