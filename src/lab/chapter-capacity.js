// SPDX-License-Identifier: Apache-2.0
import {starterChapter,makeAsset,makeSite,CHAPTER_LIMITS} from '../foundry/chapter.js';

// Maximum counts share the production admission, transformation and occupancy
// contracts. All 512 boxes are instantiated, including the city buildings.
export function maximumChapterSource() {
  const chapter=structuredClone(starterChapter()),city=chapter.city;
  city.grid={width:64,height:64};city.districts=[];city.buildings=[];city.roads=[];city.markers=[];
  for(let d=0;d<16;d++) {
    const district='sector-'+d,x=d*4;
    city.districts.push({id:district,name:'Works sector '+d,x,z:0,w:4,h:64});
    for(let lane=0;lane<8;lane++) {
      city.roads.push({id:'lane-'+d+'-'+lane,district,x,z:40+lane*2,w:4,h:2});
      city.buildings.push({id:'stack-'+d+'-'+lane,district,x,z:3+lane*4,w:1,h:1,height:4+lane,material:'steel'});
    }
  }
  for(let i=0;i<17;i++) {
    const x=2+3*i;
    city.markers.push({id:'link-'+i,district:'sector-'+Math.floor(x/4),x,z:45});
  }
  city.mission={title:'Transmission chain',spawn:'link-0',relays:city.markers.slice(1,-1).map(m=>m.id),exit:'link-16'};
  for(const site of chapter.sites)site.z+=32;
  for(let i=chapter.sites.length;i<CHAPTER_LIMITS.sites;i++)chapter.sites.push(makeSite('contact','bench-'+i,20+i%33,43+Math.floor(i/33)*2));
  chapter.assets=chapter.assets.filter(a=>a.kind!=='prop');
  function bank(id,n) {
    const asset=makeAsset('prop',id,'Overhead signal bank');
    asset.boxes=Array.from({length:n},(_,i)=>({center:[(i%6-2.5)*.24,3.4,Math.floor(i/6)*.22],size:[.19,.15,.17],material:i%2?'amber':'cyan'}));
    chapter.assets.push(asset);
  }
  bank('full-bank',24);bank('single-lamp',1);bank('seven-lamps',7);
  const groups=[];
  while(chapter.assets.length<CHAPTER_LIMITS.assets){const id='six-lamps-'+groups.length;groups.push(id);bank(id,6);}
  chapter.placements=chapter.placements.filter(p=>p.asset!=='relay-room');
  for(const p of chapter.placements)p.z+=32;
  for(let i=0;i<61;i++) {
    const asset=i===0?'full-bank':i===1?'single-lamp':i<7?'seven-lamps':groups[(i-7)%groups.length];
    chapter.placements.push({id:'light-bank-'+i,asset,x:1+i%60,z:57+Math.floor(i/60),turn:i%4});
  }
  while(chapter.nodes.length<CHAPTER_LIMITS.nodes) {
    const id='work-order-'+chapter.nodes.length;
    chapter.nodes.push({id,op:'interact',label:'Confirm signal order',site:'shift-office',dialogue:'Line service confirms the next numbered order.',next:chapter.start});
    chapter.start=id;
  }
  return chapter;
}

// An intact, roof-height curtain separates otherwise clear aviation goals from
// the pad. All ground objectives and both parked vehicles stay on its near
// side. The repeated altitude objectives force the maximum distinct levels.
export function blockedAirChapterSource() {
  const c=maximumChapterSource();
  const asset=c.assets.find(a=>a.id==='single-lamp');
  asset.boxes=[{center:[1,8.375,0],size:[32,16,.4],material:'steel'},{center:[1,24.375,0],size:[32,16,.4],material:'concrete'}];
  const barrier=['light-bank-1','light-bank-2','light-bank-3','light-bank-4'];
  for(let i=0;i<barrier.length;i++)Object.assign(c.placements.find(p=>p.id===barrier[i]),{asset:asset.id,x:7+16*i,z:4,turn:0});
  for(let i=0;i<28;i++)Object.assign(c.sites.find(s=>s.id==='bench-'+(i+10)),{kind:'waypoint',altitude:3+i,x:2+4*(i%15),z:2});
  return c;
}
