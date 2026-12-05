// SPDX-License-Identifier: Apache-2.0
// Each instance exclusively owns one immutable model and one renderer buffer.
export class RigidMesh {
 constructor(renderer,vertices,{retain=false}={}){
  this.renderer=renderer;
  this.local=Float32Array.from(vertices);
  this.output=new Float32Array(this.local);
  this.mesh=renderer.mesh(this.local);
  this.retain=retain;
  this.last=null;
 }
 replaceModel(vertices){
  // Preserve this render slot and its exclusively-owned GPU buffer.
  this.local=Float32Array.from(vertices);
  this.output=new Float32Array(this.local);
  this.last=null;
 }
 draw(x,y,z,yaw){
  const last=this.last;
  if(!this.retain||!last||last[0]!==x||last[1]!==y||last[2]!==z||last[3]!==yaw){
   const c=Math.cos(yaw),s=Math.sin(yaw),src=this.local,dst=this.output;
   for(let i=0;i<src.length;i+=6){
    dst[i]=x+src[i]*c+src[i+2]*s;
    dst[i+1]=y+src[i+1];
    dst[i+2]=z-src[i]*s+src[i+2]*c;
   }
   this.renderer.update(this.mesh,dst);
   if(this.retain)this.last=[x,y,z,yaw];
  }
  this.renderer.draw(this.mesh);
 }
}
