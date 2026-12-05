// SPDX-License-Identifier: Apache-2.0
import {fields, loadout, standard} from '../armoury/equipment.js';
import {admitBuild, defaultBuild} from '../machines/domain.js';
import {MATERIALS} from './pack.js';

export const CHAPTER_FORMAT = 'seclusion.chapter.v2';
export const CHAPTER_LIMITS = Object.freeze({
  bytes: 256 * 1024, assetBytes: 16 * 1024, sites: 48, assets: 32, placements: 64,
  nodes: 64, boxesPerAsset: 24, instancedBoxes: 512, reward: 500,
});
export const SITE_KINDS = Object.freeze(['spawn','contact','terminal','cache','garage','pad','road','waypoint','encounter','exit']);
export const NODE_OPS = Object.freeze(['reach','interact','activate','recover','deliver','decode','enter','air-waypoint','defeat','return','extract','checkpoint','choice','branch','complete']);
export const PROP_PRESETS = Object.freeze(['room','wall','doorway','window','floor','ceiling','crate']);

export function record(value, keys, label) {
  if (!fields(value, keys)) throw new TypeError('Invalid ' + label + ' fields');
}
export function rows(value, limit, label, min=0) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value)!==Array.prototype || value.length<min ||
      value.length>limit || Reflect.ownKeys(value).length!==value.length+1) throw new RangeError(label+' count');
  for (let i=0; i<value.length; i++) {
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(value,i)??{},'value')) throw new TypeError('Invalid '+label+' entry');
  }
  return value;
}
export function identifier(value) {
  if (typeof value!=='string' || !/^[a-z][a-z0-9-]{0,39}$/.test(value)) throw new TypeError('Invalid chapter identifier');
  return value;
}
export function caption(value, max=80) {
  if (typeof value!=='string' || !value.trim() || value.length>max ||
      /[\x00-\x1f\x7f<>]|\b(?:[a-z][a-z0-9+.-]*:\/\/|data:|javascript:)/iu.test(value)) throw new TypeError('Invalid chapter text');
  return value.trim();
}
export function integer(value, min, max, label) {
  if (!Number.isSafeInteger(value) || value<min || value>max) throw new RangeError(label+' outside bounds');
  return value===0 ? 0 : value;
}
export function enumeration(value, options, label) {
  if (!options.includes(value)) throw new TypeError('Invalid '+label);
  return value;
}
// A normal JSON reader overwrites duplicate member names. Read tokens only after
// the JSON grammar succeeds, then distinguish each containing object's names.
export function readDocument(text, limit) {
  if (typeof text!=='string' || text.length>limit || new TextEncoder().encode(text).length>limit) throw new RangeError('Document byte budget');
  const raw=JSON.parse(text), containers=[];
  const tokens=/"(?:[^"\\]|\\.)*"|[{}\[\]]/g;
  for (const match of text.matchAll(tokens)) {
    const token=match[0];
    if (token==='{' || token==='[') {
      if (containers.length>=32) throw new RangeError('Document nesting budget');
      containers.push(token==='{' ? new Set() : null);
    } else if (token==='}' || token===']') {
      containers.pop();
    } else if (containers.at(-1)) {
      let i=match.index+token.length;
      while (' \t\r\n'.includes(text[i]) && i<text.length) i++;
      if (text[i]!==':') continue;
      const key=JSON.parse(token), names=containers.at(-1);
      if (names.has(key)) throw new TypeError('Duplicate document field '+key);
      names.add(key);
    }
  }
  return raw;
}

const box=(x,y,z,w,h,d,material='steel')=>({center:[x,y,z],size:[w,h,d],material});
function prefab(name) {
  const wall=()=>box(0,1.5,0,6,3,.25);
  const doorway=()=>[box(-2.1,1.5,0,1.8,3,.25),box(2.1,1.5,0,1.8,3,.25),box(0,2.7,0,2.4,.6,.25)];
  const floor=()=>box(0,-.1,0,6,.2,6,'concrete');
  const ceiling=()=>box(0,3.1,0,6,.2,6,'concrete');
  switch (name) {
    case 'crate': return [box(0,.6,0,1.2,1.2,1.2,'amber')];
    case 'floor': return [floor()];
    case 'ceiling': return [ceiling()];
    case 'wall': return [wall()];
    case 'doorway': return doorway();
    case 'window': return [box(0,.5,0,6,1,.25),box(0,2.75,0,6,.5,.25),box(-2.6,1.75,0,.8,1.5,.25),box(2.6,1.75,0,.8,1.5,.25)];
    case 'room': {
      const front=doorway();
      for(const part of front) part.center[2]=3;
      return [floor(),ceiling(),box(0,1.5,-3,6,3,.25),box(-3,1.5,0,.25,3,6),box(3,1.5,0,.25,3,6),...front];
    }
    default: throw new TypeError('Unknown prop preset');
  }
}
export function makeAsset(kind, id, label=id, preset) {
  if (kind==='machine') return {id,label,kind,build:structuredClone(defaultBuild(preset??'courier'))};
  if (kind==='equipment') return {id,label,kind,build:structuredClone(loadout(preset??standard))};
  if (kind==='prop') return {id,label,kind,boxes:prefab(preset??'crate')};
  throw new TypeError('Unknown asset kind');
}
function vector(value, size=false) {
  const result=rows(value,3,'Box vector',3).map(v=>{
    if (!Number.isFinite(v) || v<(size ? .01 : -32) || v>32) throw new RangeError('Box outside bounded local geometry');
    return v===0?0:v;
  });
  return Object.freeze(result);
}
export function admitAsset(raw) {
  const kind=Object.getOwnPropertyDescriptor(raw??{},'kind')?.value;
  const prop=kind==='prop';
  record(raw,['id','label','kind',prop?'boxes':'build'],'asset');
  const asset={id:identifier(raw.id),label:caption(raw.label),kind};
  if(prop) asset.boxes=Object.freeze(rows(raw.boxes,CHAPTER_LIMITS.boxesPerAsset,'Prop boxes',1).map(part=>{
    record(part,['center','size','material'],'prop box');
    return Object.freeze({center:vector(part.center),size:vector(part.size,true),material:enumeration(part.material,Object.keys(MATERIALS),'box material')});
  }));
  else if(kind==='machine') asset.build=admitBuild(raw.build);
  else if(kind==='equipment') asset.build=loadout(raw.build);
  else throw new TypeError('Unknown asset kind');
  return Object.freeze(asset);
}
export function parseAsset(text) { return admitAsset(readDocument(text,CHAPTER_LIMITS.assetBytes)); }
export function makeSite(kind,id,x,z) {
  return {id,label:id,kind:enumeration(kind,SITE_KINDS,'site kind'),x,z,altitude:kind==='waypoint'?8:0};
}
export function admitSite(raw,grid) {
  record(raw,['id','label','kind','x','z','altitude'],'site');
  const kind=enumeration(raw.kind,SITE_KINDS,'site kind'), flying=kind==='waypoint';
  return Object.freeze({id:identifier(raw.id),label:caption(raw.label),kind,x:integer(raw.x,0,grid.width-1,'Site X'),z:integer(raw.z,0,grid.height-1,'Site Z'),
    altitude:integer(raw.altitude,flying?3:0,flying?30:0,'Site altitude')});
}

const opSites=Object.freeze({
  interact:['contact'],choice:['contact'],activate:['terminal'],decode:['terminal'],recover:['cache'],deliver:['contact','cache','exit'],
  defeat:['encounter'],return:['spawn','contact','exit'],extract:['exit'],complete:['exit'],'air-waypoint':['waypoint'],
});
export function allowsSite(op,mode,kind) {
  if(op==='enter') return kind===(mode==='road'?'garage':'pad');
  if(op==='reach' && mode!=='ground') return mode==='air'?kind==='waypoint':['road','garage'].includes(kind);
  if(op==='reach'&&mode==='ground'&&kind==='pad')return false;
  if(opSites[op]) return opSites[op].includes(kind);
  return kind!=='waypoint';
}
export function makeNode(op,id,chapter) {
  enumeration(op,NODE_OPS,'objective op');
  const node={id,op,label:id}, next=chapter?.nodes.find(n=>n.id!==id)?.id??'finish';
  if(op==='branch') return {...node,faction:'guild',yes:next,no:chapter?.nodes.find(n=>n.id!==next&&n.id!==id)?.id??'other'};
  const mode=op==='enter'?'road':'ground';
  node.site=chapter?.sites.find(s=>allowsSite(op,mode,s.kind))?.id??'site';
  if(op==='complete') return {...node,reward:25};
  if(op==='choice') return {...node,guild:next,circuit:chapter?.nodes.find(n=>n.id!==next&&n.id!==id)?.id??'other'};
  node.next=next;
  if(op==='interact') node.dialogue='The relay crew is waiting.';
  if(op==='reach'||op==='enter') node.mode=mode;
  if(op==='recover'||op==='deliver') node.item='relay-case';
  if(op==='defeat') node.hits=2;
  return node;
}
