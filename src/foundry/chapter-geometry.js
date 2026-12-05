// SPDX-License-Identifier: Apache-2.0
import {CAR_RADIUS,FOOT_RADIUS} from '../city/spatial.js';
import {AIR_RADIUS,AIR_HALF_HEIGHT,PAD_HEIGHT,AIR_CEILING} from '../city/flight.js';
import {CELL} from './pack.js';

export const worldPoint=({x,z})=>Object.freeze([(x+.5)*CELL,(z+.5)*CELL]);
const checked=(p,length)=>Array.isArray(p)&&p.length===length&&p.every(Number.isFinite);
// Inclusive contact with a box expanded by the dimensions of the moving actor.
function hit(a,b,min,max,extent) {
  let entry=0,exit=1;
  for(let i=0;i<a.length;i++) {
    const lo=min[i]-extent[i], hi=max[i]+extent[i], delta=b[i]-a[i];
    if(delta===0) {if(a[i]<lo||a[i]>hi)return false;}
    else {
      const d1=(lo-a[i])/delta,d2=(hi-a[i])/delta;
      entry=Math.max(entry,Math.min(d1,d2));exit=Math.min(exit,Math.max(d1,d2));
      if(entry>exit)return false;
    }
  }
  return true;
}
export function chapterGeometry(city,world) {
  const {width,height}=city.grid, bounds=Object.freeze([0,0,width*CELL,height*CELL]);
  const inside=(p,r)=>p[0]>r&&p[1]>r&&p[0]<bounds[2]-r&&p[1]<bounds[3]-r;
  const roadCells=new Uint8Array(width*height);
  for(const road of city.roads) for(let z=road.z;z<road.z+road.h;z++) {
    roadCells.fill(1,z*width+road.x,z*width+road.x+road.w);
  }
  const onRoad=p=>checked(p,2)&&inside(p,0)&&Boolean(roadCells[Math.floor(p[1]/CELL)*width+Math.floor(p[0]/CELL)]);
  // Index the actual compiled instance bounds once. Eight-metre bins also bound
  // work per grid edge in a 64 x 64 district with hundreds of placed boxes.
  const bin=8,cols=Math.ceil(bounds[2]/bin),rowCount=Math.ceil(bounds[3]/bin);
  const bins=Array.from({length:cols*rowCount},()=>[]);
  function overlap(minX,minZ,maxX,maxZ,visit) {
    const x0=Math.max(0,Math.floor(minX/bin)),z0=Math.max(0,Math.floor(minZ/bin));
    const x1=Math.min(cols-1,Math.floor(maxX/bin)),z1=Math.min(rowCount-1,Math.floor(maxZ/bin));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++) if(visit(bins[z*cols+x]))return true;
    return false;
  }
  for(const box of world.boxes) {
    if(box.min[0]<0||box.min[2]<0||box.max[0]>bounds[2]||box.max[2]>bounds[3]||box.min[1]<-2||box.max[1]>40)throw new RangeError('Placed geometry outside chapter bounds');
    const ground=box.max[1]>0&&box.min[1]<1.8;
    const solid={box,ground,min:[box.min[0],box.min[2]],max:[box.max[0],box.max[2]]};
    overlap(...solid.min,...solid.max,group=>{group.push(solid);return false;});
  }
  function clearGround(a,b,radius,parked=[]) {
    if(!checked(a,2)||!checked(b,2)||!Number.isFinite(radius)||radius<0||radius>CAR_RADIUS||!inside(a,radius)||!inside(b,radius))return false;
    const extent=[radius,radius];
    if(parked.some(({position:p,radius:r})=>hit(a,b,[p[0]-r,p[1]-r],[p[0]+r,p[1]+r],extent)))return false;
    return !overlap(Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius,
      group=>group.some(s=>s.ground&&hit(a,b,s.min,s.max,extent)));
  }
  const airExtents=[AIR_RADIUS,AIR_HALF_HEIGHT,AIR_RADIUS];
  const airInside=p=>checked(p,3)&&inside([p[0],p[2]],AIR_RADIUS)&&p[1]>=PAD_HEIGHT&&p[1]<=AIR_CEILING;
  function clearAir(a,b,parkedRoad=null) {
    if(!airInside(a)||!airInside(b))return false;
    if(parkedRoad) {
      const [x,z]=parkedRoad;
      if(hit(a,b,[x-CAR_RADIUS,0,z-CAR_RADIUS],[x+CAR_RADIUS,1.47,z+CAR_RADIUS],airExtents))return false;
    }
    return !overlap(Math.min(a[0],b[0])-AIR_RADIUS,Math.min(a[2],b[2])-AIR_RADIUS,Math.max(a[0],b[0])+AIR_RADIUS,Math.max(a[2],b[2])+AIR_RADIUS,
      group=>group.some(s=>hit(a,b,s.box.min,s.box.max,airExtents)));
  }
  return Object.freeze({bounds,clearGround,clearAir,onRoad});
}

// Excluded districts occupy their whole vertical column. Clip the entire
// swept footprint, including diagonal corner crossings between allowed cells.
export function districtGeometry(base,excluded) {
  const walls=excluded.map(d=>({min:[d.x*CELL,d.z*CELL],max:[(d.x+d.w)*CELL,(d.z+d.h)*CELL]}));
  const open=(a,b,r)=>!walls.some(w=>hit(a,b,w.min,w.max,[r,r]));
  return Object.freeze({bounds:base.bounds,
    onRoad:p=>base.onRoad(p)&&open(p,p,0),
    clearGround:(a,b,r,parked=[])=>base.clearGround(a,b,r,parked)&&open(a,b,r),
    clearAir:(a,b,parked=null)=>base.clearAir(a,b,parked)&&open([a[0],a[2]],[b[0],b[2]],AIR_RADIUS)});
}

// The finite lattice uses the same edge queries as live movement. Vertical
// levels additionally include each authored waypoint's exact altitude.
function reachable(grid,start,levels,edge,valid,targets,metrics=null) {
  const {width,height}=grid,layerSize=width*height,count=layerSize*levels.length;
  const seen=new Uint8Array(count), todo=new Int32Array(count), remaining=new Set(targets);
  if(metrics)Object.assign(metrics,{levels:levels.length,states:count,queueBytes:seen.byteLength+todo.byteLength,expanded:0,edgesTested:0});
  const key=(x,z,l)=>l*layerSize+z*width+x;
  function point(x,z,l){const p=[(x+.5)*CELL,(z+.5)*CELL];return levels.length===1?p:[p[0],levels[l],p[1]];}
  const first=key(start.x,start.z,0);
  const source=point(start.x,start.z,0);
  if(!valid(source)||!edge(source,source))return seen;
  todo[0]=first;seen[first]=1;remaining.delete(first);
  for(let i=0,end=1;i<end&&remaining.size;i++) {
    if(metrics)metrics.expanded++;
    const current=todo[i],x=current%width,z=Math.floor(current/width)%height,l=Math.floor(current/layerSize),from=point(x,z,l);
    for(const [dx,dz,dl] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
      const nx=x+dx,nz=z+dz,nl=l+dl;
      if(nx<0||nx>=width||nz<0||nz>=height||nl<0||nl>=levels.length)continue;
      const k=key(nx,nz,nl);if(seen[k])continue;
      if(metrics)metrics.edgesTested++;
      const to=point(nx,nz,nl);
      if(valid(to)&&edge(from,to)) {todo[end++]=k;seen[k]=1;remaining.delete(k);}
    }
  }
  return seen;
}
export function checkRoutes(chapter,sites,geometry,scope=null) {
  const {width,height}=chapter.city.grid;
  const unique=kind=>Object.values(sites).find(s=>s.kind===kind);
  const spawn=unique('spawn'),garage=unique('garage'),pad=unique('pad');
  const car={position:garage.position,radius:CAR_RADIUS},craft={position:pad.position,radius:AIR_RADIUS};
  const cell=s=>s.z*width+s.x;
  const required=scope?chapter.sites.filter(s=>scope.ids.has(s.id)):chapter.sites;
  const needRoad=scope?scope.road:true,needAir=scope?scope.air:true;
  const footTargets=required.filter(s=>!['waypoint','garage','pad'].includes(s.kind));
  const footEdge=(a,b)=>geometry.clearGround(a,b,FOOT_RADIUS,[car,craft]);
  // Check that a person can actually stand next to each parked vehicle and
  // get there from the spawn without walking through its collision volume.
  const approaches=[garage,pad].filter(s=>!scope||scope.ids.has(s.id)).map(site=>{
    const adjacent=new Set();
    const offset=(site===pad?AIR_RADIUS:CAR_RADIUS)+FOOT_RADIUS+.3;
    for(const [dx,dz] of [[offset,0],[-offset,0],[0,offset],[0,-offset]]) {
      const spot=[site.position[0]+dx,site.position[1]+dz];
      if(!footEdge(spot,spot)||!geometry.clearGround(spot,site.position,FOOT_RADIUS,[site===pad?car:craft]))continue;
      const cx=Math.floor(spot[0]/CELL),cz=Math.floor(spot[1]/CELL);
      for(let z=Math.max(0,cz-1);z<=Math.min(height-1,cz+1);z++)for(let x=Math.max(0,cx-1);x<=Math.min(width-1,cx+1);x++) {
        if(footEdge(worldPoint({x,z}),spot))adjacent.add(z*width+x);
      }
    }
    return [...adjacent];
  });
  const foot=reachable(chapter.city.grid,spawn,[0],footEdge,()=>true,[...footTargets.map(cell),...approaches.flat()]);
  if(footTargets.some(s=>!foot[cell(s)])||approaches.some(group=>!group.some(k=>foot[k])))throw new Error('Unreachable ground site or machine boarding position');
  const roadTargets=needRoad?required.filter(s=>s.kind==='road'||s.kind==='garage'):[];
  const roadEdge=(a,b)=>geometry.clearGround(a,b,CAR_RADIUS,[craft]);
  const road=reachable(chapter.city.grid,garage,[0],roadEdge,geometry.onRoad,roadTargets.map(cell));
  if(roadTargets.some(s=>!road[cell(s)]))throw new Error('Unreachable road site or blocked garage');
  if(!needAir)return;
  const waypoints=required.filter(s=>s.kind==='waypoint');
  const levels=[...new Set([PAD_HEIGHT,4,8,12,16,20,24,28,AIR_CEILING,...waypoints.map(s=>s.altitude)])].sort((a,b)=>a-b);
  const start=[pad.position[0],PAD_HEIGHT,pad.position[1]],above=[start[0],PAD_HEIGHT+.5,start[2]];
  const airEdge=(a,b)=>geometry.clearAir(a,b,car.position);
  if(!airEdge(start,above))throw new Error('Pad cannot launch or land');
  // The common case has a direct clear climb and flight. Fall back to the
  // 3D graph for occluded targets; a skyline alone must not seal a region.
  const indirect=[];
  for(const s of waypoints) {
    const p=sites[s.id].position,up=[start[0],s.altitude,start[2]],goal=[p[0],s.altitude,p[1]];
    if(!airEdge(goal,goal))throw new Error('Unreachable airborne waypoint '+s.id);
    if(!airEdge(start,up)||!airEdge(up,goal))indirect.push(levels.indexOf(s.altitude)*width*height+cell(s));
  }
  if(indirect.length) {
    const metrics={};
    const found=reachable(chapter.city.grid,pad,levels,airEdge,()=>true,indirect,metrics);
    if(indirect.some(k=>!found[k]))throw new Error('Unreachable airborne waypoint',{cause:Object.freeze(metrics)});
  }
}
