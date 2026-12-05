// SPDX-License-Identifier: Apache-2.0
// Read-only native presentation. Nothing here activates, damages or moves actors.
import {RigidMesh} from '../city/rigid-mesh.js';
import {CLASSES} from './catalogue.js';
import {hostileDrops} from './combat.js';
import {hostileModel,hostileDropModel} from './models.js';
export const HOSTILE_VIEW_LIMIT=35;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const visibleLayer=(current,layer)=>current===layer||current==='surface'&&layer==='air';

export class HostileView {
 constructor(renderer,catalogue){
  if(!Array.isArray(catalogue)||catalogue.length>HOSTILE_VIEW_LIMIT||new Set(catalogue.map(d=>d.id)).size!==catalogue.length)throw TypeError('Hostile visual catalogue exceeds admitted budget');
  this.renderer=renderer;this.catalogue=catalogue;this.definitions=new Map(catalogue.map(d=>[d.id,d]));
  this.slots=new Map();this.dropSlots=new Map();this.observed=new Map();this.disposed=false;
  this.metrics={visibleActors:0,visibleDrops:0,retainedActors:0,retainedDrops:0,submittedVertices:0,retainedBytes:0};
 }
 draw(state,eye){
  if(this.disposed||!state.hostile)return;
  const tick=Number.isFinite(state.tick)?state.tick:0,layer=state.genesis?.layer??'surface',radius=state.mode==='air'?460:320;
  let visibleActors=0,visibleDrops=0,vertices=0;
  for(const a of state.hostile.actors){
   const d=this.definitions.get(a.id);if(!d)throw Error('Undeclared hostile presentation identity');
   const previous=this.observed.get(a.id),dx=previous?a.position[0]-previous.position[0]:0,dz=previous?a.position[2]-previous.position[2]:0;
   const heading=Math.abs(dx)+Math.abs(dz)>.00001?Math.atan2(-dx,-dz):previous?.heading??0;
   const flashUntil=previous&&a.hp<previous.hp?tick+7:previous?.flashUntil??0;
   this.observed.set(a.id,{hp:a.hp,position:[...a.position],heading,flashUntil});
   // Dormant actors are still solid and hittable. They remain visible.
   if(!a.hp||a.status==='disabled'||!visibleLayer(layer,d.layer)||distance(eye,a.position)>radius)continue;
   const spec=CLASSES[d.classId],flash=tick<flashUntil,dormant=a.status==='dormant',key=a.hp+':'+Number(flash)+':'+Number(dormant);
   let slot=this.slots.get(a.id);
   if(!slot){const model=hostileModel(d.classId,{half:d.half,hp:a.hp,flash,dormant});slot={body:new RigidMesh(this.renderer,model.body,{retain:true}),detail:new RigidMesh(this.renderer,model.detail,{retain:true}),key};this.slots.set(a.id,slot);}
   else if(slot.key!==key){const model=hostileModel(d.classId,{half:d.half,hp:a.hp,flash,dormant});slot.body.replaceModel(model.body);slot.detail.replaceModel(model.detail);slot.key=key;}
   const aim=Math.atan2(a.position[0]-state.position[0],a.position[2]-state.position[1]);
   const yaw=['road','air'].includes(spec.mode)?heading:dormant?heading:aim;
   const bob=['hover','air'].includes(spec.mode)?Math.sin(tick*.07+this.catalogue.indexOf(d))*d.half[1]*.045:0;
   const detailYaw=d.classId==='drone'?tick*.11:!dormant?aim:yaw+Math.sin(tick*.025)*.35;
   slot.body.draw(a.position[0],a.position[1]+bob,a.position[2],yaw);
   slot.detail.draw(a.position[0],a.position[1]+bob,a.position[2],detailYaw);
   visibleActors++;vertices+=slot.body.mesh.count+slot.detail.mesh.count;
  }
  for(const p of hostileDrops(state,this.catalogue)){
   if(p.layer!==layer||distance(eye,p.position)>90)continue;
   let mesh=this.dropSlots.get(p.id);if(!mesh){mesh=new RigidMesh(this.renderer,hostileDropModel(p.kind),{retain:true});this.dropSlots.set(p.id,mesh);}
   mesh.draw(...p.position,0);visibleDrops++;vertices+=mesh.mesh.count;
  }
  const bodies=[...this.slots.values()].flatMap(s=>[s.body,s.detail]),drops=[...this.dropSlots.values()];
  this.metrics={visibleActors,visibleDrops,retainedActors:this.slots.size,retainedDrops:this.dropSlots.size,submittedVertices:vertices,retainedBytes:[...bodies,...drops].reduce((n,m)=>n+m.mesh.count*24,0)};
 }
 // The enclosing StreetView owns the shared renderer and calls its dispose()
 // immediately afterwards. Individual models must not destroy shared buffers.
 dispose(){this.disposed=true;this.slots.clear();this.dropSlots.clear();this.observed.clear();this.definitions.clear();this.catalogue=[];}
}

export function hostileDropGuide(state,catalogue,world=null){
 if(!state.hostile||state.mode!=='ground')return '';
 const options=hostileDrops(state,catalogue).filter(p=>p.layer===state.genesis.layer).map(p=>({p,d:Math.hypot(p.position[0]-state.position[0],p.position[2]-state.position[1])})).sort((a,b)=>a.d-b.d);
 const nearest=options[0];if(!nearest||nearest.d>18)return '';
 const names={ammo:'Pulse cells',medical:'Medical supplies',repair:'Machine repair cache',mounted:'Road turret cells',salvage:'Salvage'};
 const {p,d}=nearest,clear=world?.queries.clearGround(state.position,[p.position[0],p.position[2]],0,state.genesis.elevation)??false;
 const requirements=p.kind==='repair'?' · bring a damaged machine nearby':p.kind==='mounted'?' · park the road vehicle nearby':p.kind==='medical'&&state.health===100?' · health full':p.kind==='ammo'&&state.weapon.reserve===96?' · reserve full':'';
 return (d<=1.6&&clear?'E · ':'')+names[p.kind]+' · '+d.toFixed(1)+' m'+requirements+(d<=1.6&&world&&!clear?' · find a clear approach':'');
}
