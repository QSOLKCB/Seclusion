// SPDX-License-Identifier: Apache-2.0
import {StreetView} from '../city/view.js';
import {Seclusion,restoreRun} from '../city/state.js';
import {Input} from '../city/input.js';
import {encodeSave,decodeSave} from '../city/save.js';
import {FoundryRun,verifyFoundry} from '../foundry/run.js';
import {starterPack,compilePack} from '../foundry/pack.js';
import {HybridView} from '../../vendor/fpsjs/modules/sdk/index.js';
import {createRoadMesh,drawFoundry} from '../foundry/render.js';
import {sizeTrialCanvas} from './trial-size.js';
import {cityFixtures} from './city-fixtures.js';
import {MachineAudio} from '../music/player.js';
import {effect} from '../music/score.js';

const canvas=document.querySelector('#frame'),records=cityFixtures(),pack=starterPack(),scene=compilePack(pack).scene;
const now=()=>performance.now(),frame=()=>new Promise(requestAnimationFrame);
const hex=data=>crypto.subtle.digest('SHA-256',data).then(b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join(''));
const digest=text=>hex(new TextEncoder().encode(text));
async function trial({work,width,retain,method,profile='low'}){
 if(!['ground','combat','street','air','foundry','exchange'].includes(work)||![960,1920].includes(width)||!['submit','sync'].includes(method)||!['low','enhanced'].includes(profile)||typeof retain!=='boolean')throw Error('Invalid trial');
 const size=sizeTrialCanvas(canvas,width);
 const foundry=work==='foundry',run=foundry?new FoundryRun(pack):Seclusion.continueLegacy(restoreRun(records[work])),input=new Input();
 let start=now();
 const view=foundry?new HybridView(canvas,scene):new StreetView(canvas,{retain,profile});
 const r=view.renderer,gl=r.gl;
 let row;
 try{
  const roadMesh=foundry?createRoadMesh(view,run.pack):null;
  const assetMs=now()-start;
  const counts={calls:0,vertices:0,uploads:0,roadDraws:0,roadVertices:0},draw=r.draw.bind(r),update=r.update.bind(r);
  r.draw=m=>{draw(m);counts.calls++;counts.vertices+=m.count;if(m===roadMesh){counts.roadDraws++;counts.roadVertices+=m.count;}};
  r.update=(m,v)=>{update(m,v);counts.uploads++;};
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  row={work,width,height:size.height,dpr:size.dpr,cssWidth:size.cssWidth,cssHeight:size.cssHeight,profile,retain,method,assetMs,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),samples:[],resources:r.meshes.size,roadMeshOwned:roadMesh!==null&&r.meshes.has(roadMesh),staticMaterialBytes:view.surfaces?.byteBudget??0};
  if(foundry&&!row.roadMeshOwned)throw Error('Foundry road mesh not owned');
  let last=null;
  for(let j=0;j<16;j++){
   const stamp=await frame(),t=now();
   input.mouse(j%2?1:-1,0);
   if(work==='combat'&&j===3)input.key('KeyF',true);
   const c=input.command(foundry?'ground':run.state.mode),u=now();
   const s=run.step(foundry?c.slice(0,5):c),v=now();
   counts.calls=counts.vertices=counts.uploads=counts.roadDraws=counts.roadVertices=0;
   if(foundry)drawFoundry(view,roadMesh,s);
   else view.draw(s,work==='air'?{camera:[Math.PI,-.55]}:{});
   if(method==='sync'){gl.finish();gl.readPixels(width>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));}
   const end=now();
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==width*9/16)throw Error('Invalid render observation');
   if(foundry&&(counts.roadDraws!==1||counts.roadVertices!==run.pack.roads.length*36))throw Error('Incomplete Foundry road submission');
   if(j>=4)row.samples.push({input:u-t,tick:v-u,render:end-v,raf:stamp-last,...counts});
   last=stamp;
  }
  // Full-frame oracle runs outside timed intervals.
  const pixels=new Uint8Array(width*gl.drawingBufferHeight*4);
  gl.readPixels(0,0,width,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.getError()!==gl.NO_ERROR||!pixels.some((v,i)=>i%4!==3&&v>30))throw Error('Readback rejected or blank');
  row.pixels=await hex(pixels);start=now();const replay=run.exportRun();
  if(foundry)verifyFoundry(replay);else restoreRun(replay);
  row.replayVerifyMs=now()-start;row.replay=await digest(replay);
  if(!foundry){start=now();const save=encodeSave(run);decodeSave(save);row.saveRoundtripMs=now()-start;}
 }finally{view.dispose();if(row)row.meshesAfterDispose=r.meshes.size;}
 if(row.meshesAfterDispose)throw Error('Meshes survived teardown');return row;
}
async function sound(){
 const audio=new MachineAudio(),start=now();
 try{const ready=await audio.enable(),after=now();const pcm=effect('shot').renderAll();return {ready,initializeMs:after-start,synthesisMs:now()-after,samples:pcm.length};}
 finally{audio.dispose();}
}
// Lazy, separately versioned Free City workloads cannot alter historical trials.
const freeModule=()=>import('./free-city-performance.js');
window.cityLab=Object.freeze({trial,records,sound,freeRecords:async()=> (await freeModule()).freeRecords(),freeTrial:async args=> (await freeModule()).freeTrial(args)});
const status=document.querySelector('#result');
status.textContent='Ready';
document.querySelector('#measure').onclick=async()=>{try{const t=await trial({work:'ground',width:960,retain:false,method:'sync'});status.textContent=t.samples.length+' samples · '+t.renderer;}catch(e){status.textContent=e.message;}};
