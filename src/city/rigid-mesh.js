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
 draw(x,y,z,yaw,pitch=0){
  const last=this.last;
  if(!this.retain||!last||last[0]!==x||last[1]!==y||last[2]!==z||last[3]!==yaw||last[4]!==pitch){
   const c=Math.cos(yaw),s=Math.sin(yaw),src=this.local,dst=this.output;
   for(let i=0;i<src.length;i+=6){
    const py=pitch?src[i+1]*Math.cos(pitch)-src[i+2]*Math.sin(pitch):src[i+1];
    const pz=pitch?src[i+1]*Math.sin(pitch)+src[i+2]*Math.cos(pitch):src[i+2];
    dst[i]=x+src[i]*c+pz*s;
    dst[i+1]=y+py;
    dst[i+2]=z-src[i]*s+pz*c;
   }
   this.renderer.update(this.mesh,dst);
   if(this.retain)this.last=[x,y,z,yaw,pitch];
  }
  this.renderer.draw(this.mesh);
 }
}
