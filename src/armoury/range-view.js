// SPDX-License-Identifier: Apache-2.0
import {Renderer,boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {DistrictSurfaces} from '../city/surfaces.js';
import {RigidMesh} from '../city/rigid-mesh.js';
import {targetCenter} from './range.js';
export class RangeView{
 constructor(canvas,profile){
  this.renderer=new Renderer(canvas);
  try{
   const data=[],box=(p,s,c)=>boxVertices(p,s,c,data),wall=[.40,.49,.52],lamp=[.60,.93,.85];
   box([0,-.09,-6],[13,.18,28],[.37,.39,.44]);box([0,4.55,-6],[13,.20,28],wall);
   box([0,2.2,-19.85],[13,4.5,.3],wall);box([0,2.2,7.85],[13,4.5,.3],wall);
   for(const x of [-6.35,6.35])box([x,2.2,-6],[.25,4.5,28],wall);
   for(let z=6;z>=-18;z-=4){
    box([0,4.25,z],[12.5,.25,.45],[.27,.35,.40]);box([0,4.05,z],[5,.12,.28],lamp);
    for(const x of [-6.05,6.05]){box([x,2.1,z],[.24,4.2,.34],wall);box([x,1.75,z],[.27,.23,.38],lamp);}
    box([0,.012,z],[11,.02,.08],[.84,.66,.29]);
   }
   box([0,.29,.25],[12,.58,.28],[.40,.35,.28]);
   this.room=new DistrictSurfaces(this.renderer,data,profile==='enhanced',false);
   this.targets=Array.from({length:4},(_,i)=>{
    const face=[],part=(c,size,color)=>boxVertices(c,size,color,face);
    part([0,0,0],[.9,.9,.24],i===3?[.86,.43,.58]:[.27,.72,.68]);
    part([0,0,.128],[.64,.64,.018],[.12,.18,.23]);part([0,0,.147],[.37,.37,.018],[.94,.72,.35]);
    part([0,0,.168],[.11,.11,.018],[.97,.94,.78]);
    return new RigidMesh(this.renderer,face);
   });
  }catch(e){this.dispose();throw e;}
 }
 draw(run,precision){
  const s=run.state,eye=[s.position[0],1.59,s.position[1]],q=orientation(s.yaw,s.pitch),fov=precision?.76:1.12;
  this.renderer.begin(eye,q,{fov,fog:.01});this.room.draw(eye,q,fov);
  for(const t of run.targets)if(!(s.mask&(1<<t.id)))this.targets[t.id].draw(...targetCenter(t,s.tick),0);
 }
 dispose(){this.room?.dispose();this.renderer.dispose();}
}
