// SPDX-License-Identifier: Apache-2.0
import {Renderer} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {RigidMesh} from '../city/rigid-mesh.js';
import {machineModel} from '../machines/models.js';
import {admitBuild,defaultBuild} from '../machines/domain.js';

export async function machineTrial({frame,width,retain,warmup,samples}){
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:fixed;left:0;top:0;width:'+width+'px;height:'+width*9/16+'px';
  document.body.append(canvas);
  let renderer;
  try {
    const started=performance.now();
    renderer=new Renderer(canvas);
    const gl=renderer.gl;
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const adapter=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const stock=defaultBuild(frame),build=admitBuild({...stock,paint:'flare',cargo:'rack',hull:'plated'});
    const mesh=new RigidMesh(renderer,machineModel(stock),{retain});
    const original=renderer.update.bind(renderer);
    let uploads=0;
    renderer.update=(target,data)=>{uploads++;return original(target,data);};
    const times=[],eye=[0,1.08,4.8],rotation=orientation(0,-.11);
    const draw=yaw=>{renderer.begin(eye,rotation,{fov:.83});mesh.draw(0,0,0,yaw);};
    for(let i=0;i<warmup;i++){draw(i*.02);gl.finish();}
    const coldMs=performance.now()-started;
    mesh.replaceModel(machineModel(build));
    for(let i=0;i<samples;i++){
      const before=performance.now();
      // Alternate four parked poses with four rotating poses.
      draw(i%8<4?.41:.41+(i%8-3)*.07);
      gl.finish();
      times.push(performance.now()-before);
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('Machine trial WebGL error');
    const uploadsDuringTrials=uploads-warmup;
    const readStart=performance.now(),pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let visible=0;
    for(let i=4;i<pixels.length;i+=4){
      if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])visible++;
    }
    if(visible<500)throw Error('Machine model missing from render target');
    const hash=await crypto.subtle.digest('SHA-256',pixels);
    const row={frame,width,retain,samples:times,uploadsDuringTrials,triangles:mesh.local.length/18,
      renderer:adapter,physical:[gl.drawingBufferWidth,gl.drawingBufferHeight],warmup,coldMs,
      visiblePixels:visible,pixelSha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),
      readbackMs:performance.now()-readStart,ownedBuffers:renderer.meshes.size};
    const expectedWidth=Math.floor(width*Math.min(devicePixelRatio,2));
    if(row.physical[0]!==expectedWidth||row.physical[1]!==Math.floor(width*9/16*Math.min(devicePixelRatio,2)))throw Error('Drawing buffer mismatch');
    if(row.ownedBuffers!==1)throw Error('Refit accumulated a mesh buffer');
    const teardown=performance.now();
    renderer.dispose();row.remainingBuffers=renderer.meshes.size;renderer=null;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    row.teardownMs=performance.now()-teardown;
    return row;
  } finally {renderer?.dispose();canvas.remove();}
}
