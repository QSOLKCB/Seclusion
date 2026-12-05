// SPDX-License-Identifier: Apache-2.0
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
import {FRAMES} from '../machines/domain.js';
import {admitPack,compilePack} from './pack.js';
import {CHAPTER_FORMAT,CHAPTER_LIMITS,admitAsset,admitSite,caption,identifier,integer,readDocument,record,rows} from './chapter-data.js';
import {admitNode,validateGraph} from './chapter-graph.js';
import {checkChapterDuration} from './chapter-duration.js';
import {chapterGeometry,checkRoutes,districtGeometry,worldPoint} from './chapter-geometry.js';
import {starterSource} from './chapter-starter.js';
export {CHAPTER_FORMAT,CHAPTER_LIMITS,SITE_KINDS,NODE_OPS,PROP_PRESETS,makeAsset,admitAsset,parseAsset,makeSite,makeNode} from './chapter-data.js';

const cache=new WeakMap();
function registry(raw,max,label,seen,admit) {
  const result=rows(raw,max,label).map(value=>{
    const entry=admit(value);
    if(seen.has(entry.id))throw new Error('Duplicate chapter identifier '+entry.id);
    seen.add(entry.id);
    return entry;
  });
  return Object.freeze(result.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0));
}
function lookup(entries,project=v=>v) {
  const byId=Object.create(null);
  for(const v of entries)byId[v.id]=project(v);
  return Object.freeze(byId);
}
function compile(raw,recorded=false) {
  record(raw,['format','id','title','city','sites','assets','placements','nodes','start'],'chapter');
  if(raw.format!==CHAPTER_FORMAT)throw new TypeError('Unsupported Foundry chapter format');
  const id=identifier(raw.id),title=caption(raw.title),city=admitPack(raw.city);
  const seen=new Set([id,city.id,'city','city-instance']);
  for(const key of ['districts','buildings','roads','markers'])for(const row of city[key]) {
    if(seen.has(row.id))throw new Error('Duplicate chapter identifier '+row.id);
    seen.add(row.id);
  }
  if(city.id===id)throw new Error('Duplicate chapter identifier '+id);
  const sites=registry(raw.sites,CHAPTER_LIMITS.sites,'Sites',seen,v=>admitSite(v,city.grid));
  const siteMap=lookup(sites,s=>Object.freeze({...s,position:worldPoint(s)}));
  const special={};
  for(const kind of ['spawn','garage','pad']) {
    const matches=sites.filter(s=>s.kind===kind);
    if(matches.length!==1)throw new Error('Chapter requires exactly one '+kind);
    special[kind]=matches[0];
  }
  const assets=registry(raw.assets,CHAPTER_LIMITS.assets,'Assets',seen,admitAsset), assetMap=lookup(assets);
  const sceneAssets=[],instances=[];
  const {scene:base}=compilePack(city);
  let boxes=city.buildings.length;
  const owned=new Set();
  for(const a of assets)if(a.kind==='prop')sceneAssets.push({id:a.id,boxes:a.boxes,splats:[]});
  const placements=registry(raw.placements,CHAPTER_LIMITS.placements,'Placements',seen,v=>{
    record(v,['id','asset','x','z','turn'],'placement');
    const p=Object.freeze({id:identifier(v.id),asset:identifier(v.asset),x:integer(v.x,0,city.grid.width-1,'Placement X'),
      z:integer(v.z,0,city.grid.height-1,'Placement Z'),turn:integer(v.turn,0,3,'Placement rotation')});
    const a=assetMap[p.asset];
    if(!a)throw new Error('Unknown placed asset '+p.asset);
    if(a.kind==='prop') {
      boxes+=a.boxes.length;
      if(boxes>CHAPTER_LIMITS.instancedBoxes)throw new RangeError('Instanced geometry budget');
      const [x,z]=worldPoint(p);
      instances.push({id:p.id,asset:p.asset,at:[x,0,z],turn:p.turn,scale:1});
    } else {
      let owner='equipment',site=special.spawn;
      if(a.kind==='machine') {
        owner=FRAMES.find(f=>f.id===a.build.frame).kind;
        site=owner==='road'?special.garage:special.pad;
      }
      if(owned.has(owner)||p.x!==site.x||p.z!==site.z)throw new Error('Incorrect or duplicate '+owner+' placement');
      owned.add(owner);
    }
    return p;
  });
  if(owned.size!==3)throw new Error('Place road, aircraft and equipment templates in their starting locations');
  const nodes=registry(raw.nodes,CHAPTER_LIMITS.nodes,'Objectives',seen,v=>admitNode(v,siteMap));
  const start=identifier(raw.start),nodeMap=lookup(nodes);
  validateGraph(nodeMap,start);
  const chapter=Object.freeze({format:CHAPTER_FORMAT,id,title,city,sites,assets,placements,nodes,start});
  if(new TextEncoder().encode(JSON.stringify(chapter,null,2)+'\n').length>CHAPTER_LIMITS.bytes)throw new RangeError('Chapter byte budget');
  // Build draw and simulation geometry from the same canonical order. A
  // shuffled imported registry cannot change draw order or collision identity.
  instances.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const scene=admitScene({...base,name:title,spawn:worldPoint(special.spawn),assets:[...base.assets,...sceneAssets],instances:[...base.instances,...instances]});
  const world=compileScene(scene), geometry=chapterGeometry(city,world);
  checkRoutes(chapter,siteMap,geometry);
  if(!recorded)checkChapterDuration(chapter,siteMap,nodeMap,assetMap);
  const result=Object.freeze({chapter,scene,world,geometry,sites:siteMap,nodes:nodeMap,assets:assetMap});
  if(!recorded)cache.set(chapter,result);
  return result;
}
export function compileChapter(raw) {return cache.get(raw)??compile(raw);}
// Structural replay compatibility. Records still pass typed data, geometry,
// route, graph and custody admission, and never enter the authoring cache.
export function compileRecordedChapter(raw) {return cache.get(raw)??compile(raw,true);}
const districtScopes=new WeakMap();
export function scopeDistricts(compiled,access) {
  const base=compileChapter(compiled.chapter),c=base.chapter;
  const ids=rows(access,c.city.districts.length,'District access',1).map(identifier).sort();
  const allowed=new Set(ids),known=c.city.districts;
  if(allowed.size!==ids.length||ids.some(id=>!known.some(d=>d.id===id)))throw new Error('Invalid district access');
  if(allowed.size===known.length)return base;
  const key=ids.join('/');
  const cached=districtScopes.get(base);
  if(cached?.has(key))return cached.get(key);
  const excluded=known.filter(d=>!allowed.has(d.id)),geometry=districtGeometry(base.geometry,excluded);
  const required=new Set(c.nodes.filter(n=>n.site).map(n=>n.site));
  const road=c.nodes.some(n=>n.mode==='road'),air=c.nodes.some(n=>n.mode==='air'||n.op==='air-waypoint');
  for(const s of c.sites) {
    if(s.kind==='spawn'||(road&&s.kind==='garage')||(air&&s.kind==='pad'))required.add(s.id);
    if(required.has(s.id)&&excluded.some(d=>s.x>=d.x&&s.x<d.x+d.w&&s.z>=d.z&&s.z<d.z+d.h))
      throw new Error('Objective or deployment outside district access: '+s.id);
  }
  checkRoutes(c,base.sites,geometry,{ids:required,road,air});
  const result=Object.freeze({...base,geometry}),entries=cached??new Map();
  // A campaign admits at most sixteen operation scopes. Keep newer live
  // scopes bounded even when multiple authoring documents reuse this chapter.
  if(entries.size>=16)entries.delete(entries.keys().next().value);
  entries.set(key,result);districtScopes.set(base,entries);
  return result;
}
export function admitChapter(raw) {return compileChapter(raw).chapter;}
export function parseChapter(text) {return admitChapter(readDocument(text,CHAPTER_LIMITS.bytes));}
export function serializeChapter(raw) {return JSON.stringify(admitChapter(raw),null,2)+'\n';}
let starter;
export function starterChapter() {return starter??=admitChapter(starterSource());}
