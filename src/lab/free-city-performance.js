// SPDX-License-Identifier: Apache-2.0
// Loaded only by the explicit Free City observatory entry points. Historical
// cityLab.trial/records retain their existing workload and measurement contract.
import {StreetView} from '../city/view.js';
import {restoreRun} from '../city/state.js';
import {encodeSave,decodeSave} from '../city/save.js';
import {sizeTrialCanvas} from './trial-size.js';
import {completedCampaign,prepareCity,visit,walkTo,accept,job,cityAction,boardCar,driveTo} from './free-city-fixtures.js';
import {C,check} from './fixture.js';

export const FREE_CITY_OBSERVATORY='sec-205-city-observatory.v1';
const WORKS=Object.freeze(['traversal','interior','encounter','road','air']);
const now=()=>performance.now(),frame=()=>new Promise(requestAnimationFrame);
const hex=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
const digest=text=>hex(new TextEncoder().encode(text));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
let records=null;
function face(run,yaw){
 for(let i=0;i<20&&Math.abs(wrap(yaw-run.state.yaw))>.004;i++)run.step([0,0,Math.max(-127,Math.min(127,Math.round(wrap(yaw-run.state.yaw)/.004))),0,0,0,0,0,0,0]);
 check(Math.abs(wrap(yaw-run.state.yaw))<=.004,'Observatory camera heading');
}
export function freeRecords(){
 if(records)return records;
 let run=completedCampaign();const next={};
 walkTo(run,[0,44]);face(run,0);next.traversal=run.exportRun();
 visit(run,'guild-office');face(run,0);next.interior=run.exportRun();
 run=prepareCity(completedCampaign());accept(run,'recovery');walkTo(run,[-10,50]);face(run,Math.PI);next.encounter=run.exportRun();
 cityAction(run,{op:'cancel',contractId:job(run,'recovery').id});
 accept(run,'escort');boardCar(run);driveTo(run,[0,38]);next.road=run.exportRun();
 run.step(C.use);check(run.state.mode==='ground','Observatory road exit');walkTo(run,[2.6,-23.4]);run.step(C.use);check(run.state.mode==='air','Observatory air entry');
 for(let i=0;i<200&&run.state.aircraft.altitude<24;i++)run.step(C.up);
 check(run.state.aircraft.altitude>=24,'Observatory climb');
 for(let i=0;i<1000&&run.state.position[1]<30;i++)run.step(C.back);
 check(run.state.position[1]>=30,'Observatory aerial city traversal');
 for(let i=0;i<20&&run.state.aircraft.speed!==0;i++)run.step(C.brake);
 check(run.state.aircraft.speed===0&&run.state.aircraft.hull===100,'Observatory aircraft integrity');next.air=run.exportRun();
 records=Object.freeze(next);return records;
}
function input(work,index){
 const turn=index%2?1:-1;
 return [0,work==='interior'?0:work==='road'||work==='air'?-1:1,turn,0,0,0,0,0,0,0];
}
export async function freeTrial({work,width=960,retain=false,method='sync',profile='enhanced',warmup=8,samples=32,capture=false}={}){
 if(!WORKS.includes(work)||![960,1920].includes(width)||typeof retain!=='boolean'||!['submit','sync'].includes(method)||!['low','enhanced'].includes(profile)||!Number.isInteger(warmup)||warmup<4||warmup>32||!Number.isInteger(samples)||samples<12||samples>120||typeof capture!=='boolean')throw Error('Invalid Free City trial');
 const canvas=document.querySelector('#frame'),raw=freeRecords()[work],size=sizeTrialCanvas(canvas,width),started=now(),run=restoreRun(raw),restoreMs=now()-started;
 const row={identity:FREE_CITY_OBSERVATORY,work,width,height:size.height,dpr:size.dpr,cssWidth:size.cssWidth,cssHeight:size.cssHeight,profile,retain,method,warmup,requestedSamples:samples,
  fixture:await digest(raw),seed:JSON.parse(raw).seed,restoreMs,worldBoxes:run.world.boxes.length,startTick:run.state.tick,samples:[],status:'running'};
 let view=null,r=null;
 try{
  const start=now();view=new StreetView(canvas,{retain,profile,geometry:run.world,freeCity:true});r=view.renderer;
  const gl=r.gl,ext=gl.getExtension('WEBGL_debug_renderer_info'),counts={calls:0,vertices:0,uploads:0},draw=r.draw.bind(r),update=r.update.bind(r);
  r.draw=mesh=>{draw(mesh);counts.calls++;counts.vertices+=mesh.count;};
  r.update=(mesh,vertices)=>{update(mesh,vertices);counts.uploads++;};
  Object.assign(row,{assetMs:now()-start,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),vendor:ext&&gl.getParameter(ext.UNMASKED_VENDOR_WEBGL),
   resourcesAtCreate:r.meshes.size,peakResources:r.meshes.size,staticMaterialBytes:view.surfaces.byteBudget,
   contextAttributes:gl.getContextAttributes(),heapBefore:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize,limit:performance.memory.jsHeapSizeLimit}:null});
  let last=null;
  for(let j=0;j<warmup+samples;j++){
   const stamp=await frame(),a=now(),c=input(work,j),b=now(),s=run.step(c),d=now();
   counts.calls=counts.vertices=counts.uploads=0;
   view.draw(s,work==='air'?{camera:[Math.PI,-.55]}:{});
   if(method==='sync'){gl.finish();gl.readPixels(width>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));}
   const end=now();
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==size.height)throw Error('Invalid Free City render observation');
   row.peakResources=Math.max(row.peakResources,r.meshes.size);
   if(j>=warmup)row.samples.push({input:b-a,tick:d-b,render:end-d,raf:stamp-last,...counts,resources:r.meshes.size,
    activeNPCs:s.patrols.filter(n=>n.hp>0).length+s.encounters.filter(n=>n.hp>0&&n.status==='active').length});
   last=stamp;
  }
  row.drawingBuffer={width:gl.drawingBufferWidth,height:gl.drawingBufferHeight};row.endTick=run.state.tick;
  // Readback and replay oracles are outside timed intervals. Screenshots are
  // actual canvas pixels from this rendered state, never generated artwork.
  const pixels=new Uint8Array(width*size.height*4);gl.readPixels(0,0,width,size.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.getError()!==gl.NO_ERROR||!pixels.some((n,i)=>i%4!==3&&n>30))throw Error('Blank Free City framebuffer');
  if(capture)row.capturePng=canvas.toDataURL('image/png');
  row.pixels=await hex(pixels);let t=now();const replay=run.exportRun();restoreRun(replay);row.replayVerifyMs=now()-t;row.replay=await digest(replay);
  t=now();decodeSave(encodeSave(run));row.saveRoundtripMs=now()-t;
  row.heapAfter=performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize,limit:performance.memory.jsHeapSizeLimit}:null;
  row.status='pass';
 }catch(error){row.status='failed';row.error={name:error.name,message:error.message};}
 finally{
  if(view){view.dispose();row.meshesAfterDispose=r.meshes.size;if(r.meshes.size){row.status='failed';row.error={message:'Free City meshes survived teardown'};}}
 }
 return row;
}
