// SPDX-License-Identifier: Apache-2.0
import {HybridView,GroundClock,orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {FoundryDraft,starterPack,serializePack,boundedJSON,PACK_BYTES,CELL,MATERIALS} from './pack.js';
import {FoundryRun,verifyFoundry,RUN_BYTES} from './run.js';
const $=id=>document.getElementById(id),canvas=$('view'),map=$('map'),ctx=map.getContext('2d'),clock=new GroundClock(),keys=new Set();
const editor=new FoundryDraft();let run=new FoundryRun(editor.accepted),view=null,roadMesh=null,active=false,frame=0,previous=0,use=0,packRead=0,replayRead=0,contextLost=false;
const report=s=>{$('status').textContent=s;},edit=s=>{$('edit-status').textContent=s;},ended=()=>run.state.phase!=='running';
function hud(){
 const s=run.state,pack=run.pack,all=(1<<pack.mission.relays.length)-1;
 Object.assign($('state').dataset,{tick:s.ticks,phase:s.phase,mask:s.mask,x:s.position[0],z:s.position[1]});
 $('state').textContent=(ended()?s.phase:active?'Live':'Paused')+' · tick '+s.ticks+' · '+pack.title;
 $('objective').textContent=s.phase==='extracted'?'Mission extracted':s.phase==='timeout'?'Tick budget exhausted':s.mask===all?'Reach extraction marker':'Activate relays · '+pack.mission.relays.filter((_,i)=>s.mask&(1<<i)).length+'/'+pack.mission.relays.length;
 $('play').textContent=active?'Pause':s.ticks?'Resume':'Start';$('play').disabled=!view||ended();
}
function chart(){
 const p=editor.accepted,w=p.grid.width,h=p.grid.height,scale=Math.min(500/w,500/h),ox=(512-w*scale)/2,oz=(512-h*scale)/2;return {p,scale,ox,oz};
}
function drawMap(){
 if(!ctx)return;const {p,scale,ox,oz}=chart(),x=n=>ox+n*scale,z=n=>oz+n*scale;
 ctx.fillStyle='#0a151d';ctx.fillRect(0,0,512,512);
 ctx.fillStyle='#17272d';ctx.fillRect(ox,oz,p.grid.width*scale,p.grid.height*scale);
 for(const r of p.roads){ctx.fillStyle='#526269';ctx.fillRect(x(r.x),z(r.z),r.w*scale,r.h*scale);}
 for(const b of p.buildings){ctx.fillStyle='rgb('+MATERIALS[b.material].map(v=>Math.round(v*255)).join(',')+')';ctx.fillRect(x(b.x),z(b.z),b.w*scale,b.h*scale);}
 ctx.strokeStyle='#9db8b8';ctx.setLineDash([4,3]);for(const d of p.districts)ctx.strokeRect(x(d.x),z(d.z),d.w*scale,d.h*scale);ctx.setLineDash([]);
 ctx.font='10px monospace';for(const m of p.markers){
  const idx=p.mission.relays.indexOf(m.id),done=idx>=0&&Boolean(run.state.mask&(1<<idx));
  ctx.fillStyle=m.id===p.mission.spawn?'#83bdfa':m.id===p.mission.exit?'#81e6c5':done?'#81e6c5':'#efb06a';ctx.fillRect(x(m.x+.5)-3,z(m.z+.5)-3,6,6);
  ctx.fillStyle='#f4efdf';ctx.fillText(m.id,x(m.x+.5)+5,z(m.z+.5)-4);
 }
 const s=run.state;ctx.fillStyle='#a0ffef';ctx.beginPath();ctx.arc(x(s.position[0]/CELL),z(s.position[1]/CELL),3,0,Math.PI*2);ctx.fill();
}
function draw(){if(view){const s=run.state;view.setRelays(s.mask);view.draw([s.position[0],1.59,s.position[1]],orientation(s.yaw,s.pitch),'mesh');if(roadMesh)view.renderer.draw(roadMesh);}drawMap();}
function pause(){active=false;cancelAnimationFrame(frame);clock.setPaused(true);keys.clear();use=0;hud();}
function fail(e){pause();report(String(e.message||e));}
function render(){try{draw();}catch(e){fail(e);}}
function tick(){if(ended())return;const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));run.step([axis('KeyD','KeyA'),axis('KeyW','KeyS'),8*axis('ArrowLeft','ArrowRight'),6*axis('KeyI','KeyK'),use]);use=0;}
function loop(now){if(!active)return;try{clock.advance(Math.max(0,(now-previous)/1000),tick);previous=now;draw();hud();if(ended()){pause();report('Playtest '+run.state.phase+'. Export the replay.');}else frame=requestAnimationFrame(loop);}catch(e){fail(e);}}
function graphics(){
 if(contextLost)return;
 try{view?.dispose();view=null;roadMesh=null;view=new HybridView(canvas,run.world.scene);
  const roads=[];for(const r of run.pack.roads)boxVertices([(r.x+r.w/2)*CELL,.005,(r.z+r.h/2)*CELL],[r.w*CELL,.01,r.h*CELL],[.26,.31,.35],roads);
  roadMesh=view.renderer.mesh(roads);draw();hud();
 }catch(e){try{view?.dispose();}catch{}view=null;roadMesh=null;fail(e);}
}
function showAccepted(){const p=editor.accepted;$('accepted').textContent=p.title+' · '+p.grid.width+' × '+p.grid.height+' tiles · '+p.districts.length+' districts · '+p.buildings.length+' buildings';}
function syncMission(p){$('mission-title').value=p.mission.title;$('spawn').value=p.mission.spawn;$('relays').value=p.mission.relays.join(', ');$('exit').value=p.mission.exit;}
function setDraft(p){$('draft').value=serializePack(p);syncMission(p);}
function touchDraft(){++packRead;edit('Draft changed. Validate & apply to update accepted city.');}
function alter(fn){
 ++packRead;try{const p=boundedJSON($('draft').value);fn(p);const text=JSON.stringify(p,null,2)+'\n';if(new TextEncoder().encode(text).length>PACK_BYTES)throw Error('Draft byte budget exceeded');$('draft').value=text;edit('Draft changed. Validate & apply.');}catch(e){edit(e.message);}
}
map.addEventListener('click',e=>{const b=map.getBoundingClientRect(),{p,scale,ox,oz}=chart();const x=Math.floor(((e.clientX-b.left)*512/b.width-ox)/scale),z=Math.floor(((e.clientY-b.top)*512/b.height-oz)/scale);if(x<0||z<0||x>=p.grid.width||z>=p.grid.height)return;$('x').value=x;$('z').value=z;const d=p.districts.find(d=>x>=d.x&&x<d.x+d.w&&z>=d.z&&z<d.z+d.h);if(d)$('district').value=d.id;});
$('put').onclick=()=>alter(p=>{
 const kind=$('kind').value,id=$('entity-id').value,district=$('district').value,x=Number($('x').value),z=Number($('z').value),w=Number($('w').value),h=Number($('h').value);
 if(!['buildings','roads','markers','districts'].includes(kind)||!Array.isArray(p[kind]))throw Error('Draft entity list missing');
 const row=kind==='districts'?{id,name:$('district-name').value,x,z,w,h}:kind==='markers'?{id,district,x,z}:kind==='roads'?{id,district,x,z,w,h}:{id,district,x,z,w,h,height:Number($('height').value),material:$('material').value};
 const at=p[kind].findIndex(o=>o?.id===id);if(at<0)p[kind].push(row);else p[kind][at]=row;
});
$('remove').onclick=()=>alter(p=>{const kind=$('kind').value;if(!['buildings','roads','markers','districts'].includes(kind)||!Array.isArray(p[kind]))throw Error('Draft entity list missing');p[kind]=p[kind].filter(o=>o?.id!==$('entity-id').value);});
$('mission').onclick=()=>alter(p=>{p.mission={title:$('mission-title').value,spawn:$('spawn').value,relays:$('relays').value.split(',').map(x=>x.trim()).filter(Boolean),exit:$('exit').value};});
$('draft').addEventListener('input',touchDraft);
$('revert').onclick=()=>{++packRead;setDraft(editor.accepted);edit('Draft restored from accepted city.');};
$('starter').onclick=()=>{++packRead;setDraft(starterPack());edit('Starter loaded into draft only.');};
$('apply').onclick=()=>{++packRead;try{const p=editor.apply($('draft').value);++replayRead;pause();run=new FoundryRun(p);clock.reset();setDraft(p);showAccepted();edit('Accepted · scene and mission validated.');graphics();hud();}catch(e){edit('Rejected · '+e.message+' · last accepted city retained.');}};
function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('export-pack').onclick=()=>download(editor.accepted.id+'.json',serializePack(editor.accepted));
$('import-pack').onchange=async e=>{const f=e.target.files[0],token=++packRead;e.target.value='';if(!f)return;try{if(f.size>PACK_BYTES)throw Error('Pack byte budget exceeded');const text=await f.text();if(token!==packRead)return;boundedJSON(text);$('draft').value=text;edit('Imported draft. Validate & apply before playtesting.');}catch(error){if(token===packRead)edit(error.message);}};
$('export-run').onclick=()=>download(editor.accepted.id+'-run.json',run.exportRun());
$('import-run').onchange=async e=>{const token=++replayRead,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>RUN_BYTES)throw Error('Replay byte budget exceeded');const text=await f.text();if(token!==replayRead)return;const s=verifyFoundry(text);report('Verified '+s.ticks+' ticks · '+s.phase);}catch(error){if(token===replayRead)report(error.message);}};
$('reset').onclick=()=>{pause();++replayRead;run=new FoundryRun(editor.accepted);clock.reset();report('');render();hud();};
$('play').addEventListener('pointerdown',e=>{if(active&&e.button===0&&e.isPrimary)e.preventDefault();});
$('play').onclick=()=>{if(active){pause();return;}if(!view||ended())return;active=true;clock.setPaused(false);previous=performance.now();canvas.focus();hud();frame=requestAnimationFrame(loop);};
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyI','KeyK','KeyE']);
window.addEventListener('keydown',e=>{if(e.code==='Escape'&&active){pause();return;}if(!active||document.activeElement!==canvas||!codes.has(e.code))return;e.preventDefault();if(!e.repeat){keys.add(e.code);if(e.code==='KeyE')use=1;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);canvas.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;pause();view=null;roadMesh=null;hud();report('Graphics lost. Playtest paused.');});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;graphics();});
const observer=new ResizeObserver(render);observer.observe(canvas);
window.addEventListener('pagehide',e=>{pause();if(!e.persisted){++packRead;++replayRead;observer.disconnect();view?.dispose();view=null;roadMesh=null;}});
setDraft(editor.accepted);showAccepted();graphics();
