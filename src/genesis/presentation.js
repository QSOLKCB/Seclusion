// SPDX-License-Identifier: Apache-2.0
// Finite, presentation-only working sets. Activation never changes simulation.
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {RigidMesh} from '../city/rigid-mesh.js';
import {supplyMesh,stationMesh} from '../playability/presentation.js';

const CELL=128;
export class GenesisView {
 constructor(renderer,world){
  this.renderer=renderer;this.world=world;this.groups=new Map();this.supplies=new Map();
  this.metrics={visibleChunks:0,retainedChunks:0,submittedVertices:0,retainedBytes:0,nearbySites:0};
  const add=(center,size,color,layer='surface')=>{
   const key=layer+':'+Math.floor(center[0]/CELL)+':'+Math.floor(center[2]/CELL);
   let g=this.groups.get(key);if(!g){g={key,layer,data:[],mesh:null,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};this.groups.set(key,g);}
   boxVertices(center,size,color,g.data);
   for(let k=0;k<3;k++){g.min[k]=Math.min(g.min[k],center[k]-size[k]/2);g.max[k]=Math.max(g.max[k],center[k]+size[k]/2);}
  };
  const [x0,z0,x1,z1]=world.bounds;
  for(let z=z0;z<z1;z+=CELL)for(let x=x0;x<x1;x+=CELL){
   const district=world.districts.find(d=>x>=d.bounds[0]&&x<d.bounds[2]&&z>=d.bounds[1]&&z<d.bounds[3]);
   const tint=district?.color??[.2,.25,.3];
   add([x+CELL/2,-.14,z+CELL/2],[CELL,.18,CELL],tint.map(c=>c*.30));
   for(const road of world.roads){
    const lo=[Math.max(x,road.min[0]),Math.max(z,road.min[1])],hi=[Math.min(x+CELL,road.max[0]),Math.min(z+CELL,road.max[1])];
    if(hi[0]<=lo[0]||hi[1]<=lo[1])continue;
    const foot=road.kind==='foot';add([(lo[0]+hi[0])/2,-.035,(lo[1]+hi[1])/2],[hi[0]-lo[0],.025,hi[1]-lo[1]],foot?[.35,.39,.37]:[.22,.28,.31]);
    if(road.kind!=='primary')continue;
    const vertical=road.from[0]===road.to[0],start=vertical?lo[1]:lo[0],end=vertical?hi[1]:hi[0];
    for(let p=Math.ceil(start/12)*12;p+4<end;p+=12)add(vertical?[road.from[0],-.016,p+2]:[p+2,-.016,road.from[1]],vertical?[.20,.015,4]:[4,.015,.20],[.92,.68,.34]);
   }
  }
  add([0,-.025,70],[18,.03,24],[.22,.28,.31]);
  for(const b of world.boxes)add(b.center,b.size,b.color,b.layer);
  // Original simple facade details fit the admitted envelopes; no fake doors.
  for(const b of world.structures){
   const [x,z]=b.position,[w,d]=b.size,h=b.height;
   for(let y=5;y<h-1;y+=4)for(let sx=-w/2+3;sx<w/2-2;sx+=5){
    const c=b.theme==='research'?[.49,.82,.94]:b.theme==='residential'?[.72,.86,.65]:[.89,.63,.32];
    add([x+sx,y,z-d/2-.02],[2.1,1.3,.06],c);
    add([x+sx,y,z+d/2+.02],[2.1,1.3,.06],c.map(v=>v*.75));
   }
  }
  for(const site of world.sites){
   const [x,z]=site.position,y=site.elevation;
   if(site.kind==='air-waypoint'){
    for(let i=0;i<16;i++){const angle=i*Math.PI/8;add([x+5*Math.cos(angle),y+5*Math.sin(angle),z],[.5,.5,.5],[1,.81,.37],'air');}
   }else if(site.kind==='landing-pad'){
    add([x,.015,z],[20,.03,20],[.21,.40,.43]);
    for(const sx of [-5,5])add([x+sx,.04,z],[.6,.03,11],[.68,.95,.83]);
    add([x,.04,z],[10,.03,.6],[.68,.95,.83]);
    for(const sx of [-10,10])for(const sz of [-10,10])add([x+sx,.18,z+sz],[.5,.36,.5],[.36,.9,1]);
   }else if(site.kind==='garage'){
    for(const sx of [-6,6])add([x+sx,2.5,z+4],[.35,5,.35],[.44,.53,.55]);
    add([x,5,z+4],[12.5,.4,.5],[1,.64,.24]);
   }else if(['checkpoint','interior-objective','maintenance-objective','remote-facility'].includes(site.kind)){
    add([x,y+.65,z],[.8,1.3,.45],[.20,.32,.37],site.layer);
    add([x,y+1.36,z],[.65,.12,.48],[.91,.72,.31],site.layer);
   }else if(['underground-access','lift-return'].includes(site.kind)){
    add([x,y+.015,z],[2,.03,2],[.64,.37,.72],site.layer);
    add([x-.8,y+1,z],[.12,2,.15],[.83,.57,1],site.layer);
   }
  }
  this.cpuBytes=[...this.groups.values()].reduce((n,g)=>n+g.data.length*8,0);
 }
 draw(state,eye,objective=null){
  const layer=state.genesis?.layer??'surface',radius=state.mode==='air'?440:220,r=this.renderer;
  let visible=0,vertices=0,retained=0,bytes=0,nearby=0;
  for(const g of this.groups.values()){
   const dx=Math.max(g.min[0]-eye[0],0,eye[0]-g.max[0]),dz=Math.max(g.min[2]-eye[2],0,eye[2]-g.max[2]);
   if((g.layer===layer||layer==='surface'&&g.layer==='air')&&dx*dx+dz*dz<=radius*radius){
    if(!g.mesh)g.mesh=r.mesh(g.data);
    r.draw(g.mesh);visible++;vertices+=g.mesh.count;
   }
   if(g.mesh){retained++;bytes+=g.mesh.count*24;}
  }
  for(const p of this.world.sites){
   if(p.layer!==layer||Math.hypot(p.position[0]-eye[0],p.position[1]-eye[2])>55||state.genesis?.collected.includes(p.id))continue;
   if(!['ammo','medical','repair','salvage','trading'].includes(p.kind))continue;
   let mesh=this.supplies.get(p.id);if(!mesh){mesh=new RigidMesh(r,p.kind==='trading'?stationMesh():supplyMesh(p.kind),{retain:true});this.supplies.set(p.id,mesh);}
   mesh.draw(p.position[0],p.elevation,p.position[1],0);nearby++;vertices+=mesh.mesh.count;
  }
  // A current operation marker uses the same admitted destination as the map.
  // It is only a visual bracket; it grants no interaction through walls.
  if(state.hostile&&objective&&(objective.layer===layer||objective.mode==='air'&&state.mode==='air')&&Math.hypot(objective.position[0]-eye[0],objective.position[1]-eye[2])<160){
   if(!this.objectiveMesh){const data=[];for(const x of [-.65,.65])boxVertices([x,1.65,0],[.09,.8,.09],[1,.8,.3],data);boxVertices([0,2.08,0],[1.4,.09,.09],[1,.8,.3],data);this.objectiveMesh=new RigidMesh(r,data,{retain:true});}
   this.objectiveMesh.draw(objective.position[0],objective.elevation-(objective.mode==='air'?1.65:0),objective.position[1],0);vertices+=this.objectiveMesh.mesh.count;
  }
  this.metrics={visibleChunks:visible,retainedChunks:retained,submittedVertices:vertices,retainedBytes:bytes,cpuGeometryBytes:this.cpuBytes,nearbySites:nearby,totalChunks:this.groups.size};
 }
}

export function currentObjective(run){return run.state.hostile?run.hostileObjectives[run.state.hostile.mission.stage]??null:run.genesisObjectives?.[run.state.genesis?.operation]?.stages[run.state.genesis?.stage]??null;}
export function genesisGuide(run){
 const s=run.state;if(!s.genesis)return '';
 const candidates=run.generatedWorld.sites.filter(p=>p.layer===s.genesis.layer&&!s.genesis.collected.includes(p.id)&&['ammo','medical','repair','salvage','underground-access','lift-return','trading'].includes(p.kind));
 const nearest=candidates.map(p=>({p,d:Math.hypot(p.position[0]-s.position[0],p.position[1]-s.position[1])})).sort((a,b)=>a.d-b.d)[0];
 return nearest&&nearest.d<25?(nearest.d<1.6?'E · ':'')+nearest.p.name+' · '+nearest.d.toFixed(1)+' m':'';
}

export function drawGenesisMap(canvas,run,{full=false,collision=false,routes=true}={}){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const s=run.state,world=run.generatedWorld,b=world.bounds,span=full?b[2]-b[0]:s.mode==='air'?700:250;
 const cx=full?(b[0]+b[2])/2:s.position[0],cz=full?(b[1]+b[3])/2:s.position[1],scale=Math.min(canvas.width,canvas.height)/span;
 const x=v=>(v-cx)*scale+canvas.width/2,z=v=>-(v-cz)*scale+canvas.height/2;
 ctx.fillStyle='#0c1923';ctx.fillRect(0,0,canvas.width,canvas.height);
 for(const d of world.districts){ctx.strokeStyle='#44616a';ctx.strokeRect(x(d.bounds[0]),z(d.bounds[3]),512*scale,512*scale);if(full){ctx.fillStyle='#bfd4d6';ctx.font='bold 17px monospace';ctx.fillText(d.name,x(d.bounds[0])+7,z(d.bounds[3])+17);}}
 if(routes)for(const r of world.roads){ctx.strokeStyle=r.kind==='foot'?'#517f76':'#637582';ctx.lineWidth=Math.max(1,r.width*scale);ctx.beginPath();ctx.moveTo(x(r.from[0]),z(r.from[1]));ctx.lineTo(x(r.to[0]),z(r.to[1]));ctx.stroke();}
 ctx.fillStyle=collision?'#c58162':'#304c5b';
 for(const box of world.boxes)if(box.layer===s.genesis.layer&&box.min[1]<s.genesis.elevation+1.8)ctx.fillRect(x(box.min[0]),z(box.max[2]),box.size[0]*scale,box.size[2]*scale);
 for(const p of world.sites){if(p.layer!==s.genesis.layer)continue;const service=['garage','landing-pad','trading'].includes(p.kind);if(!service&&s.genesis.collected.includes(p.id))continue;ctx.fillStyle=p.kind==='landing-pad'?'#85bfff':service?'#ffbf6a':'#65dac7';ctx.fillRect(x(p.position[0])-1.5,z(p.position[1])-1.5,3,3);}
 for(const a of s.hostile?.actors??[])if(a.hp&&Math.abs(a.position[1]-s.genesis.elevation)<(s.mode==='air'?70:8)){ctx.fillStyle='#fa7d6b';ctx.fillRect(x(a.position[0])-2,z(a.position[2])-2,4,4);}
 const target=currentObjective(run);if(target){ctx.strokeStyle='#ffe58b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(Math.max(6,Math.min(canvas.width-6,x(target.position[0]))),Math.max(18,Math.min(canvas.height-6,z(target.position[1]))),5,0,7);ctx.stroke();}
 for(const [p,color] of [[s.vehicle.position,'#ffbc70'],[s.aircraft.position,'#8ccaff']]){ctx.fillStyle=color;ctx.fillRect(x(p[0])-2,z(p[1])-2,4,4);}
 ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x(s.position[0]),z(s.position[1]),3,0,7);ctx.fill();
 ctx.strokeStyle='#ffffff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(s.position[0]),z(s.position[1]));ctx.lineTo(x(s.position[0])-Math.sin(s.yaw)*10,z(s.position[1])+Math.cos(s.yaw)*10);ctx.stroke();
 ctx.fillStyle='#ddebe7';ctx.font=(full?'15':'10')+'px monospace';ctx.fillText(Math.round(span)+' m · N ↑',5,12);
}
