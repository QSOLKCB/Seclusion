// SPDX-License-Identifier: Apache-2.0
import {describe,test,expect} from 'bun:test';
import {generateCity,admitCitySpec,DEFAULT_SPEC} from '../src/genesis/generator.js';
import {admitGeneratedWorld,createWorldQueries} from '../src/genesis/world-admission.js';
import {compileDistrict} from '../src/genesis/scene-adapter.js';
import {sweepAABB} from '../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js';
const clone=v=>JSON.parse(JSON.stringify(v));
const world=generateCity();
const edit=(box,overrides={})=>({id:box.id,center:[...box.center],size:[...box.size],color:[...box.color],...overrides});

describe('GENESIS finite generated physical worlds',()=>{
 test('seed and canonical settings reproduce complete world, topology and stable identities',()=>{
  expect(generateCity(clone(DEFAULT_SPEC))).toEqual(world);
  expect(Object.isFrozen(world.interiors[0].rooms[0].route)).toBe(true);
  const other=generateCity({seed:2097});
  expect(other.boxes).not.toEqual(world.boxes);
  expect(other.contentId).not.toBe(world.contentId);
  expect(world.bounds).toEqual([-512,-512,512,512]);
  expect(world.districts.map(d=>d.theme).sort()).toEqual(['industrial','research','residential','trading']);
  expect(world.admission.physicalRoadEdges).toBeGreaterThan(50);
  expect(world.admission.roadLength).toBeGreaterThan(8000);
  expect(world.admission.roomCount).toBeGreaterThan(40);
  expect(world.lifts).toHaveLength(4);
 });
 test('settings and manual edits reject executable, sparse, duplicate and unknown data',()=>{
  let reads=0;const malicious={};Object.defineProperty(malicious,'seed',{get(){reads++;return 1;},enumerable:true});
  expect(()=>admitCitySpec(malicious)).toThrow();expect(reads).toBe(0);
  const e=edit(world.boxes[0]),v=[1,2,3];Object.defineProperty(v,0,{get(){reads++;return 2;},enumerable:true});
  expect(()=>admitCitySpec({edits:[{...e,center:v}]})).toThrow();expect(reads).toBe(0);
  expect(()=>admitCitySpec({edits:[e,e]})).toThrow();
  expect(()=>admitCitySpec({edits:[{...e,size:[1,,3]}]})).toThrow();
  expect(()=>admitCitySpec({edits:[{...e,size:[1,Infinity,3]}]})).toThrow();
  expect(()=>generateCity({edits:[{...e,id:'absent-box'}]})).toThrow();
  expect(()=>admitCitySpec({seed:-1})).toThrow();
  expect(()=>admitCitySpec({size:1024,districts:1})).toThrow();
  expect(()=>admitCitySpec({budget:1601})).toThrow();
 });
 test('manual edits are canonical and preserve material ownership, required roads and doorways',()=>{
  const a=edit(world.boxes[0],{color:[.8,.4,.2]}),b=edit(world.boxes[1],{color:[.2,.4,.8]});
  const first=generateCity({edits:[a,b]}),second=generateCity({edits:[b,a]});
  expect(first).toEqual(second);expect(first.contentId).not.toBe(world.contentId);
  expect(first.boxes[0].color).toEqual(a.color);expect(first.boxes[0].material).not.toBe(first.boxes[1].material);
  const p=world.network.nodes[0].position;
  expect(()=>generateCity({edits:[edit(world.boxes[0],{center:[p[0],1,p[1]],size:[8,2,8]})]})).toThrow(/road edge/);
  const d=world.interiors[0].entrance;
  expect(()=>generateCity({edits:[edit(world.boxes[0],{center:[d[0],1,d[2]],size:[5,2,1]})]})).toThrow(/pedestrian/);
 });
 test('independent admission rejects incompatible geometry, unreachable pads and disconnected roads',()=>{
  let bad=clone(world);bad.boxes[0].center[0]++;expect(()=>admitGeneratedWorld(bad)).toThrow(/visual and physical/);
  bad=clone(world);bad.network.edges=bad.network.edges.filter(e=>e.from!==bad.network.nodes[0].id&&e.to!==bad.network.nodes[0].id);
  expect(()=>admitGeneratedWorld(bad)).toThrow(/disconnected/);
  const pad=world.sites.find(s=>s.kind==='landing-pad');
  expect(()=>generateCity({edits:[edit(world.boxes[0],{center:[pad.position[0],1,pad.position[1]],size:[5,2,5]})]})).toThrow();
  expect(()=>generateCity({edits:[edit(world.boxes[0],{center:[0,1,0],size:[2,2,2]})]})).toThrow(/preserved city core/);
 });
 test('all admitted entrances, rooms, resource offsets and basement returns have physical routes',()=>{
  const q=createWorldQueries(world);
  for(const interior of world.interiors){
   for(const room of interior.rooms)for(let i=1;i<room.route.length;i++){
    const a=room.route[i-1],b=room.route[i];expect(q.clearGround([a[0],a[2]],[b[0],b[2]])).toBe(true);
   }
  }
  for(const lift of world.lifts){
   expect(lift.lower.position[1]).toBe(-4.8);
   const a=lift.lower.position;expect(q.clearGround([a[0],a[2]],[a[0],a[2]],.3,-4.8)).toBe(true);
   expect(world.boxes.some(b=>b.layer===lift.lower.layer&&b.id.endsWith('-floor')&&b.solid===false)).toBe(true);
  }
  for(const site of world.sites.filter(s=>s.footRoute))for(let i=1;i<site.footRoute.length;i++)expect(q.clearGround(site.footRoute[i-1],site.footRoute[i],.3,site.elevation)).toBe(true);
 });
 test('conservative spatial buckets equal full pinned sweeps for fast, cross-boundary and stationary motion',()=>{
  const q=createWorldQueries(world),half=[.3,.9,.3];let state=1337;
  const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
  const overlaps=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-7&&a.max[i]>b.min[i]+1e-7);
  for(let i=0;i<750;i++){
   const a=[random(1000)-500,.9,random(1000)-500],b=i%7===0?a:[random(1000)-500,.9,random(1000)-500];
   const body=p=>({min:p.map((n,j)=>n-half[j]),max:p.map((n,j)=>n+half[j])}),aa=body(a),bb=body(b),delta=b.map((n,j)=>n-a[j]);
   const expected=!world.boxes.some(box=>box.solid&&(overlaps(aa,box)||overlaps(bb,box)||sweepAABB(a,delta,half,box)!==null));
   expect(q.clear(a,b,half)).toBe(expected);
  }
  expect(q.clearGround([0,80],[0,128],0)).toBe(true);
  expect(q.clearGround([0,80],[0,128],2)).toBe(true);
  expect(q.clearGround([0,80],[0,128],2.01)).toBe(false);
  expect(q.clearGround([0,80],[0,128],NaN)).toBe(false);
 });
 test('finite representative worlds fit the pinned per-district SDK and explicit geometry budgets',()=>{
  for(let seed=0;seed<24;seed++){
   const size=seed%4===0?512:1024;
   const w=generateCity({seed,size,districts:size===512?1:4,roadDensity:seed%3+1,interiorDensity:seed%3+1,resourceDensity:seed%3+1,encounterDensity:seed%4});
   expect(w.boxes.length).toBeLessThanOrEqual(w.spec.budget);
   expect(w.admission.accepted).toBe(true);
   for(const d of w.districts)expect(compileDistrict(w,d.id).boxes.length).toBeGreaterThan(0);
  }
  expect(()=>generateCity({interiorDensity:3,budget:256})).toThrow(/budget exceeded/);
 });
});
