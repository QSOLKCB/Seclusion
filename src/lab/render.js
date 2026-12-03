// SPDX-License-Identifier: Apache-2.0
import {route,WORKLOAD,check} from './fixture.js';
import {StreetView} from '../air/view.js';
import {HybridView,orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {starterPack,compilePack} from '../foundry/pack.js';
import {RENDER_WORKLOAD,renderPose,cameraRecord} from './profiles.js';
const canvas=document.getElementById('view'),status=document.getElementById('status');
const {poses,run}=route(),pack=starterPack(),scene=compilePack(pack).scene;
const profiles=['ground','street','annex','air','foundry'];
let view=null,camera=null;
function dispose(){view?.dispose();view=null;}
function setup(profile){
 dispose();check(profiles.includes(profile),'unknown profile');
 if(profile==='foundry'){
  view=new HybridView(canvas,scene);camera={position:[scene.spawn[0],1.59,scene.spawn[1]],yaw:0,pitch:0};return ()=>view.draw(camera.position,orientation(camera.yaw,camera.pitch),'mesh');
 }
 const pose=renderPose(profile,poses);camera=cameraRecord(pose);
 view=new StreetView(canvas);return ()=>view.draw(pose);
}
function glInfo(gl){
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;
 const vendor=ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null;
 const classification=renderer===null?'unknown':/swiftshader|llvmpipe|softpipe|software rasterizer|lavapipe|basic render/i.test(renderer)?'software':/nvidia|radeon|amd|intel|apple|adreno|mali|powervr/i.test(renderer)?'hardware-reported':'unknown';
 return {renderer,vendor,classification,maskedRenderer:gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)};
}
function read(gl){
 const pixels=new Uint8Array(4*9);let n=0;
 for(const y of [.2,.5,.8])for(const x of [.2,.5,.8]){gl.readPixels(Math.floor(gl.drawingBufferWidth*x),Math.floor(gl.drawingBufferHeight*y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels.subarray(n,n+4));n+=4;}
 return Array.from(pixels);
}
function summary(values){const sorted=[...values].sort((a,b)=>a-b),at=p=>sorted[Math.ceil(p*sorted.length)-1];return {count:sorted.length,min:sorted[0],p50:at(.5),p95:at(.95),p99:at(.99),max:sorted.at(-1),mean:sorted.reduce((a,b)=>a+b,0)/sorted.length};}
const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function measure(profile,kind,warmup=20,samples=90){
 check(['submit','sync'].includes(kind)&&Number.isInteger(warmup)&&warmup>=1&&warmup<=60&&Number.isInteger(samples)&&samples>=1&&samples<=180,'measurement bounds');
 const draw=setup(profile),gl=view.renderer.gl,info=glInfo(gl),times=[],intervals=[];let last=null,signature=null;
 status.textContent=profile+' / '+kind;
 try{
  for(let i=0;i<warmup+samples;i++){
   const stamp=await raf(),start=performance.now();draw();
   if(kind==='sync'){gl.finish();const sample=read(gl);if(signature===null)signature=sample;else check(JSON.stringify(sample)===JSON.stringify(signature),'fixed pose readback differs');}
   const elapsed=performance.now()-start;
   check(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'WebGL rejected draw');
   check(gl.drawingBufferWidth===960&&gl.drawingBufferHeight===540,'unexpected framebuffer size');
   if(i>=warmup){times.push(elapsed);if(last!==null)intervals.push(stamp-last);}
   last=stamp;
  }
  // Readback after the final draw, separate from submission timing.
  if(signature===null){gl.finish();signature=read(gl);check(gl.getError()===gl.NO_ERROR,'readback error');}
  check(signature.some((v,i)=>i%4!==3&&v>20),'blank sample: '+profile+' / '+kind+' '+JSON.stringify({camera,signature}));
  return {profile,kind,camera,renderWorkload:RENDER_WORKLOAD,warmup,samples,resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],gpu:info,drawMs:times,rafMs:intervals,draw:summary(times),raf:summary(intervals),signature,meshCount:view.renderer.meshes.size};
 }finally{dispose();}
}
window.containmentLab=Object.freeze({workload:WORKLOAD,renderWorkload:RENDER_WORKLOAD,profiles,measure,fixtureTicks:run.state.tick,fixtureState:run.state});
status.textContent='Ready — use scripts/containment_render.py for evidence.';
