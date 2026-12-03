// SPDX-License-Identifier: Apache-2.0
import {orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {Renderer,boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {invariant,unitQuaternion} from './invariants.js';
import {world,GARAGE,DROP,DOOR,GUARD,PAD,SURVEY,HUB} from './scene.js';
export class StreetView {
 constructor(canvas){
  this.renderer=new Renderer(canvas);
  try{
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
   for(const b of world.boxes)boxVertices(b.center,b.size,b.color,data);
   for(const [p,color] of [[GARAGE,[.9,.52,.15]],[DROP,[.16,.9,.75]]]){boxVertices([p[0],.015,p[1]],[2,.02,2],color,data);boxVertices([p[0],1.05,p[1]],[.16,2.1,.16],color,data);}
   this.static=this.renderer.mesh(data);
   const car=[];boxVertices([0,.58,0],[1.8,.8,3.4],[.28,.56,.60],car);boxVertices([0,1.12,.25],[1.45,.7,1.6],[.17,.31,.36],car);
   for(const x of [-.82,.82])for(const z of [-1.05,1.05])boxVertices([x,.34,z],[.36,.66,.72],[.07,.09,.11],car);
   for(const x of [-.62,.62])boxVertices([x,.7,-1.72],[.4,.18,.06],[.86,.94,.78],car);
   this.local=Float32Array.from(car);this.transformed=new Float32Array(this.local.length);this.transformed.set(this.local);this.car=this.renderer.mesh(this.transformed);
   this.door=this.renderer.mesh(boxVertices([DOOR[0],1.25,DOOR[1]],[2.2,2.5,.3],[.65,.31,.12]));
   const guard=[];boxVertices([GUARD[0],.95,GUARD[1]],[.8,1.9,.8],[.6,.17,.13],guard);boxVertices([GUARD[0],1.59,GUARD[1]+.41],[.6,.15,.04],[1,.65,.2],guard);this.guard=this.renderer.mesh(guard);
   this.loot=this.renderer.mesh(boxVertices([GUARD[0],.24,GUARD[1]],[.5,.48,.5],[.14,.9,.7]));
   const craft=[];boxVertices([0,0,0],[.9,.8,2.2],[.20,.55,.58],craft);boxVertices([0,.30,-.2],[.65,.38,1],[.15,.28,.34],craft);boxVertices([0,-.15,.2],[2.3,.18,.85],[.50,.63,.64],craft);for(const x of [-.95,.95])boxVertices([x,-.2,.15],[.5,.4,1.15],[.32,.39,.42],craft);
   this.airLocal=Float32Array.from(craft);this.airData=new Float32Array(this.airLocal);this.airMesh=this.renderer.mesh(this.airData);
   const ring=[];for(let i=0;i<16;i++){const angle=i*Math.PI/8;boxVertices([SURVEY[0]+2.6*Math.cos(angle),SURVEY[1]+2.6*Math.sin(angle),SURVEY[2]],[.42,.42,.42],[.2,.95,.78],ring);}this.ring=this.renderer.mesh(ring);
  }catch(error){this.dispose();throw error;}
 }
 draw(s,{camera=[0,0],precision=false}={}){
  const r=this.renderer,v=s.vehicle,street=s.mode==='street',air=s.mode==='air',a=s.aircraft;
  const q=orientation(s.yaw+camera[0],s.pitch+camera[1]);invariant(unitQuaternion(q),'INV-MATH-001','Camera orientation');
  r.begin([s.position[0],air?a.altitude+.2:street?1.38:1.59,s.position[1]],q,{fog:.012,fov:precision&&!street&&!air?.76:1.12});
  r.draw(this.static);if(a.mission==='ready')r.draw(this.ring);
  if(!air){const c=Math.cos(a.yaw),sn=Math.sin(a.yaw);for(let i=0;i<this.airLocal.length;i+=6){const x=this.airLocal[i],z=this.airLocal[i+2];this.airData[i]=a.position[0]+x*c+z*sn;this.airData[i+1]=a.altitude+this.airLocal[i+1];this.airData[i+2]=a.position[1]-x*sn+z*c;}r.update(this.airMesh,this.airData);r.draw(this.airMesh);}if(!s.annex.doorOpen)r.draw(this.door);if(s.annex.guardHP>0)r.draw(this.guard);else if(s.annex.status==='breach')r.draw(this.loot);
  if(!street){const c=Math.cos(v.yaw),sn=Math.sin(v.yaw);for(let i=0;i<this.local.length;i+=6){const x=this.local[i],z=this.local[i+2];this.transformed[i]=v.position[0]+x*c+z*sn;this.transformed[i+2]=v.position[1]-x*sn+z*c;}r.update(this.car,this.transformed);r.draw(this.car);}
 }
 dispose(){this.renderer.dispose();}
}
