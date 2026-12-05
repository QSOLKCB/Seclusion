// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {CLASSES,CLASS_IDS,freeze} from '../src/hostile/catalogue.js';
import {hostileModel,hostileDropModel} from '../src/hostile/models.js';
import {HostileView,HOSTILE_VIEW_LIMIT,hostileDropGuide} from '../src/hostile/presentation.js';

test('seven original silhouettes and moving details fit the authoritative body at every facing and bob phase',()=>{
 const fingerprints=new Set();
 for(const id of CLASS_IDS){
  const spec=CLASSES[id],base=hostileModel(id),coordinates=[...base.body,...base.detail].filter((_,i)=>i%6<3);
  fingerprints.add(new Bun.CryptoHasher('sha256').update(JSON.stringify(coordinates)).digest('hex'));
  expect((base.body.length+base.detail.length)/216).toBeLessThanOrEqual(32);
  for(const hp of [1,Math.ceil(spec.hp/2),spec.hp])for(const flash of [false,true]){
   const model=hostileModel(id,{hp,flash});
   for(const mesh of [model.body,model.detail]){
    expect(mesh.length%216).toBe(0);expect(mesh.every(Number.isFinite)).toBe(true);
    const maxima=[0,0,0];let colorValid=true;
    for(let angle=0;angle<64;angle++){
     const yaw=angle*Math.PI/32,c=Math.cos(yaw),s=Math.sin(yaw),bob=['air','hover'].includes(spec.mode)?spec.half[1]*.045:0;
     for(let i=0;i<mesh.length;i+=6){
      const x=mesh[i]*c+mesh[i+2]*s,z=-mesh[i]*s+mesh[i+2]*c;
      maxima[0]=Math.max(maxima[0],Math.abs(x));maxima[1]=Math.max(maxima[1],Math.abs(mesh[i+1])+bob);maxima[2]=Math.max(maxima[2],Math.abs(z));
      colorValid&&=mesh.slice(i+3,i+6).every(v=>v>=0&&v<=1);
     }
    }
    expect(colorValid).toBe(true);for(let i=0;i<3;i++)expect(maxima[i]).toBeLessThanOrEqual(spec.half[i]+1e-7);
   }
  }
 }
 expect(fingerprints.size).toBe(7);
});

class FakeRenderer{
 constructor(){this.meshes=new Set();this.draws=0;this.uploads=0;}
 mesh(data){const mesh={count:data.length/6};this.meshes.add(mesh);return mesh;}
 update(mesh,data){expect(this.meshes.has(mesh)).toBe(true);mesh.count=data.length/6;this.uploads++;}
 draw(mesh){expect(this.meshes.has(mesh)).toBe(true);this.draws++;}
 dispose(){this.meshes.clear();}
}
const catalogue=freeze(Array.from({length:HOSTILE_VIEW_LIMIT},(_,i)=>{
 const classId=CLASS_IDS[i%CLASS_IDS.length],spec=CLASSES[classId];return {id:'presentation-'+i,classId,home:[i*3,spec.height,0],half:spec.half,layer:spec.mode==='air'?'air':'surface',district:'district-3',dropPosition:[i*3,.35,0]};
}));
const state=(tick=0,hp=null)=>freeze({tick,position:[0,0],mode:'ground',health:80,weapon:{reserve:48},genesis:{layer:'surface',elevation:0},hostile:{actors:catalogue.map(d=>({id:d.id,classId:d.classId,position:d.home,hp:hp??CLASSES[d.classId].hp,status:hp===0?'disabled':'dormant'})),collected:[]}});

test('every nearby solid opponent stays visible and retained meshes plateau across damage, defeat and return',()=>{
 const renderer=new FakeRenderer(),view=new HostileView(renderer,catalogue),initial=state(),original=JSON.stringify(initial);
 view.draw(initial,[0,1.59,0]);expect(view.metrics.visibleActors).toBe(35);expect(renderer.meshes.size).toBe(70);
 expect(JSON.stringify(initial)).toBe(original);
 for(let i=0;i<40;i++){
  const s=state(i*10,1),before=JSON.stringify(s);view.draw(s,[0,1.59,0]);expect(JSON.stringify(s)).toBe(before);
  view.draw(state(i*10+1,0),[20,1.59,0]);expect(view.metrics.visibleActors).toBe(0);
  view.draw(initial,[900,1.59,900]);expect(view.metrics.visibleActors).toBe(0);
 }
 expect(view.metrics.retainedActors).toBe(35);expect(view.metrics.retainedDrops).toBe(35);expect(renderer.meshes.size).toBe(105);
 const gone=freeze({...state(500,0),hostile:{...state(500,0).hostile,collected:catalogue.map(d=>d.id)}});
 view.draw(gone,[20,1.59,0]);expect(view.metrics.visibleDrops).toBe(0);
 const draws=renderer.draws;view.dispose();view.draw(initial,[0,1.59,0]);expect(renderer.draws).toBe(draws);
 renderer.dispose();expect(renderer.meshes.size).toBe(0);
 expect(()=>new HostileView(renderer,[...catalogue,{...catalogue[0],id:'extra'}])).toThrow();
});

test('layer visibility and finite supply geometry follow authoritative drop custody and clear approach hints',()=>{
 const renderer=new FakeRenderer(),view=new HostileView(renderer,catalogue);
 const underground=freeze({...state(),genesis:{layer:'district-3-maintenance',elevation:-4.8}});
 view.draw(underground,[0,-3.21,0]);expect(view.metrics.visibleActors).toBe(0);
 for(const kind of ['ammo','medical','repair','mounted','salvage'])expect(hostileDropModel(kind).every(Number.isFinite)).toBe(true);
 const s=state(100,0),blocked={queries:{clearGround:()=>false}},clear={queries:{clearGround:()=>true}};
 expect(hostileDropGuide(s,catalogue,blocked)).toContain('clear approach');
 expect(hostileDropGuide(s,catalogue,blocked).startsWith('E')).toBe(false);
 expect(hostileDropGuide(s,catalogue,clear).startsWith('E')).toBe(true);
 expect(hostileDropGuide({...s,mode:'air'},catalogue,clear)).toBe('');
});
