// SPDX-License-Identifier: Apache-2.0
import {link} from '../../vendor/fpsjs/modules/materials/program.js';
import {perspective,viewMatrix,multiplyMatrices} from '../../vendor/fpsjs/vendor/vanillajs/modules/math/index.js';
import {cityGeometry,atlas} from './district-art.js';
const vertex=`attribute vec3 position,color,materialUV;
uniform mat4 vp;varying vec3 tex,tint,world;varying float depth;
void main(){gl_Position=vp*vec4(position,1.);depth=gl_Position.w;world=position;tex=materialUV;tint=color;}`;
const fragment=`precision highp float;
varying vec3 tex,tint,world;varying float depth;uniform sampler2D surface;uniform float detail;
void main(){
 float tile=floor(tex.z+.5);vec2 cell=vec2(mod(tile,4.),floor(tile/4.));
 vec2 uv=(cell+(fract(tex.xy)*126.+1.)/128.)/4.;
 vec3 albedo=texture2D(surface,uv).rgb;
 float signage=step(7.5,tile)*(1.-step(14.5,tile));
 float lamp=1.-step(.2,abs(tile-6.));
 float windows=1.-step(.2,abs(tile-7.));
 vec3 base=albedo*(.55+1.15*tint);
 float floorLight=exp(-.16*abs(world.x))*exp(-.10*abs(world.z-21.));
 float annex=exp(-.36*abs(world.x-2.6))*exp(-.21*abs(world.z+30.));
 base*=.82+.18*smoothstep(0.,3.,world.y);
 base+=detail*(vec3(.20,.11,.036)*floorLight+vec3(.03,.14,.13)*annex)*albedo;
 base=mix(base,albedo*(1.+tint*.45),max(signage,max(lamp,.38*windows)));
 gl_FragColor=vec4(mix(vec3(.045,.070,.105),base,exp(-max(0.,depth)*.010)),1.);
}`;
export class DistrictSurfaces {
 constructor(renderer,base,enhanced,includeCity=true,genesis=false){
  this.r=renderer;this.detail=enhanced?1:0;const gl=renderer.gl;
  try{
   const {data,uv}=cityGeometry(base,includeCity,genesis);
   this.mesh=renderer.mesh(data);this.program=link(renderer,vertex,fragment);
   this.attr=gl.getAttribLocation(this.program,'materialUV');
   this.vp=gl.getUniformLocation(this.program,'vp');this.detailUniform=gl.getUniformLocation(this.program,'detail');
   this.buffer=gl.createBuffer();this.texture=gl.createTexture();
   if(!this.buffer||!this.texture)throw Error('District surface allocation failed');
   gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
   gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,enhanced?gl.LINEAR:gl.NEAREST);
   this.byteBudget=data.length*4+uv.length*4+512*512*4;
  }catch(e){this.dispose();throw e;}
 }
 draw(eye,q,fov){
  const r=this.r,gl=r.gl;gl.useProgram(this.program);
  gl.uniformMatrix4fv(this.vp,false,multiplyMatrices(perspective(fov,gl.drawingBufferWidth/gl.drawingBufferHeight),viewMatrix(eye,q)));
  gl.uniform1f(this.detailUniform,this.detail);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.attr);gl.vertexAttribPointer(this.attr,3,gl.FLOAT,false,0,0);
  r.draw(this.mesh);gl.disableVertexAttribArray(this.attr);gl.useProgram(r.program);
 }
 dispose(){const gl=this.r.gl;if(this.buffer)gl.deleteBuffer(this.buffer);if(this.texture)gl.deleteTexture(this.texture);if(this.program)gl.deleteProgram(this.program);}
}
