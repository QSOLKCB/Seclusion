// SPDX-License-Identifier: Apache-2.0
// City-specific conservative buckets select candidates; pinned engine sweeps
// remain the narrow phase. A rendering working set never changes these queries.
import {sweepAABB} from '../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js';
const finite=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isFinite);
const overlap=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-7&&a.max[i]>b.min[i]+1e-7);
export function createWorldQueries(world,extraBoxes=[]){
 const bounds=world.bounds,cell=64,columns=Math.ceil((bounds[2]-bounds[0])/cell),rows=Math.ceil((bounds[3]-bounds[1])/cell);
 const boxes=[...world.boxes,...extraBoxes],bins=Array.from({length:columns*rows},()=>[]);
 const span=(min,max)=>[Math.max(0,Math.floor((min[0]-bounds[0])/cell)),Math.max(0,Math.floor((min[2]-bounds[1])/cell)),Math.min(columns-1,Math.floor((max[0]-bounds[0])/cell)),Math.min(rows-1,Math.floor((max[2]-bounds[1])/cell))];
 for(let i=0;i<boxes.length;i++){
  const b=boxes[i],[x0,z0,x1,z1]=span(b.min,b.max);
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)bins[z*columns+x].push(i);
 }
 function query(min,max){
  if(!finite(min,3)||!finite(max,3)||min.some((v,i)=>v>max[i]))throw TypeError('Invalid world query bounds');
  const [x0,z0,x1,z1]=span(min,max),seen=new Set();
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)for(const index of bins[z*columns+x])seen.add(index);
  return [...seen].sort((a,b)=>a-b).map(i=>boxes[i]).filter(b=>b.min.every((v,i)=>v<=max[i]&&b.max[i]>=min[i]));
 }
 function clear(from,to,half){
  if(!finite(from,3)||!finite(to,3)||!finite(half,3)||half.some(n=>n<=0||n>2))return false;
  const inside=p=>p[0]-half[0]>bounds[0]&&p[0]+half[0]<bounds[2]&&p[2]-half[2]>bounds[1]&&p[2]+half[2]<bounds[3];
  if(!inside(from)||!inside(to))return false;
  const a={min:from.map((n,i)=>n-half[i]),max:from.map((n,i)=>n+half[i])},b={min:to.map((n,i)=>n-half[i]),max:to.map((n,i)=>n+half[i])};
  const min=a.min.map((v,i)=>Math.min(v,b.min[i])),max=a.max.map((v,i)=>Math.max(v,b.max[i])),delta=to.map((v,i)=>v-from[i]);
  return !query(min,max).some(box=>box.solid!==false&&(overlap(a,box)||overlap(b,box)||sweepAABB(from,delta,half,box)!==null));
 }
 const clearGround=(a,b,r=.3,elevation=0)=>{
  if(!finite(a,2)||!finite(b,2)||![0,-4.8].includes(elevation)||!Number.isFinite(r)||r<0||r>2)return false;
  const height=r===2?.735:.9;
  return clear([a[0],elevation+height,a[1]],[b[0],elevation+height,b[1]],[Math.max(r,1e-9),height,Math.max(r,1e-9)]);
 };
 const clearAir=(a,b)=>finite(a,3)&&finite(b,3)&&a[1]>=1.2&&b[1]>=1.2&&a[1]<=64&&b[1]<=64&&clear(a,b,[1.45,.55,1.45]);
 const onRoad=p=>finite(p,2)&&world.roads.some(r=>r.kind!=='foot'&&p[0]>=r.min[0]&&p[0]<=r.max[0]&&p[1]>=r.min[1]&&p[1]<=r.max[1]);
 return Object.freeze({query,clear,clearGround,clearAir,onRoad,cell,columns,rows,boxCount:boxes.length,maxBucket:Math.max(...bins.map(b=>b.length))});
}
export function admitGeneratedWorld(world){
 const fail=message=>{throw Error('GENESIS admission: '+message);};
 if(!world||world.format!=='seclusion.genesis.world.v1'||world.generator!=='seclusion.genesis.generator.v1')fail('unknown world format');
 const {boxes,roads,network,sites,interiors,lifts,encounters,spec,bounds}=world;
 if(!finite(bounds,4)||!Array.isArray(boxes)||boxes.length>spec.budget||boxes.length>1600)fail('box budget exceeded');
 if(!Array.isArray(roads)||roads.length>256||!network?.nodes?.length||network.nodes.length>512||network.edges.length>1024||sites.length>512||interiors.length>32||lifts.length>4||encounters.length>32)fail('content budget exceeded');
 const ids=new Set();
 for(const box of boxes){
  if(typeof box.id!=='string'||!/^[a-z][a-z0-9-]{0,79}$/.test(box.id)||ids.has(box.id)||!finite(box.min,3)||!finite(box.max,3)||!finite(box.center,3)||!finite(box.size,3)||!finite(box.color,3)||box.min.some((v,i)=>v>=box.max[i])||box.color.some(v=>v<0||v>1)||typeof box.solid!=='boolean'||typeof box.layer!=='string')fail('invalid box identity or bounds');
  if(box.center.some((v,i)=>Math.abs(v-box.min[i]-box.size[i]/2)>1e-7||Math.abs(v-box.max[i]+box.size[i]/2)>1e-7))fail('visual and physical bounds differ');
  ids.add(box.id);
  if(box.min[0]<bounds[0]||box.min[2]<bounds[1]||box.max[0]>bounds[2]||box.max[2]>bounds[3]||box.min[1]<-5.2||box.max[1]>48)fail('geometry outside finite bounds');
  const [x0,z0,x1,z1]=world.coreExclusion;
  if(box.min[0]<x1&&box.max[0]>x0&&box.min[2]<z1&&box.max[2]>z0)fail('generated geometry overlaps preserved city core');
 }
 for(const group of [roads,network.nodes,network.edges,sites,interiors,lifts,encounters])if(new Set(group.map(v=>v.id)).size!==group.length)fail('duplicate generated identity');
 for(const road of roads){
  if(!finite(road.from,2)||!finite(road.to,2)||!finite(road.min,2)||!finite(road.max,2)||!Number.isFinite(road.width)||road.width<4||road.width>24||!['primary','secondary','parking','foot'].includes(road.kind)||road.from[0]!==road.to[0]&&road.from[1]!==road.to[1])fail('invalid physical road');
  if(road.min.some((v,i)=>Math.abs(v-Math.min(road.from[i],road.to[i])+road.width/2)>1e-7)||road.max.some((v,i)=>Math.abs(v-Math.max(road.from[i],road.to[i])-road.width/2)>1e-7))fail('road surface bounds differ');
 }
 if(network.nodes.some(n=>!finite(n.position,2))||new Set(network.nodes.map(n=>n.position.join(','))).size!==network.nodes.length)fail('invalid road junction');
 const queries=createWorldQueries(world),nodes=new Map(network.nodes.map(n=>[n.id,n.position])),adjacency=new Map(network.nodes.map(n=>[n.id,[]])),roadMap=new Map(roads.map(r=>[r.id,r]));
 let roadLength=0,roadEdges=0,footEdges=0,airEdges=0;
 for(const edge of network.edges){
  const a=nodes.get(edge.from),b=nodes.get(edge.to),road=roadMap.get(edge.road);
  const onCentre=p=>road&&road.kind!=='foot'&&p.every((v,i)=>v>=Math.min(road.from[i],road.to[i])&&v<=Math.max(road.from[i],road.to[i]));
  if(!a||!b||edge.from===edge.to||!onCentre(a)||!onCentre(b)||edge.width!==road.width||!queries.onRoad(a)||!queries.onRoad(b)||!queries.clearGround(a,b,2))fail('physically blocked road edge '+edge.id);
  roadEdges++;roadLength+=Math.hypot(a[0]-b[0],a[1]-b[1]);adjacency.get(edge.from).push(edge.to);adjacency.get(edge.to).push(edge.from);
 }
 const visited=new Set(),queue=[network.nodes[0].id];
 for(let i=0;i<queue.length;i++){const id=queue[i];if(visited.has(id))continue;visited.add(id);for(const next of adjacency.get(id))if(!visited.has(next))queue.push(next);}
 if(visited.size!==nodes.size)fail('disconnected road topology');
 const footRoute=(points,elevation=0)=>{
  if(!Array.isArray(points)||points.length<2)fail('missing physical route');
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   if(!finite(a,3)||!finite(b,3)||a[1]!==elevation||b[1]!==elevation||!queries.clearGround([a[0],a[2]],[b[0],b[2]],.3,elevation))fail('blocked pedestrian route');
   footEdges++;
  }
 };
 for(const interior of interiors){
  if(!queries.onRoad([interior.approach[0],interior.approach[2]]))fail('interior is not connected to a public road');
  footRoute(interior.route);
  for(const room of interior.rooms)footRoute(room.route);
  if(interior.doors.some(d=>d.width<3||d.height<2.4))fail('doorway clearance too small');
 }
 for(const lift of lifts){
  if(lift.upper.elevation!==0||lift.lower.elevation!==-4.8||!queries.clearGround([lift.upper.position[0],lift.upper.position[2]],[lift.upper.position[0],lift.upper.position[2]],.3,0)||
   !queries.clearGround([lift.lower.position[0],lift.lower.position[2]],[lift.lower.position[0],lift.lower.position[2]],.3,-4.8))fail('lift return position obstructed');
  for(const room of lift.rooms)footRoute(room.route,-4.8);
 }
 const padPoints=[];
 for(const site of sites){
  if(!finite(site.position,2)||!Number.isFinite(site.elevation))fail('invalid site position');
  if(site.kind==='landing-pad'){
   const route=site.airRoute;if(!route||route.length!==2||route[0][0]!==site.position[0]||route[0][2]!==site.position[1]||route[0][1]!==site.elevation||!queries.clearAir(route[0],route[1]))fail('blocked landing clearance');
   padPoints.push(route[1]);airEdges++;
  }else if(site.kind==='air-waypoint'){
   const p=[site.position[0],site.elevation,site.position[1]];if(!queries.clearAir(p,p))fail('blocked survey point');
  }else if(!queries.clearGround(site.position,site.position,site.clearance,site.elevation))fail('blocked site '+site.id);
  if(site.footRoute){footRoute(site.footRoute.map(p=>[p[0],site.elevation,p[1]]),site.elevation);}
  if(site.roadRoute){for(let i=1;i<site.roadRoute.length;i++){
   const a=site.roadRoute[i-1],b=site.roadRoute[i];
   if(!queries.clearGround(a,b,2))fail('blocked garage approach');
   const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2);
   for(let n=0;n<=steps;n++)if(!queries.onRoad(a.map((v,j)=>v+(b[j]-v)*n/Math.max(1,steps))))fail('garage road surface gap');
  }}
 }
 for(let i=1;i<padPoints.length;i++){if(!queries.clearAir(padPoints[i-1],padPoints[i]))fail('blocked district flight route');airEdges++;}
 for(const site of sites.filter(s=>s.kind==='air-waypoint')){if(!padPoints.length||!queries.clearAir(padPoints[0],[site.position[0],site.elevation,site.position[1]]))fail('survey route obstructed');airEdges++;}
 for(const e of encounters){const p=[e.position[0],.9,e.position[1]];if(!queries.clear(p,p,[e.radius,.9,e.radius]))fail('blocked encounter spawn');}
 const gate=world.anchors.gate.position;if(!queries.onRoad(gate)||!queries.clearGround(gate,[0,128],2))fail('blocked city gate');
 return Object.freeze({accepted:true,physicalRoadEdges:roadEdges,physicalFootEdges:footEdges,physicalAirEdges:airEdges,roadLength,boxCount:boxes.length,
  districtCount:world.districts.length,interiorCount:interiors.length,roomCount:interiors.reduce((n,i)=>n+i.rooms.length,0)+lifts.reduce((n,i)=>n+i.rooms.length,0),siteCount:sites.length,
  maxBucket:queries.maxBucket,hostCoreConnection:'Host must separately admit [0,60] to [0,80] against retained core geometry.'});
}
