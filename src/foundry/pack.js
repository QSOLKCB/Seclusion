// SPDX-License-Identifier: Apache-2.0
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
export const FORMAT='seclusion.city.v1', CELL=2, PACK_BYTES=128*1024;
export const LIMITS=Object.freeze({width:64,height:64,districts:16,buildings:128,roads:128,markers:17,relays:15});
export const MATERIALS=Object.freeze({steel:Object.freeze([.33,.43,.47]),concrete:Object.freeze([.25,.29,.33]),amber:Object.freeze([.75,.39,.14]),cyan:Object.freeze([.17,.68,.65])});
const admitted=new WeakSet();
export function boundedJSON(text,limit=PACK_BYTES){
 if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)throw RangeError('JSON byte budget exceeded');
 return JSON.parse(text);
}
function record(o,keys,label){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Reflect.ownKeys(o).length!==keys.length||!keys.every(k=>Object.hasOwn(Object.getOwnPropertyDescriptor(o,k)??{},'value')))throw TypeError(label+' fields: '+keys.join(', '));
 return o;
}
function list(a,max,label,min=0){
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length<min||a.length>max||Reflect.ownKeys(a).length!==a.length+1)throw RangeError(label+' count');
 for(let i=0;i<a.length;i++)if(!Object.hasOwn(Object.getOwnPropertyDescriptor(a,i)??{},'value'))throw TypeError(label+' hole/accessor');
 return a;
}
const integer=(v,min,max,label)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw RangeError(label+' outside bounds');return v===0?0:v;};
const id=v=>{if(typeof v!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(v))throw TypeError('Invalid identifier');return v;};
const name=v=>{if(typeof v!=='string'||!v.trim()||v.length>80||/[\x00-\x1f\x7f<>]/u.test(v)||/\b(?:[a-z][a-z0-9+.-]*:\/\/|data:|javascript:)/i.test(v))throw TypeError('Invalid title');return v.trim();};
const ordered=a=>a.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const freezeRows=a=>Object.freeze(a.map(Object.freeze));
const point=m=>[(m.x+.5)*CELL,(m.z+.5)*CELL];
export function admitPack(raw){
 if(admitted.has(raw))return raw;
 record(raw,['format','id','title','grid','districts','buildings','roads','markers','mission'],'pack');
 if(raw.format!==FORMAT)throw Error('Unsupported city format');
 record(raw.grid,['width','height'],'grid');
 const width=integer(raw.grid.width,8,LIMITS.width,'width'),height=integer(raw.grid.height,8,LIMITS.height,'height'),cells=width*height;
 const seen=new Set(),claim=v=>{const k=id(v);if(seen.has(k))throw Error('Duplicate entity: '+k);seen.add(k);return k;};
 function rectangle(o){
  const x=integer(o.x,0,width-1,'x'),z=integer(o.z,0,height-1,'z'),w=integer(o.w,1,width-x,'w'),h=integer(o.h,1,height-z,'h');
  return {x,z,w,h};
 }
 const districtAt=new Int16Array(cells).fill(-1),blocked=new Uint8Array(cells),roadAt=new Uint8Array(cells);
 function each(r,fn){for(let z=r.z;z<r.z+r.h;z++)for(let x=r.x;x<r.x+r.w;x++)fn(z*width+x);}
 const districts=ordered(list(raw.districts,LIMITS.districts,'districts',1).map(o=>{
  record(o,['id','name','x','z','w','h'],'district');return {id:claim(o.id),name:name(o.name),...rectangle(o)};
 }));
 districts.forEach((d,i)=>each(d,k=>{if(districtAt[k]!==-1)throw Error('Overlapping districts');districtAt[k]=i;}));
 if(districtAt.some(i=>i<0))throw Error('Districts must partition the city grid');
 const districtIds=new Map(districts.map((d,i)=>[d.id,i]));
 function owned(o,r){const d=districtIds.get(o.district);if(d===undefined)throw Error('Unknown district: '+o.district);each(r,k=>{if(districtAt[k]!==d)throw Error('Entity crosses its district boundary');});return o.district;}
 const buildings=ordered(list(raw.buildings,LIMITS.buildings,'buildings').map(o=>{
  record(o,['id','district','x','z','w','h','height','material'],'building');const r=rectangle(o),district=owned(o,r);
  if(typeof o.material!=='string'||!Object.hasOwn(MATERIALS,o.material))throw Error('Unknown material');
  each(r,k=>{if(blocked[k])throw Error('Overlapping buildings');blocked[k]=1;});
  return {id:claim(o.id),district,...r,height:integer(o.height,2,40,'building height'),material:o.material};
 }));
 const roads=ordered(list(raw.roads,LIMITS.roads,'roads',1).map(o=>{
  record(o,['id','district','x','z','w','h'],'road');const r=rectangle(o),district=owned(o,r);
  each(r,k=>{if(blocked[k])throw Error('Road intersects building');roadAt[k]=1;});
  return {id:claim(o.id),district,...r};
 }));
 const root=roadAt.indexOf(1),queue=[root],visited=new Uint8Array(cells);visited[root]=1;
 for(let i=0;i<queue.length;i++){const k=queue[i],x=k%width,z=Math.floor(k/width);
  for(const [nx,nz] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){if(nx<0||nz<0||nx>=width||nz>=height)continue;const n=nz*width+nx;if(roadAt[n]&&!visited[n]){visited[n]=1;queue.push(n);}}
 }
 if(roadAt.some((v,i)=>v&&!visited[i]))throw Error('Road network is disconnected');
 if(districts.some((_,i)=>!queue.some(k=>districtAt[k]===i)))throw Error('Every district requires a connected road');
 const locations=new Set(),markers=ordered(list(raw.markers,LIMITS.markers,'markers',3).map(o=>{
  record(o,['id','district','x','z'],'marker');const x=integer(o.x,0,width-1,'marker x'),z=integer(o.z,0,height-1,'marker z'),k=z*width+x;
  if(!roadAt[k]||locations.has(k))throw Error('Markers require distinct road cells');locations.add(k);
  return {id:claim(o.id),district:owned(o,{x,z,w:1,h:1}),x,z};
 }));
 record(raw.mission,['title','spawn','relays','exit'],'mission');
 const markerIds=new Set(markers.map(m=>m.id)),refs=[raw.mission.spawn,...list(raw.mission.relays,LIMITS.relays,'relays',1),raw.mission.exit];
 if(refs.some(k=>!markerIds.has(k))||new Set(refs).size!==refs.length)throw Error('Mission requires distinct existing markers');
 const mission=Object.freeze({title:name(raw.mission.title),spawn:refs[0],relays:Object.freeze(refs.slice(1,-1)),exit:refs.at(-1)});
 const pack=Object.freeze({format:FORMAT,id:id(raw.id),title:name(raw.title),grid:Object.freeze({width,height}),districts:freezeRows(districts),buildings:freezeRows(buildings),roads:freezeRows(roads),markers:freezeRows(markers),mission});
 // FPSJS admission and path oracle are part of the content gate.
 compilePackUnchecked(pack);
 admitted.add(pack);return pack;
}
const compiled=new WeakMap();
function compilePackUnchecked(pack){
 if(compiled.has(pack))return compiled.get(pack);
 const m=new Map(pack.markers.map(m=>[m.id,m])),p=k=>point(m.get(k));
 const scene=admitScene({format:'fpsjs.scene.v1',name:pack.title,grid:{origin:[0,0],size:[pack.grid.width,pack.grid.height],cell:CELL},
  spawn:p(pack.mission.spawn),yaw:0,relays:pack.mission.relays.map(p),exit:p(pack.mission.exit),
  materials:Object.entries(MATERIALS).map(([id,rgb])=>({id,rgb:[...rgb]})),
  assets:[{id:'city',splats:[],boxes:pack.buildings.map(b=>({center:[(b.x+b.w/2)*CELL,b.height/2,(b.z+b.h/2)*CELL],size:[b.w*CELL,b.height,b.h*CELL],material:b.material}))}],
  instances:[{id:'city-instance',asset:'city',at:[0,0,0],turn:0,scale:1}]});
 const world=compileScene(scene),points=[scene.spawn,...scene.relays,scene.exit];
 for(let i=1;i<points.length;i++)if(!world.floor.route(points[i-1],points[i]).length)throw Error('Unreachable mission marker');
 const result=Object.freeze({scene,world});compiled.set(pack,result);return result;
}
export function compilePack(pack){return compilePackUnchecked(admitPack(pack));}
export function parsePack(text){return admitPack(boundedJSON(text));}
export function serializePack(pack){return JSON.stringify(admitPack(pack),null,2)+'\n';}
export function starterPack(){return admitPack({format:FORMAT,id:'relay-quarter',title:'Relay Quarter',grid:{width:16,height:24},
 districts:[{id:'north',name:'North Works',x:0,z:0,w:16,h:12},{id:'south',name:'South Works',x:0,z:12,w:16,h:12}],
 buildings:[{id:'works-a',district:'north',x:2,z:2,w:4,h:7,height:12,material:'steel'},{id:'works-b',district:'south',x:10,z:15,w:4,h:6,height:8,material:'concrete'}],
 roads:[{id:'north-road',district:'north',x:7,z:0,w:2,h:12},{id:'south-road',district:'south',x:7,z:12,w:2,h:12}],
 markers:[{id:'start',district:'south',x:7,z:20},{id:'relay-a',district:'south',x:7,z:16},{id:'relay-b',district:'north',x:7,z:8},{id:'exit',district:'north',x:7,z:3}],
 mission:{title:'Recover the signal',spawn:'start',relays:['relay-a','relay-b'],exit:'exit'}});}
export class FoundryDraft{
 #accepted;constructor(pack=starterPack()){this.#accepted=admitPack(pack);}
 get accepted(){return this.#accepted;}
 apply(text){const candidate=parsePack(text);this.#accepted=candidate;return candidate;}
}
