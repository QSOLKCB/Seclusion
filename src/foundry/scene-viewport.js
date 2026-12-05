// SPDX-License-Identifier: Apache-2.0
import {Renderer,boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {OrbitCamera} from '../../vendor/fpsjs/modules/sdk/index.js';
import {CELL,MATERIALS} from './pack.js';
import {finishVertices} from './material-finishes.js';
import {roadVertices} from './render.js';
import {hitDistance} from '../city/combat.js';
import {machineModel} from '../machines/models.js';

const colors={road:[.26,.31,.35], machine:[.92,.61,.30], equipment:[.79,.73,.48], marker:[.62,.69,.75],
  spawn:[.52,.84,.76], contact:[.80,.68,.45], terminal:[.34,.73,.74], cache:[.83,.63,.38],
  garage:[.90,.56,.31],pad:[.64,.67,.91],waypoint:[.47,.68,.96],exit:[.53,.85,.51],encounter:[.89,.38,.37]};
const highlight=[1,.91,.53], collision=[.94,.54,.33];
const triggerRadius=site=>site.kind==='garage'||site.kind==='pad'?3.5:2;
const css=rgb=>'rgb('+rgb.map(v=>Math.round(v*255)).join(',')+')';
export const collections=['city.roads','city.buildings','city.markers','placements','sites'];
export const rows=(doc,key)=>key.startsWith('city.')?doc.city[key.slice(5)]:doc[key];
const same=(a,b)=>a&&b&&a.collection===b.collection&&a.id===b.id;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export function placementBox(b,p){
  const [x,y,z]=b.center,[w,h,d]=b.size,t=p.turn;
  return {center:[(p.x+.5)*CELL+[x,z,-x,-z][t],y,(p.z+.5)*CELL+[z,-x,-z,x][t]],
    size:t%2?[d,h,w]:[w,h,d],color:MATERIALS[b.material]};
}
// Editor projection also works between draft edits when the mission graph is incomplete.
export function sceneObjects(chapter){
  const result=[],assets=new Map(chapter.assets.map(a=>[a.id,a]));
  for(const collection of collections){
    for(const entity of rows(chapter,collection)){
      const {x,z,w=1,h=1}=entity;
      const at=[(x+w/2)*CELL,0,(z+h/2)*CELL],item={collection,id:entity.id,entity,label:entity.label??entity.id,boxes:[],at};
      const box=(center,size,color)=>item.boxes.push({center,size,color});
      switch(collection){
        case 'city.roads': box([at[0],.005,at[2]],[w*CELL,.01,h*CELL],colors.road);break;
        case 'city.buildings':box([at[0],entity.height/2,at[2]],[w*CELL,entity.height,h*CELL],MATERIALS[entity.material]);item.solid=true;break;
        case 'city.markers':box([at[0],.11,at[2]],[.66,.22,.66],colors.marker);break;
        case 'placements':{
          const a=assets.get(entity.asset);item.asset=a;
          if(a?.kind==='prop'){item.boxes=a.boxes.map(b=>placementBox(b,entity));item.solid=true;}
          else {box([at[0],.55,at[2]],a?.kind==='machine'?[1.7,1.1,2.8]:[.7,.8,.7],colors[a?.kind]??colors.marker);}
          break;
        }
        case 'sites':{
          const y=entity.altitude||0;at[1]=y;
          box([at[0],y+.35,at[2]],[1.05,.7,1.05],colors[entity.kind]??colors.spawn);break;
        }
      }
      result.push(item);
    }
  }
  return result;
}
function wire(out,b,color){
  const ext=b.size.map(n=>n*.5+.025);
  for(let axis=0;axis<3;axis++){
    const j=(axis+1)%3,k=(axis+2)%3;
    for(const u of [-1,1])for(const v of [-1,1])for(const end of [-1,1]){
      const p=[...b.center];p[axis]+=end*ext[axis];p[j]+=u*ext[j];p[k]+=v*ext[k];out.push(...p,...color);
    }
  }
}
function pathEdges(chapter){
  const nodes=new Map(chapter.nodes.map(n=>[n.id,n])),sites=new Map(chapter.sites.map(s=>[s.id,s])),paths=[];
  for(const n of chapter.nodes){
    const start=sites.get(n.site);if(!start)continue;
    const dest=[n.next,n.guild,n.circuit].filter(Boolean),visited=new Set();
    while(dest.length){
      const id=dest.pop(),target=nodes.get(id);if(!target||visited.has(id))continue;visited.add(id);
      const end=sites.get(target.site);
      if(end&&end.id!==start.id)paths.push([start,end]);
      else if(!end&&target.op==='branch')dest.push(target.yes,target.no);
    }
  }
  return paths;
}
export function bindSceneViewport(plan,space,{getChapter,getSelection,onPick,onCell,onMove,getSnap,onError,onViewChange=()=>{}}){
  const ac=new AbortController(),on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:ac.signal});
  const ctx=plan.getContext('2d'),orbit=new OrbitCamera(),layers={routes:true,triggers:true,collision:false};
  let gpu=null,surfaces=null,lines=null,view='plan',disposed=false,source=null,objects=[],paths=[],selection=null;
  let metric=null,cursor=null,drag=null,cellSize=null,previousGrid='',click3d=null;
  let lost=false,restoreView='plan';
  function visible(o){return (layers.triggers||o.collection!=='sites')&&(layers.routes||o.collection!=='city.markers');}
  function drawPlan(){
    if(disposed||!source||view!=='plan')return;
    const rect=plan.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    const ratio=Math.min(globalThis.devicePixelRatio||1,2),w=rect.width,h=rect.height;
    if(plan.width!==Math.floor(w*ratio)||plan.height!==Math.floor(h*ratio)){plan.width=Math.floor(w*ratio);plan.height=Math.floor(h*ratio);}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#112026';ctx.fillRect(0,0,w,h);
    const grid=source.city.grid,size=Math.min((w-44)/grid.width,(h-42)/grid.height),ox=(w-grid.width*size)/2,oz=(h-grid.height*size)/2;
    metric={size,ox,oz};cellSize=size/CELL;const X=v=>ox+v*cellSize,Z=v=>oz+v*cellSize;
    ctx.fillStyle='#203238';ctx.fillRect(ox,oz,grid.width*size,grid.height*size);
    for(const road of source.city.roads){
      ctx.fillStyle=css(colors.road);ctx.fillRect(ox+road.x*size,oz+road.z*size,road.w*size,road.h*size);
    }
    ctx.lineWidth=1;ctx.strokeStyle='rgba(137,166,166,.21)';ctx.beginPath();
    for(let x=0;x<=grid.width;x++){ctx.moveTo(ox+x*size,oz);ctx.lineTo(ox+x*size,oz+grid.height*size);}
    for(let z=0;z<=grid.height;z++){ctx.moveTo(ox,oz+z*size);ctx.lineTo(ox+grid.width*size,oz+z*size);}
    ctx.stroke();
    ctx.setLineDash([6,5]);ctx.strokeStyle='#698180';
    for(const d of source.city.districts)ctx.strokeRect(ox+d.x*size,oz+d.z*size,d.w*size,d.h*size);
    ctx.setLineDash([]);ctx.font='11px monospace';ctx.fillStyle='#b9cac8';
    for(let x=0;x<grid.width;x+=4)ctx.fillText(String(x),ox+x*size+1,oz-5);
    for(let z=0;z<grid.height;z+=4)ctx.fillText(String(z),ox-19,oz+z*size+10);
    for(const o of objects.filter(visible)){
      if(o.collection==='city.roads')continue;
      for(const b of o.boxes){
        const [x,,z]=b.center,[bw,,bh]=b.size,px=X(x-bw/2),pz=Z(z-bh/2);
        ctx.fillStyle=css(b.color);ctx.fillRect(px,pz,Math.max(2,bw*cellSize),Math.max(2,bh*cellSize));
        if(o.solid&&layers.collision){ctx.strokeStyle=css(collision);ctx.strokeRect(px,pz,bw*cellSize,bh*cellSize);}
      }
    }
    if(layers.routes){
      ctx.strokeStyle='#93b7b4';ctx.setLineDash([4,5]);ctx.beginPath();
      for(const [a,b] of paths){ctx.moveTo(ox+(a.x+.5)*size,oz+(a.z+.5)*size);ctx.lineTo(ox+(b.x+.5)*size,oz+(b.z+.5)*size);}
      ctx.stroke();ctx.setLineDash([]);
    }
    for(const o of objects.filter(visible)){
      if(o.collection==='sites'&&layers.triggers){
        const s=o.entity,px=X(o.at[0]),pz=Z(o.at[2]);ctx.strokeStyle=css(colors[s.kind]??colors.spawn);
        ctx.beginPath();ctx.arc(px,pz,triggerRadius(s)*cellSize,0,Math.PI*2);ctx.stroke();
        if(s.altitude){ctx.fillStyle='#e2edfb';ctx.fillText(s.altitude+'m',px+4,pz-6);}
        if(same(o,selection)){
          const label=s.label+' · '+s.kind,tw=ctx.measureText(label).width,lx=clamp(px+8,2,w-tw-8),ly=clamp(pz-14,14,h-4);
          ctx.fillStyle='#14292f';ctx.fillRect(lx-3,ly-12,tw+6,15);ctx.fillStyle='#f6e7ab';ctx.fillText(label,lx,ly);
        }
      }
      if(same(o,selection)){
        ctx.strokeStyle=css(highlight);ctx.lineWidth=2;
        for(const b of o.boxes){const [x,,z]=b.center,[bw,,bh]=b.size;ctx.strokeRect(X(x-bw/2)-2,Z(z-bh/2)-2,bw*cellSize+4,bh*cellSize+4);}
        ctx.lineWidth=1;
      }
    }
    const point=drag?.to??cursor;if(point){
      ctx.strokeStyle='#fff4c2';ctx.setLineDash([2,3]);ctx.strokeRect(ox+point.x*size,oz+point.z*size,size,size);ctx.setLineDash([]);
    }
  }
  function rebuild(){
    if(!gpu)return;
    const grid=source.city.grid,w=grid.width*CELL,d=grid.height*CELL,solid=[],line=[];
    boxVertices([w/2,-.09,d/2],[w,.12,d],[.13,.19,.21],solid);
    const roads=roadVertices(source.city);for(const v of roads)solid.push(v);
    for(const o of objects.filter(visible)){
      if(o.asset?.kind==='machine'){
        const p=o.entity,mesh=machineModel(o.asset.build),c=Math.cos(p.turn*Math.PI/2),s=Math.sin(p.turn*Math.PI/2);
        for(let i=0;i<mesh.length;i+=6)solid.push(o.at[0]+mesh[i]*c+mesh[i+2]*s,mesh[i+1]+.35,o.at[2]-mesh[i]*s+mesh[i+2]*c,mesh[i+3],mesh[i+4],mesh[i+5]);
      }
      for(const [index,b] of o.boxes.entries()){
        if(o.solid)finishVertices(solid,b,o.asset?o.asset.boxes[index].material:o.entity.material);
        if(o.collection!=='city.roads'&&o.asset?.kind!=='machine')boxVertices(b.center,b.size,b.color,solid);
        if(same(o,selection)||layers.collision&&o.solid)wire(line,b,same(o,selection)?highlight:collision);
      }
      if(layers.triggers&&o.collection==='sites'){
        const [x,y,z]=o.at,r=triggerRadius(o.entity),tint=colors[o.entity.kind]??colors.spawn,n=24;
        for(let i=0;i<n;i++)for(const turn of [i,i+1]){
          const a=turn*2*Math.PI/n;line.push(x+r*Math.cos(a),y+.09,z+r*Math.sin(a),...tint);
        }
        if(y>0)line.push(x,0,z,...tint,x,y,z,...tint);
      }
    }
    if(layers.routes)for(const ends of paths)for(const s of ends)line.push((s.x+.5)*CELL,s.altitude+.27,(s.z+.5)*CELL,.68,.80,.77);
    gpu.update(surfaces,solid);gpu.update(lines,line);space.dataset.meshes=String(gpu.meshes.size);
  }
  function drawSpace(){
    if(!source||view!=='space'||!gpu||!space.clientWidth)return;
    const pose=orbit.pose();gpu.begin(pose.position,pose.orientation,{fov:.95,fog:.0015});
    gpu.draw(surfaces);gpu.draw(lines);
  }
  function fit(){
    if(!source)return;
    const {width,height}=source.city.grid;orbit.target=[width*CELL/2,1.5,height*CELL/2];
    orbit.yaw=.43;orbit.pitch=-.72;orbit.distance=Math.hypot(width,height)*CELL*1.17;drawSpace();
  }
  function refresh(forceGeometry=false){
    if(disposed)return;
    const c=getChapter(),s=getSelection(),grid=c.city.grid.width+'x'+c.city.grid.height,changed=c!==source;
    if(changed){source=c;objects=sceneObjects(c);paths=pathEdges(c);}
    const selectedChanged=!same(selection,s)&&(selection||s);selection=s;
    if(grid!==previousGrid){previousGrid=grid;fit();}
    if((forceGeometry||changed||selectedChanged)&&gpu)rebuild();
    if(view==='plan')drawPlan();else drawSpace();
  }
  function clearGpu(){
    orbit.detach();gpu?.dispose();gpu=null;surfaces=null;lines=null;space.dataset.meshes='0';
  }
  function setView(mode){
    if(mode==='space'&&lost){onError('3D context unavailable. Continue editing in district plan.');return false;}
    if(mode==='space'&&!gpu){
      try{
        gpu=new Renderer(space);surfaces=gpu.mesh([]);lines=gpu.mesh([],'lines');
        orbit.attach(space,drawSpace);rebuild();
      }catch(error){clearGpu();onError(error.message);return false;}
    }
    view=mode;plan.hidden=view!=='plan';space.hidden=view!=='space';refresh();onViewChange(mode);return true;
  }
  on(space,'webglcontextlost',event=>{
    event.preventDefault();lost=true;restoreView=view;clearGpu();setView('plan');
    onError('3D context lost. District plan is available while graphics recover.');
  });
  on(space,'webglcontextrestored',()=>{
    lost=false;
    if(setView('space')){
      if(restoreView==='plan')setView('plan');
      onError('3D context restored.');
    }
  });
  function cell(e){
    if(!metric)return null;
    const r=plan.getBoundingClientRect(),{size,ox,oz}=metric;
    const x=Math.floor((e.clientX-r.left-ox)/size),z=Math.floor((e.clientY-r.top-oz)/size);
    if(x<0||z<0||x>=source.city.grid.width||z>=source.city.grid.height)return null;
    return {x,z};
  }
  function pickPlan(e){
    const r=plan.getBoundingClientRect(),wx=(e.clientX-r.left-metric.ox)/cellSize,wz=(e.clientY-r.top-metric.oz)/cellSize;
    return objects.findLast(o=>visible(o)&&o.boxes.some(b=>Math.abs(wx-b.center[0])<=Math.max(.52,b.size[0]/2)&&Math.abs(wz-b.center[2])<=Math.max(.52,b.size[2]/2)));
  }
  function snapped(x,z){const step=getSnap(),{width,height}=source.city.grid;
    return {x:clamp(Math.round(x/step)*step,0,width-1),z:clamp(Math.round(z/step)*step,0,height-1)};}
  on(plan,'pointerdown',e=>{
    if(e.button!==0||drag)return;
    const at=cell(e);if(!at)return;
    plan.focus();const hit=pickPlan(e);cursor=snapped(at.x,at.z);onCell(cursor);
    if(hit){onPick({collection:hit.collection,id:hit.id});drag={id:e.pointerId,hit,start:at,to:null};plan.setPointerCapture(e.pointerId);}
    drawPlan();
  });
  on(plan,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;const at=cell(e);if(!at)return;
    const {hit,start}=drag;drag.to=snapped(hit.entity.x+at.x-start.x,hit.entity.z+at.z-start.z);drawPlan();
  });
  function cancel(){if(!drag)return;const id=drag.id;drag=null;if(plan.hasPointerCapture(id))plan.releasePointerCapture(id);drawPlan();}
  on(plan,'pointerup',e=>{if(drag?.id!==e.pointerId)return;const {hit,to}=drag;cancel();
    if(to&&(to.x!==hit.entity.x||to.z!==hit.entity.z))onMove({collection:hit.collection,id:hit.id},to);});
  on(plan,'pointercancel',cancel);on(plan,'lostpointercapture',cancel);
  on(plan,'keydown',e=>{if(e.key==='Escape')cancel();});
  // Orbit gestures and selection share a pointer. Only an un-dragged click picks a solid.
  on(space,'pointerdown',e=>{if(e.button===0)click3d=[e.clientX,e.clientY];});
  on(space,'pointerup',e=>{
    if(!click3d||Math.hypot(click3d[0]-e.clientX,click3d[1]-e.clientY)>4){click3d=null;return;}
    click3d=null;const rect=space.getBoundingClientRect(),fx=(2*(e.clientX-rect.left)/rect.width-1)*rect.width/rect.height*Math.tan(.95/2),
      fy=(1-2*(e.clientY-rect.top)/rect.height)*Math.tan(.95/2),sy=Math.sin(orbit.yaw),cy=Math.cos(orbit.yaw),sp=Math.sin(orbit.pitch),cp=Math.cos(orbit.pitch);
    const localZ=fy*sp-cp,dir=[fx*cy+localZ*sy,fy*cp+sp,-fx*sy+localZ*cy],eye=orbit.pose().position;
    let best=Infinity,hit;
    for(const o of objects.filter(visible))for(const b of o.boxes){
      const min=b.center.map((v,k)=>v-b.size[k]/2),max=b.center.map((v,k)=>v+b.size[k]/2);
      const distance=hitDistance(eye,dir,min,max,best);
      if(distance<best){best=distance;hit=o;}
    }
    if(hit)onPick({collection:hit.collection,id:hit.id});
  });
  on(space,'pointercancel',()=>{click3d=null;});
  const observer=new ResizeObserver(()=>{if(view==='plan')drawPlan();else drawSpace();});observer.observe(plan.parentElement);
  return {refresh,setView,fit,setCursor(at){cursor=at;drawPlan();},setLayer(name,enabled){layers[name]=enabled;refresh(true);},
    dispose(){disposed=true;cancel();observer.disconnect();ac.abort();clearGpu();}};
}
