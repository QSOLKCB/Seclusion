// SPDX-License-Identifier: Apache-2.0
import {restoreLinkedChapter} from '../foundry/linked-chapter.js';
import {createChapterView} from '../foundry/chapter-player.js';

const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
export async function nightRenderTrial({tape,retain,width,height=480,samples=24}) {
  if(!Number.isInteger(samples)||samples<12||samples>128)throw Error('Invalid sample count');
  const run=restoreLinkedChapter(tape),kind=run.state.actor?.kind;
  if(!kind||run.state.phase!=='running')throw Error('Expected active encounter recording.');
  const canvas=document.createElement('canvas');
  Object.assign(canvas.style,{position:'fixed',left:'0',top:'0',width:width+'px',height:height+'px',maxWidth:'none',maxHeight:'none'});
  document.body.append(canvas);
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl){canvas.remove();throw Error('WebGL unavailable');}
  const methods={createBuffer:'created',deleteBuffer:'deleted',bufferData:'uploads',bufferSubData:'uploads',drawArrays:'draws'};
  const counts={created:0,deleted:0,uploads:0,draws:0},original={};
  for(const [key,counter] of Object.entries(methods)){
    const fn=gl[key];original[key]=fn;
    gl[key]=function(...args){counts[counter]++;return fn.apply(this,args);};
  }
  let view;
  try{
    view=createChapterView(canvas,run,{retain});
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    const draw=()=>view.draw(run.state,[0,0]);
    const syncPixel=new Uint8Array(4);
    // WebGL finish can return to JavaScript before the GPU process services
    // queued work. Reading a pixel forces completion of the submitted frame.
    const synchronize=()=>gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,syncPixel);
    for(let i=0;i<4;i++){draw();synchronize();}
    const times=[],submitTimes=[],frames=[],base={...counts};
    for(let i=0;i<samples;i++){
      // Each variant receives identical ordinary commands from the same aimed
      // replay. The view sees the actual moving opponent, courier and machines.
      run.step([0,0,i===6?2:0,0,0,0,0,0,0,0]);
      const start=performance.now();draw();const submitted=performance.now();synchronize();
      times.push(performance.now()-start);submitTimes.push(submitted-start);
      if(i===0||i===samples-1){
        const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const colors=new Set();
        for(let k=0;k<pixels.length;k+=4*113)colors.add(pixels[k]*65536+pixels[k+1]*256+pixels[k+2]);
        if(colors.size<4||gl.getError()!==gl.NO_ERROR)throw Error('Encounter frame has no usable GL image');
        frames.push(hex(await crypto.subtle.digest('SHA-256',pixels)));
      }
    }
    const after=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(run.exportRun())));
    view.dispose();view=null;
    return {kind,retain,renderer,dpr:devicePixelRatio,css:[width,height],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      frames,after,times,submitTimes,uploads:counts.uploads-base.uploads,draws:counts.draws-base.draws,created:counts.created,deleted:counts.deleted};
  }finally{
    view?.dispose();Object.assign(gl,original);gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.remove();
  }
}
