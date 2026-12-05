// SPDX-License-Identifier: Apache-2.0
// Temporary Seclusion-specific finite city construction. No renderer or simulation.
import {admitGeneratedWorld,createWorldQueries} from './world-admission.js';
export const GENERATOR='seclusion.genesis.generator.v1';
export const WORLD_FORMAT='seclusion.genesis.world.v1';
export const CORE_EXCLUSION=Object.freeze([-48,-36,48,60]);
export const DEFAULT_SPEC=Object.freeze({seed:2096,size:1024,districts:4,roadDensity:2,interiorDensity:2,theme:'mixed',resourceDensity:2,encounterDensity:2,budget:1280,edits:Object.freeze([])});
const themes=['industrial','residential','trading','research'];
const palettes={
 industrial:{name:'Ferrite Works',wall:[.38,.30,.24],roof:[.26,.29,.31],accent:[.95,.54,.18],height:16},
 residential:{name:'Lantern Terraces',wall:[.43,.50,.48],roof:[.26,.36,.39],accent:[.51,.88,.73],height:22},
 trading:{name:'Copper Exchange',wall:[.53,.35,.26],roof:[.31,.28,.33],accent:[.98,.73,.29],height:10},
 research:{name:'Signal Gardens',wall:[.34,.42,.58],roof:[.24,.29,.44],accent:[.46,.82,.96],height:26},
};
export function admitCitySpec(input={}){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype)throw TypeError('World settings must be an object.');
 const descriptors=Object.getOwnPropertyDescriptors(input),keys=Reflect.ownKeys(descriptors);
 if(keys.some(k=>typeof k!=='string'||!Object.hasOwn(DEFAULT_SPEC,k)||!Object.hasOwn(descriptors[k],'value')))throw TypeError('Unknown or executable world setting.');
 const spec={...DEFAULT_SPEC};for(const k of keys)spec[k]=descriptors[k].value;
 const integer=(k,lo,hi)=>{if(!Number.isSafeInteger(spec[k])||spec[k]<lo||spec[k]>hi)throw RangeError('Invalid '+k+'.');};
 integer('seed',0,0xffffffff);integer('roadDensity',1,3);integer('interiorDensity',1,3);integer('resourceDensity',1,3);integer('encounterDensity',0,3);integer('budget',256,1600);
 if(![512,1024].includes(spec.size)||spec.districts!==(spec.size===1024?4:1))throw RangeError('Choose one 512 m district or four districts in a 1024 m city.');
 if(!['mixed',...themes].includes(spec.theme))throw TypeError('Unknown region theme.');
 const values=(array,length,label)=>{
  if(!Array.isArray(array)||Object.getPrototypeOf(array)!==Array.prototype||array.length!==length||Reflect.ownKeys(array).length!==length+1)throw TypeError('Invalid '+label);
  return Array.from({length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(array,i);if(!d||!Object.hasOwn(d,'value'))throw TypeError('Executable '+label);return d.value;});
 };
 if(!Array.isArray(spec.edits)||spec.edits.length>32)throw RangeError('At most 32 manual geometry edits are supported.');
 const ids=new Set();
 spec.edits=Object.freeze(values(spec.edits,spec.edits.length,'edit list').map(edit=>{
  if(!edit||Object.getPrototypeOf(edit)!==Object.prototype||Reflect.ownKeys(edit).length!==4||!['id','center','size','color'].every(k=>Object.hasOwn(Object.getOwnPropertyDescriptor(edit,k)??{},'value')))throw TypeError('Expected id, centre, size and colour for each edit.');
  if(typeof edit.id!=='string'||!/^[a-z][a-z0-9-]{0,79}$/.test(edit.id)||ids.has(edit.id))throw TypeError('Unknown or duplicate edited identity.');ids.add(edit.id);
  const vector=(key,min,max)=>{const v=values(edit[key],3,'edited '+key);if(v.some(n=>!Number.isFinite(n)||n<min||n>max))throw RangeError('Invalid edited '+key);return Object.freeze(v);};
  return Object.freeze({id:edit.id,center:vector('center',-512,512),size:vector('size',.05,1024),color:vector('color',0,1)});
 }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0));
 return Object.freeze(spec);
}
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))freeze(v);Object.freeze(value);}return value;};
function rng(seed){let s=seed>>>0;return n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s%n;};}
const centre=(min,max)=>min.map((v,i)=>(v+max[i])/2);
const size=(min,max)=>min.map((v,i)=>max[i]-v);
const nodeKey=p=>'junction-'+p.map(n=>n<0?'m'+(-n):'p'+n).join('-');
function topology(roads){
 const lines=roads.filter(r=>r.kind!=='foot'),points=lines.map(r=>[r.from,r.to]);
 for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
  const a=lines[i],b=lines[j],ah=a.from[1]===a.to[1],bh=b.from[1]===b.to[1];
  if(ah===bh)continue;
  const h=ah?a:b,v=ah?b:a,p=[v.from[0],h.from[1]];
  if(p[0]>=Math.min(h.from[0],h.to[0])&&p[0]<=Math.max(h.from[0],h.to[0])&&p[1]>=Math.min(v.from[1],v.to[1])&&p[1]<=Math.max(v.from[1],v.to[1])){points[i].push(p);points[j].push(p);}
 }
 const vertices=new Map(),edges=[];
 for(let i=0;i<lines.length;i++){
  const axis=lines[i].from[0]===lines[i].to[0]?1:0;
  const ordered=[...new Map(points[i].map(p=>[nodeKey(p),p])).values()].sort((a,b)=>a[axis]-b[axis]);
  for(const p of ordered)vertices.set(nodeKey(p),{id:nodeKey(p),position:p});
  for(let n=1;n<ordered.length;n++)edges.push({id:lines[i].id+'-edge-'+n,road:lines[i].id,from:nodeKey(ordered[n-1]),to:nodeKey(ordered[n]),width:lines[i].width});
 }
 return {nodes:[...vertices.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),edges};
}
export function generateCity(input={}){
 const spec=admitCitySpec(input),random=rng(spec.seed),half=spec.size/2,bounds=[-half,-half,half,half];
 const districts=[],roads=[],boxes=[],sites=[],interiors=[],lifts=[],encounters=[],structures=[];
 const addBox=(id,c,d,color,material,district,layer='surface',solid=true)=>{
  const min=c.map((v,i)=>v-d[i]/2),max=c.map((v,i)=>v+d[i]/2);
  boxes.push({id,min,max,center:centre(min,max),size:size(min,max),color,material,district,layer,solid});
 };
 const addRoad=(id,from,to,width=18,kind='primary',district='city')=>{
  if(from[0]!==to[0]&&from[1]!==to[1])throw Error('Road construction must be axis aligned.');
  roads.push({id,from,to,width,kind,district,min:[Math.min(from[0],to[0])-width/2,Math.min(from[1],to[1])-width/2],max:[Math.max(from[0],to[0])+width/2,Math.max(from[1],to[1])+width/2]});
 };
 const grid=spec.size===1024?[-384,-128,128,384]:[-128,128];
 for(const coordinate of grid){
  addRoad('avenue-x-'+(coordinate+half),[coordinate,-half+24],[coordinate,half-24]);
  addRoad('avenue-z-'+(coordinate+half),[-half+24,coordinate],[half-24,coordinate]);
 }
 // The only connection into the preserved origin core is admitted by the host.
 addRoad('stillwater-gate',[0,80],[0,128],18);
 const axes=spec.districts===4?[-512,0]:[-256],themeOffset=random(4);
 for(const z of axes)for(const x of axes){
  const id='district-'+districts.length,theme=spec.theme==='mixed'?themes[(districts.length+themeOffset)%4]:spec.theme,p=palettes[theme];
  const district={id,name:p.name,theme,faction:theme==='research'?'circuit':theme==='industrial'||theme==='residential'?'guild':'neutral',bounds:[x,z,x+512,z+512],center:[x+256,z+256],color:p.wall};districts.push(district);
  if(spec.roadDensity>=2){const sx=x+256+(random(3)-1)*8;addRoad(id+'-cross-x',[sx,z+128],[sx,z+384],12,'secondary',id);}
  if(spec.roadDensity>=3){const sz=z+256+(random(3)-1)*8;addRoad(id+'-cross-z',[x+128,sz],[x+384,sz],12,'secondary',id);}
  let buildingIndex=0;
  for(const nz of [z+128,z+384])for(const nx of [x+128,x+384]){
   for(const sign of [1,-1]){
    const bid=id+'-building-'+buildingIndex,index=buildingIndex++;
    let cx=nx+sign*(48+random(4)*4),cz=nz+sign*(48+random(4)*4);
    const w=32+random(5)*4,d=24+random(3)*4,h=p.height+random(4)*2,turn=sign===1?0:2;
    if(cx-w/2<48&&cx+w/2>-48&&cz-d/2<60&&cz+d/2>-36)cx=Math.sign(cx)*(48+w/2+8);
    const transform=([a,b,c])=>[cx+sign*a,b,cz+sign*c];
    const box=(suffix,c,s,color=p.wall,material=theme+'-wall',layer='surface',solid=true)=>addBox(bid+'-'+suffix,transform(c),s,color,material,id,layer,solid);
    const open=spec.interiorDensity===3||spec.interiorDensity===2&&index%2===0||spec.interiorDensity===1&&index%4===0;
    structures.push({id:bid,district:id,theme,accessible:open,kind:index===4?'remote-facility':theme==='industrial'?'industrial':theme==='residential'?'residential':theme==='trading'?'market':'research',position:[cx,cz],size:[w,d],height:h});
    if(!open)box('closed',[0,h/2,0],[w,h,d]);
    else{
     const wall=.4,ceiling=3.6,front=-d/2,back=d/2,hall=front+6,door=3.4;
     box('roof',[0,(h+ceiling)/2,0],[w,h-ceiling,d],p.roof,theme+'-roof');
     box('left',[-w/2+wall/2,ceiling/2,0],[wall,ceiling,d]);box('right',[w/2-wall/2,ceiling/2,0],[wall,ceiling,d]);
     box('back',[0,ceiling/2,back-wall/2],[w,ceiling,wall]);
     for(const side of [-1,1])box('front-'+(side+1),[side*(w+door)/4,ceiling/2,front+wall/2],[(w-door)/2,ceiling,wall]);
     box('entry-lamp',[0,3.15,front-.25],[door,.25,.3],p.accent,theme+'-accent', 'surface',false);
     const rooms=[],doors=[],hallPoint=transform([0,0,front+3]);
     let edge=-w/2;
     for(let room=0;room<3;room++){
      const rx=-w/3+room*w/3,lo=rx-door/2,hi=rx+door/2;
      if(lo>edge)box('hall-'+room,[(edge+lo)/2,ceiling/2,hall],[lo-edge,ceiling,wall]);edge=hi;
      const rid=bid+'-room-'+room,position=transform([rx,0,(hall+back)/2]),doorPoint=transform([rx,0,hall]);
      if(room<2)box('partition-'+room,[rx+w/6,ceiling/2,(hall+back)/2],[wall,ceiling,back-hall]);
      box('locker-'+room,[rx+w/6-1.4,.65,back-1.0],[1.2,1.3,1.0],p.accent,theme+'-accent');
      const route=[transform([0,0,front-2]),transform([0,0,front]),hallPoint,transform([rx,0,front+3]),doorPoint,position];
      rooms.push({id:rid,name:['Receiving room','Workroom','Secure office'][room],position,door:doorPoint,elevation:0,layer:'surface',route});doors.push({id:rid+'-door',position:doorPoint,width:door,height:3.1});
      sites.push({id:rid+'-objective',kind:room===2?'checkpoint':'interior-objective',name:rooms.at(-1).name,district:id,building:bid,position:[position[0],position[2]],elevation:0,layer:'surface',clearance:.3});
      if(room<spec.resourceDensity)sites.push({id:rid+'-supply',kind:['ammo','medical','repair'][room],name:['Pulse supply locker','Medical station','Repair cabinet'][room],district:id,building:bid,position:[position[0]-sign*1.4,position[2]],elevation:0,layer:'surface',clearance:.3,footRoute:[[position[0],position[2]],[position[0]-sign*1.4,position[2]]]});
     }
     if(edge<w/2)box('hall-end',[(edge+w/2)/2,ceiling/2,hall],[w/2-edge,ceiling,wall]);
     const entrance=transform([0,0,front]),approach=[entrance[0],0,nz],outside=transform([0,0,front-2]);
     addRoad(bid+'-walk',[approach[0],approach[2]],[outside[0],outside[2]],4,'foot',id);
     if(index===4){const remote=rooms[2].position;sites.push({id:bid+'-remote',kind:'remote-facility',name:p.name+' remote dispatch',district:id,building:bid,position:[remote[0],remote[2]],elevation:0,layer:'surface',clearance:.3});}
     const interior={id:bid,district:id,name:p.name+' '+(index+1),theme,turn,center:[cx,cz],size:[w,d],entrance,approach,rooms,doors,route:[approach,outside,entrance,hallPoint]};interiors.push(interior);
     if(index===0){
      const upper=rooms[0].position,layer=id+'-maintenance',floor=-4.8,lower=[upper[0],floor,upper[2]],mid=[upper[0],floor+1.8,upper[2]];
      const add=(suffix,c,s,solid=true)=>addBox(layer+'-'+suffix,c,s,p.wall,theme+'-wall',id,layer,solid);
      add('floor',[mid[0],floor-.15,mid[2]],[18,.3,16],false);add('ceiling',[mid[0],floor+3.75,mid[2]],[18,.3,16]);
      add('west',[mid[0]-8.8,mid[1],mid[2]],[.4,3.6,16]);add('east',[mid[0]+8.8,mid[1],mid[2]],[.4,3.6,16]);
      add('north',[mid[0],mid[1],mid[2]-7.8],[18,3.6,.4]);add('south',[mid[0],mid[1],mid[2]+7.8],[18,3.6,.4]);
      add('partition',[mid[0]+3,mid[1],mid[2]-3.8],[.4,3.6,7.6]);add('partition-two',[mid[0]+3,mid[1],mid[2]+5.6],[.4,3.6,4.4]);
      const goal=[mid[0]+6,floor,mid[2]+1.7];
      lifts.push({id:layer+'-lift',district:id,upper:{position:upper,layer:'surface',elevation:0},lower:{position:lower,layer,elevation:floor},rooms:[{id:layer+'-room',position:goal,elevation:floor,layer,route:[lower,[mid[0],floor,mid[2]+1.7],goal]}]});
      sites.push({id:layer+'-entry',kind:'underground-access',name:'Maintenance lift',district:id,position:[upper[0],upper[2]],elevation:0,layer:'surface',lift:layer+'-lift',clearance:.3},
       {id:layer+'-return',kind:'lift-return',name:'Return to street level',district:id,position:[lower[0],lower[2]],elevation:floor,layer,lift:layer+'-lift',clearance:.3},
       {id:layer+'-objective',kind:'maintenance-objective',name:'Substation regulator',district:id,position:[goal[0],goal[2]],elevation:floor,layer,clearance:.3});
     }
    }
    if(theme==='industrial')box('stack',[w/4,h+2.5,d/4],[3,5,3],p.roof,theme+'-roof');
    if(theme==='research')box('antenna',[0,h+3,0],[1,6,1],p.accent,theme+'-accent');
    if(theme==='residential')box('upper',[0,h+2,0],[w*.65,4,d*.65],p.roof,theme+'-roof');
    if(theme==='trading')box('sign',[0,h+1.2,-sign*d/4],[w*.65,2.4,.8],p.accent,theme+'-accent');
    if(index<spec.encounterDensity*2)encounters.push({id:bid+'-patrol',kind:theme==='industrial'?'heavy':'patrol',district:id,position:[nx+sign*32,nz+sign*22],elevation:0,layer:'surface',radius:.8,returnRadius:45});
   }
  }
  const gx=x+128-44,gz=z+128+44,px=x+384+44,pz=z+384-44;
  addRoad(id+'-garage-drive',[gx,z+128],[gx,gz],12,'secondary',id);
  addRoad(id+'-parking',[gx-12,gz],[gx+12,gz],24,'parking',id);
  addRoad(id+'-pad-drive',[px,z+384],[px,pz],12,'secondary',id);
  addRoad(id+'-pad',[px-12,pz],[px+12,pz],24,'parking',id);
  sites.push({id:id+'-garage',kind:'garage',name:p.name+' motor depot',district:id,position:[gx,gz],elevation:0,layer:'surface',clearance:2,roadRoute:[[gx,z+128],[gx,gz]]},
   {id:id+'-pad',kind:'landing-pad',name:p.name+' flight apron',district:id,position:[px,pz],elevation:1.2,layer:'surface',clearance:1.45,airRoute:[[px,1.2,pz],[px,48,pz]]},
   {id:id+'-trade',kind:'trading',name:p.name+' cooperative',district:id,position:[gx+8,gz+8],elevation:0,layer:'surface',clearance:.3,footRoute:[[gx,gz],[gx+8,gz+8]]},
   {id:id+'-survey',kind:'air-waypoint',name:p.name+' survey beacon',district:id,position:[x+256,z+256],elevation:48,layer:'air',clearance:1.45});
 }
 // Infill reserves physical roads, entrances, supplies and actor footprints.
 // These windowless utility volumes advertise no doorway; admitted interiors
 // above remain the explorable buildings, rather than deceptive solid shells.
 const intersects=(min,max,a,b)=>min[0]<b[0]&&max[0]>a[0]&&min[1]<b[1]&&max[1]>a[1];
 for(const district of districts){
  const [x,z]=district.bounds,p=palettes[district.theme];let index=0;
  for(const dz of [64,224,288,448])for(const dx of [64,224,288,448]){
   const id=district.id+'-utility-'+index++,cx=x+dx,cz=z+dz,w=20+random(3)*4,d=20+random(3)*4,h=8+random(8)*2;
   const min=[cx-w/2-2,cz-d/2-2],max=[cx+w/2+2,cz+d/2+2];
   if(intersects(min,max,CORE_EXCLUSION.slice(0,2),CORE_EXCLUSION.slice(2)))continue;
   if(roads.some(r=>intersects(min,max,r.min,r.max))||boxes.some(b=>intersects(min,max,[b.min[0],b.min[2]],[b.max[0],b.max[2]])))continue;
   if([...sites,...encounters].some(s=>Math.abs(cx-s.position[0])<w/2+(s.clearance??s.radius??.3)+2&&Math.abs(cz-s.position[1])<d/2+(s.clearance??s.radius??.3)+2))continue;
   const routes=interiors.flatMap(i=>i.route.slice(1).map((b,n)=>[i.route[n],b]));
   if(routes.some(([a,b])=>intersects(min,max,[Math.min(a[0],b[0])-.5,Math.min(a[2],b[2])-.5],[Math.max(a[0],b[0])+.5,Math.max(a[2],b[2])+.5])))continue;
   const nearest=roads.filter(r=>r.kind==='primary').map(r=>{
    const vertical=r.from[0]===r.to[0],position=vertical?[r.from[0],cz]:[cx,r.from[1]];
    return {position,vertical,distance:Math.hypot(position[0]-cx,position[1]-cz)};
   }).sort((a,b)=>a.distance-b.distance)[0];
   const position=nearest.vertical?[cx+Math.sign(nearest.position[0]-cx)*(w/2+2),cz]:[cx,cz+Math.sign(nearest.position[1]-cz)*(d/2+2)];
   const query=createWorldQueries({bounds,roads,boxes});
   if(!query.clearGround(nearest.position,position,.3))continue;
   addBox(id+'-body',[cx,h/2,cz],[w,h,d],p.wall,district.theme+'-wall',district.id);
   addBox(id+'-roof',[cx,h+1,cz],[w*.6,2,d*.6],p.roof,district.theme+'-roof',district.id);
   structures.push({id,district:district.id,theme:district.theme,accessible:false,kind:'utility',position:[cx,cz],size:[w,d],height:h+2});
   if(random(3)<spec.resourceDensity)sites.push({id:id+'-salvage',kind:'salvage',name:'Recovered utility components',district:district.id,position,elevation:0,layer:'surface',clearance:.3,footRoute:[nearest.position,position]});
  }
 }
 for(const [suffix,c,s] of [['west',[-half+2,20,0],[4,40,spec.size]],['east',[half-2,20,0],[4,40,spec.size]],['north',[0,20,-half+2],[spec.size-8,40,4]],['south',[0,20,half-2],[spec.size-8,40,4]]])addBox('boundary-'+suffix,c,s,[.19,.24,.28],'boundary','city');
 for(const edit of spec.edits){
  const box=boxes.find(b=>b.id===edit.id);if(!box)throw Error('Edited box does not exist in this generated world: '+edit.id);
  box.center=[...edit.center];box.size=[...edit.size];box.color=[...edit.color];
  box.min=box.center.map((v,i)=>v-box.size[i]/2);box.max=box.center.map((v,i)=>v+box.size[i]/2);
  // Edited colours have their own native material identity; another box using
  // the original theme material must retain its appearance.
  box.material='edit-'+boxes.indexOf(box);
 }
 const network=topology(roads),gate={id:'stillwater-gate',position:[0,80],elevation:0,layer:'surface',hostConnection:[0,60]};
 // Complete spec is the content identity: no lossy checksum substitutes for it.
 const contentId=GENERATOR+'/'+JSON.stringify(spec);
 const world={format:WORLD_FORMAT,generator:GENERATOR,spec,contentId,bounds,coreExclusion:CORE_EXCLUSION,districts,roads,network,boxes,sites,interiors,lifts,encounters,structures,
  anchors:{gate,road:sites.filter(s=>s.kind==='garage').map(s=>s.id),air:sites.filter(s=>s.kind==='landing-pad').map(s=>s.id),foot:interiors.map(i=>i.id)}};
 const admission=admitGeneratedWorld(world);
 return freeze({...world,admission});
}
