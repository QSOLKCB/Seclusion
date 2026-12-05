// SPDX-License-Identifier: Apache-2.0
import {orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {Renderer,boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {invariant,unitQuaternion} from './invariants.js';
import {world,GARAGE,DROP,DOOR,GUARD,PAD,SURVEY,HUB} from './scene.js';
import {DistrictSurfaces} from './surfaces.js';
import {RigidMesh} from './rigid-mesh.js';
import {SORTIE_TARGETS} from '../machines/sorties.js';
import {machineModel,sortieModel} from '../machines/models.js';
import {courierModel,shuttleModel} from './vehicles.js';
import {PATROLS,patrolCenter} from './patrols.js';
import {ENCOUNTERS} from '../free-city/encounters.js';
import {cityContacts,encounterModel} from '../free-city/presentation.js';
import {PICKUPS,RESUPPLY} from '../playability/resources.js';
import {patrolPose} from '../playability/actors.js';
import {supplyMesh,stationMesh,mountedMesh} from '../playability/presentation.js';
import {GenesisView} from '../genesis/presentation.js';
import {HostileView} from '../hostile/presentation.js';
import {hostileMountedModel} from '../hostile/models.js';
export class StreetView {
 constructor(canvas,{retain=false,profile='enhanced',geometry=world,freeCity=false,generatedWorld=null,hostileCatalogue=null}={}){
  this.renderer=new Renderer(canvas);
  try{
   this.renderer.gl.clearColor(.055,.083,.12,1);
   const data=[];boxVertices([0,-.1,-4],[128,.1,136],[.10,.15,.19],data);boxVertices([0,-.035,-4],[32,.06,64],[.15,.20,.23],data);
   boxVertices([PAD[0],.016,PAD[1]],[3,.025,3],[.14,.60,.58],data);
   boxVertices([0,-.014,-4],[11,.012,62],[.23,.29,.32],data);
   for(let z=-32;z<27;z+=4)boxVertices([0,.006,z],[.13,.008,1.8],[.85,.55,.21],data);
   boxVertices([0,-.035,44],[96,.06,32],[.15,.20,.23],data);
   boxVertices([0,-.014,44],[9,.012,32],[.23,.29,.32],data);
   boxVertices([0,-.013,44],[94,.012,7],[.23,.29,.32],data);
   for(let z=28;z<59;z+=4)boxVertices([0,.006,z],[.13,.008,1.8],[.85,.55,.21],data);
   boxVertices([HUB[0],.015,HUB[1]],[2,.02,2],[.17,.82,.78],data);
   boxVertices([HUB[0]+1.5,1,HUB[1]],[.35,2,.35],[.17,.82,.78],data);
   for(const b of geometry.coreBoxes??geometry.boxes)boxVertices(b.center,b.size,b.color,data);
   for(const [p,color] of [[GARAGE,[.9,.52,.15]],[DROP,[.16,.9,.75]]]){boxVertices([p[0],.015,p[1]],[2,.02,2],color,data);boxVertices([p[0],1.05,p[1]],[.16,2.1,.16],color,data);}
   if(freeCity)cityContacts(data);
   this.encounterMeshes=null;
   this.surfaces=new DistrictSurfaces(this.renderer,data,profile==='enhanced',true,Boolean(generatedWorld));
   this.genesis=generatedWorld?new GenesisView(this.renderer,generatedWorld):null;
   this.hostile=hostileCatalogue?new HostileView(this.renderer,hostileCatalogue):null;
   this.car=new RigidMesh(this.renderer,courierModel(),{retain});
   this.door=this.renderer.mesh(boxVertices([DOOR[0],1.25,DOOR[1]],[2.2,2.5,.3],[.65,.31,.12]));
   const guard=[];boxVertices([GUARD[0],1.13,GUARD[1]],[.57,.72,.46],[.49,.31,.23],guard);boxVertices([GUARD[0],1.59,GUARD[1]+.41],[.6,.15,.04],[1,.65,.2],guard);for(const x of [-.26,.26]){boxVertices([GUARD[0]+x,.37,GUARD[1]+.06],[.23,.62,.35],[.19,.26,.28],guard);boxVertices([GUARD[0]+x,1.16,GUARD[1]+.16],[.25,.52,.38],[.51,.42,.30],guard);}
   boxVertices([GUARD[0],1.69,GUARD[1]+.28],[.57,.33,.31],[.23,.31,.32],guard);boxVertices([GUARD[0],1.68,GUARD[1]+.45],[.41,.08,.03],[1,.58,.20],guard);for(const x of [-.34,.34]){boxVertices([GUARD[0]+x,1.41,GUARD[1]+.02],[.22,.28,.37],[.39,.48,.46],guard);boxVertices([GUARD[0]+x,.92,GUARD[1]+.2],[.16,.37,.20],[.25,.28,.29],guard);}
   for(let j=0;j<3;j++)boxVertices([GUARD[0],1.20-j*.105,GUARD[1]+.25],[.43,.046,.06],[.74,.64,.42],guard);this.guard=this.renderer.mesh(guard);
   // Five bounded render slots, created lazily only for the new edition.
   this.patrolMeshes=null;
   this.loot=this.renderer.mesh(boxVertices([GUARD[0],.24,GUARD[1]],[.5,.48,.5],[.14,.9,.7]));
   this.craft=new RigidMesh(this.renderer,shuttleModel(),{retain});
   const ring=[];for(let i=0;i<16;i++){const angle=i*Math.PI/8;boxVertices([SURVEY[0]+2.6*Math.cos(angle),SURVEY[1]+2.6*Math.sin(angle),SURVEY[2]],[.42,.42,.42],[.2,.95,.78],ring);}this.ring=this.renderer.mesh(ring);
  }catch(error){this.dispose();throw error;}
 }
 #patrolMeshes(){
  if(this.patrolMeshes)return this.patrolMeshes;
  const data=[],box=(p,s,c)=>boxVertices(p,s,c,data);
  box([0,0,0],[.68,.45,.54],[.30,.37,.40]);
  box([0,.23,0],[.38,.14,.42],[.68,.34,.19]);
  for(const x of [-.34,.34])box([x,-.04,0],[.18,.42,.62],[.35,.49,.53]);
  for(const z of [-.29,.29])box([0,.05,z],[.42,.14,.06],[1,.21,.09]);
  box([0,-.27,0],[.37,.12,.34],[.82,.36,.13]);
  this.patrolMeshes=PATROLS.map(()=>new RigidMesh(this.renderer,data,{retain:true}));return this.patrolMeshes;
 }
 #encounterMeshes(){
  return this.encounterMeshes??=ENCOUNTERS.map(d=>new RigidMesh(this.renderer,encounterModel(d.kind),{retain:true}));
 }
 draw(s,{camera=[0,0],precision=false,objective=null}={}){
  const r=this.renderer,v=s.vehicle,street=s.mode==='street',air=s.mode==='air',a=s.aircraft;
  if(s.machines){
   const road=s.machines.assets[s.machines.active.road].equipped;
   const flight=s.machines.assets[s.machines.active.air].equipped;
   if(this.roadBuild!==road){this.car.replaceModel(machineModel(road));this.roadBuild=road;}
   if(this.airBuild!==flight){this.craft.replaceModel(machineModel(flight));this.airBuild=flight;}
  }else if(this.roadBuild){
   this.car.replaceModel(courierModel());this.craft.replaceModel(shuttleModel());
   this.roadBuild=null;this.airBuild=null;
  }
  const q=orientation(s.yaw+camera[0],s.pitch+camera[1]);invariant(unitQuaternion(q),'INV-MATH-001','Camera orientation');
  const eye=[s.position[0],s.playability?(air?a.altitude:1.59+(s.genesis?.elevation??0)):(air?a.altitude+.2:street?1.38:1.59),s.position[1]],fov=precision&&!street&&!air?.76:1.12;
  r.begin(eye,q,{fog:s.genesis?.0025:.012,fov});if(!s.genesis||s.genesis.layer==='surface'&&Math.hypot(eye[0],eye[2])<250)this.surfaces.draw(eye,q,fov);this.genesis?.draw(s,eye,objective);if(a.mission==='ready')r.draw(this.ring);
  if(!air)this.craft.draw(a.position[0],a.altitude,a.position[1],a.yaw);
  if(!s.annex.doorOpen)r.draw(this.door);if(s.annex.guardHP>0)r.draw(this.guard);else if(s.annex.status==='breach')r.draw(this.loot);
  if(!street)this.car.draw(v.position[0],0,v.position[1],v.yaw);
  if(s.playability){
   this.supplies??=Object.fromEntries(PICKUPS.map(p=>[p.id,new RigidMesh(r,supplyMesh(p.kind),{retain:true})]));
   this.supplyStation??=new RigidMesh(r,stationMesh(),{retain:true});
   this.supplyStation.draw(RESUPPLY.position[0],0,RESUPPLY.position[1],0);
   for(const p of PICKUPS)if(!s.playability.collected.includes(p.id))this.supplies[p.id].draw(p.position[0],0,p.position[1],0);
   this.mounts??={road:new RigidMesh(r,mountedMesh(),{retain:true}),air:new RigidMesh(r,mountedMesh(),{retain:true})};
   if(s.hostile)for(const kind of ['road','air']){const profile=s.hostile.rigs[kind];if(this.mountProfiles?.[kind]!==profile){this.mounts[kind].replaceModel(hostileMountedModel(profile));this.mountProfiles??={};this.mountProfiles[kind]=profile;}}
   const roadMount=s.playability.mounted.road,airMount=s.playability.mounted.air;
   if(!street)this.mounts.road.draw(v.position[0],1.55,v.position[1],roadMount.yaw,roadMount.pitch);
   if(!air)this.mounts.air.draw(a.position[0],a.altitude+.38,a.position[1],airMount.yaw,airMount.pitch);
  }
  if(s.sorties){
   this.sortieMeshes??={};
   for(const kind of ['road','air']){
    if(!s.sorties[kind].hp)continue;
    const drone=this.sortieMeshes[kind]??=new RigidMesh(r,sortieModel(kind),{retain:true});
    drone.draw(...SORTIE_TARGETS[kind].position,0);
   }
  }
  if(s.encounters){const meshes=this.#encounterMeshes();for(const [i,p] of s.encounters.entries())if(p.hp&&['active','arrived'].includes(p.status)){
   const d=ENCOUNTERS[i],hauler=d.kind==='hauler',leg=Math.max(1,p.waypoint),from=d.route[leg-1],to=d.route[leg];
   const heading=hauler?Math.atan2(from[0]-to[0],from[1]-to[1]):0;
   meshes[i].draw(p.position[0],hauler?0:1.59,p.position[1],heading);
  }}
  if(s.patrols){const meshes=this.#patrolMeshes();for(const [i,p] of s.patrols.entries())if(p.hp)meshes[i].draw(...patrolPose(s,i),0);}
  this.hostile?.draw(s,eye);
 }
 dispose(){this.hostile?.dispose();this.surfaces?.dispose();this.renderer.dispose();}
}
