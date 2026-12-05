// SPDX-License-Identifier: Apache-2.0
import {bindSceneViewport} from '../foundry/scene-viewport.js';
import {starterChapter} from '../foundry/chapter.js';

// Same visible editor, road submissions, camera, layer, refit and two draw calls.
// The baseline explicitly resubmits the collision layer each frame. Both paths
// consume the same immutable drafts. The sole refit changes the first building.
export async function foundrySceneTrial({width,retain,warmup=4,samples=12}){
  if(![960,1440].includes(width)||typeof retain!=='boolean'||warmup!==4||samples!==12)throw Error('Invalid editor observatory workload');
  const host=document.createElement('div'),plan=document.createElement('canvas'),space=document.createElement('canvas');
  const height=Math.round(width*.55);host.style.cssText='position:fixed;top:0;left:0;z-index:99;pointer-events:none;';
  for(const canvas of [plan,space]){canvas.style.width=width+'px';canvas.style.height=height+'px';host.append(canvas);}
  document.body.append(host);plan.hidden=false;space.hidden=true;
  const original=starterChapter(),changed=structuredClone(original);
  changed.city.buildings[0].height+=2;let chapter=original,view,gl;
  const counts={created:0,deleted:0,draws:0,uploads:0},methods=new Map();
  const failure=reason=>{throw Error(reason);};
  const draw=()=>{if(!retain)view.setLayer('collision',true);else view.refresh();};
  try{
    gl=space.getContext('webgl',{antialias:true,alpha:false});if(!gl)throw Error('WebGL unavailable');
    for(const [method,key] of Object.entries({createBuffer:'created',deleteBuffer:'deleted',drawArrays:'draws',bufferData:'uploads',bufferSubData:'uploads'})){
      const original=gl[method];methods.set(method,original);
      gl[method]=function(...args){counts[key]++;return original.apply(gl,args);};
    }
    view=bindSceneViewport(plan,space,{getChapter:()=>chapter,getSelection:()=>null,getSnap:()=>1,onCell(){},onPick(){},onMove(){},onError:failure});
    view.refresh();if(!view.setView('space'))throw Error('Cannot start perspective');view.setLayer('collision',true);
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    for(let i=0;i<warmup;i++)draw();gl.finish();
    const hashes=[],times=[],before={...counts};
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
    const capture=async()=>{
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),n=>n.toString(16).padStart(2,'0')).join('');
    };
    for(let i=0;i<samples;i++){
      if(i===samples/2)chapter=changed;
      const start=performance.now();draw();gl.finish();times.push(performance.now()-start);
      if(i===samples/2-1||i===samples-1)hashes.push(await capture());
    }
    const draws=counts.draws-before.draws,uploads=counts.uploads-before.uploads;
    const ext=gl.getExtension('WEBGL_debug_renderer_info'),renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    view.dispose();view=null;
    return {width,height,drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],dpr:devicePixelRatio,retain,renderer,times,hashes,uploads,draws,
      created:counts.created,deleted:counts.deleted,remainingBuffers:counts.created-counts.deleted};
  }finally{
    view?.dispose();for(const [name,original] of methods)gl[name]=original;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();host.remove();
  }
}
