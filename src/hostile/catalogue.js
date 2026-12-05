// SPDX-License-Identifier: Apache-2.0
// Original bounded city opponent placement; generated geometry is the authority.
export const HOSTILE_CONTENT='seclusion.hostile-city.content.v1';
export const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
export const CLASSES=freeze({
 drone:{label:'Security drone',half:[.5,.3,.5],height:1.6,hp:6,speed:2.4,damage:3,interval:90,range:20,perception:30,leash:42,minRange:5,mode:'hover',drop:'ammo',amount:12},
 sentinel:{label:'Ground sentinel',half:[.45,.9,.45],height:.9,hp:10,speed:1.5,damage:5,interval:105,range:24,perception:34,leash:32,minRange:6,mode:'ground',drop:'medical',amount:25},
 patrol:{label:'Mobile patrol unit',half:[.65,.55,.8],height:.55,hp:9,speed:3.1,damage:3,interval:75,range:22,perception:38,leash:52,minRange:7,mode:'ground',drop:'ammo',amount:18},
 heavy:{label:'Industrial defence machine',half:[1.05,1.4,.9],height:1.4,hp:24,speed:1.1,damage:8,interval:130,range:30,perception:40,leash:34,minRange:8,mode:'ground',drop:'repair',amount:1},
 'road-interceptor':{label:'Road interceptor',half:[1.3,.7,1.7],height:.7,hp:22,speed:6.5,damage:6,interval:95,range:42,perception:65,leash:100,minRange:12,mode:'road',drop:'mounted',amount:18},
 'air-interceptor':{label:'Airborne interceptor',half:[1.2,.45,1.2],height:40,hp:20,speed:8,damage:5,interval:80,range:85,perception:135,leash:170,minRange:24,mode:'air',drop:'salvage',amount:30},
 guardian:{label:'Facility guardian',half:[.8,1.15,.75],height:1.15,hp:20,speed:.8,damage:6,interval:120,range:26,perception:35,leash:20,minRange:8,mode:'ground',drop:'ammo',amount:24}
});
const catalogueQueries=new WeakMap();
export const queriesForCatalogue=catalogue=>catalogueQueries.get(catalogue);
export const CLASS_IDS=Object.freeze(Object.keys(CLASSES));
export function hostileCatalogue(world){
 const out=[],generated=world.generated,space=world.queries;
 const clear=(p,half)=>space.clear(p,p,half)&&out.every(a=>a.home.some((n,i)=>Math.abs(n-p[i])>a.half[i]+half[i]+1));
 const add=(id,classId,site,requested=null,extra={})=>{
  const spec=CLASSES[classId],elevation=site.elevation??0,base=requested??[site.position[0],spec.mode==='air'?40:elevation+spec.height,site.position[1]];
  const offsets=[[0,0],[3,0],[-3,0],[0,3],[0,-3],[5,5],[-5,-5],[8,0],[0,8],[-8,0],[0,-8]];
  const home=offsets.map(([x,z])=>[base[0]+x,base[1],base[2]+z]).find(p=>clear(p,spec.half));
  if(!home)return null;
  const dropElevation=spec.mode==='air'?0:elevation;let dropPosition=[home[0],dropElevation+.35,home[2]];
  if(!space.clearGround([home[0],home[2]],[home[0],home[2]],.3,dropElevation)){const p=generated.sites.filter(q=>q.elevation===dropElevation).sort((a,b)=>Math.hypot(a.position[0]-home[0],a.position[1]-home[2])-Math.hypot(b.position[0]-home[0],b.position[1]-home[2]))[0];if(!p)throw Error('No reachable hostile supply fallback.');dropPosition=[p.position[0],dropElevation+.35,p.position[1]];}
  const a={id,classId,home,dropPosition,half:spec.half,district:site.district,layer:spec.mode==='air'?'air':site.layer??'surface',...extra};out.push(a);return a;
 };
 for(let i=0;i<generated.encounters.length;i++){
  const site=generated.encounters[i],classId=CLASS_IDS[i%CLASS_IDS.length],spec=CLASSES[classId];let p=null;
  if(spec.mode==='road'){
   const nodes=[...generated.network.nodes].sort((a,b)=>Math.hypot(a.position[0]-site.position[0],a.position[1]-site.position[1])-Math.hypot(b.position[0]-site.position[0],b.position[1]-site.position[1]));
   p=[nodes[0].position[0],spec.height,nodes[0].position[1]];
  }
  add('hostile-'+site.id,classId,site,p);
 }
 const district=generated.districts.find(d=>d.center[0]>0&&d.center[1]>0)??generated.districts[0],room=generated.sites.find(s=>s.district===district.id&&s.kind==='interior-objective');
 const depot=generated.sites.find(s=>s.district===district.id&&s.kind==='garage');
 const air=generated.sites.find(s=>s.district===district.id&&s.kind==='air-waypoint');
 add('breaker-guardian','guardian',room,null,{mission:true});
 add('breaker-road','road-interceptor',depot,[depot.position[0],.7,depot.position[1]+8],{mission:true});
 add('breaker-air','air-interceptor',air,[air.position[0]+20,48,air.position[1]],{mission:true});
 // Admission rejects absent essential opposition instead of silently shipping a
 // mission whose required opponent could never be reached or defeated.
 for(const id of ['breaker-guardian','breaker-road','breaker-air'])if(!out.some(a=>a.id===id))throw Error('Hostile placement is blocked: '+id);
 if(out.length>35)throw Error('Hostile catalogue exceeds its admitted actor budget.');
 const admitted=freeze(out);catalogueQueries.set(admitted,space);return admitted;
}
export function initialHostile(world,catalogue=hostileCatalogue(world)){
 return freeze({rules:'seclusion.hostile-state.v1',actors:catalogue.map(a=>({id:a.id,classId:a.classId,position:[...a.home],route:[],navTick:0,hp:CLASSES[a.classId].hp,status:'dormant',cooldown:0,alertTicks:0,searchTicks:0,waypoint:0})),
  collected:[],rigs:{road:'road-pulse',air:'air-pulse'},ownedRigs:['road-pulse','air-pulse'],nextSequence:0,
  mission:{id:'breaker-line',stage:0,branch:null,completed:false,rewardEarned:0},recoveries:0,checkpoint:'garage09',kills:0});
}
