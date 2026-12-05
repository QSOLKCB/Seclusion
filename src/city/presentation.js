// SPDX-License-Identifier: Apache-2.0
import {drawMachineInstruments,machineTitle} from '../machines/instruments.js';
import {mountedProfile} from '../hostile/equipment.js';
// Original modular signal instrument. Coordinates are model-space game units.
const chassis={service:['#637a7e','#e6b16a'],pulse:['#617e94','#71e9d4'],heavy:['#735c64','#ed8c6f'],signal:['#4c6661','#c3e184']};
function tint(hex,n){const k=parseInt(hex.slice(1),16);return 'rgb('+[k>>16,(k>>8)&255,k&255].map(v=>Math.min(255,Math.round(v*n))).join(',')+')';}
function polygon(g,points,fill,edge){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();
 if(edge){g.strokeStyle=edge;g.lineWidth=.008;g.stroke();}
}
export function instrumentGeometry({kind='service',housing='stock',optic='open',power='standard',yaw=0,reload=0}={}){
 const [metal,energy]=chassis[kind]||chassis.service,color=housing==='oxide'?'#9a6250':housing==='ivory'?'#ccd0be':metal;
 const cs=Math.cos(yaw),sn=Math.sin(yaw),faces=[];
 const project=([x,y,z])=>{const a=x*cs+z*sn,b=z*cs-x*sn;return [a-.55*b,-y-.37*b,b-.25*a-.18*y];};
 function casing(x,y,z,w,h,l,col,bevel=.18){
  const u=w/2,v=h/2,k=Math.min(w,h)*bevel;
  const section=[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]];
  const ends=[-1,1].map(dir=>section.map(([a,b])=>project([x+a,y+b,z+dir*l/2])));
  const facet=(pts,shade)=>faces.push({pts,depth:pts.reduce((a,p)=>a+p[2],0)/pts.length,fill:tint(col,shade)});
  facet(ends[0],.66);facet(ends[1],.85);
  for(let i=0;i<8;i++){const j=(i+1)%8;facet([ends[0][i],ends[0][j],ends[1][j],ends[1][i]],[.46,.65,.79,1.08,1.16,1.02,.84,.62][i]);}
 }
 // Four distinct original fictional frames. Model-space dimensions are visual only.
 let muzzle;
 if(kind==='pulse'){
  // Compact twin-emitter array, rounded power pod and short grip.
  casing(0,0,-.32,.88,.52,.92,color,.32);
  casing(0,-.34,-.28,.34,.58,.45,'#283946');
  casing(0,-.13,-.95,.54,.37,.27,'#293b48',.3);
  for(const x of [-.32,.32]){
   casing(x,.02,.44,.38,.38,.87,'#334b58',.37);
   casing(x,.02,.89,.40,.40,.16,energy,.40);
   casing(x,.02,.99,.20,.20,.08,'#162c33',.38);
   for(let i=0;i<3;i++)casing(x,.02,.15+i*.21,.43,.42,.055,color,.38);
  }
  casing(0,-.43-reload*.66,.06,.59,.38,.46,energy,.35);
  casing(0,.28,-.24,.53,.12,.53,'#94b0b1');
  muzzle=[0,.03,1.06];
 }else if(kind==='heavy'){
  // Broad rectangular disruptor, four visible capacitor banks and a deep foreguard.
  casing(0,.01,-.48,1.03,.66,1.22,color,.12);
  casing(0,-.06,-1.31,.78,.54,.62,'#2c373e');
  casing(0,-.43,-.58,.45,.68,.5,'#34434a');
  casing(0,-.55-reload*.72,.21,.83,.46,.7,energy,.1);
  casing(0,.02,.66,1.18,.61,.97,'#3b4b53',.1);
  for(const x of [-.47,.47]){
   casing(x,.14,.19,.34,.42,.76,color,.26);
   casing(x,-.18,.19,.34,.28,.76,energy,.23);
  }
  casing(0,.03,1.24,1.23,.62,.21,'#786a64',.10);
  for(const x of [-.31,.31])casing(x,.03,1.38,.35,.32,.12,'#15252d',.26);
  casing(0,.4,-.42,.64,.13,.6,'#a8aaa0');
  muzzle=[0,.04,1.51];
 }else if(kind==='signal'){
  // Long narrow signal rifle, separated upper rails and a distinctive tall scope.
  casing(0,-.07,-1.43,.45,.32,1.04,'#2e403d');
  casing(0,-.13,-1.89,.48,.58,.17,color,.1);
  casing(0,.09,-.49,.48,.42,1.12,color,.12);
  casing(0,-.31,-.56,.29,.57,.36,'#354943');
  casing(0,-.33-reload*.75,.13,.27,.43,.49,energy);
  casing(0,.04,.98,.29,.27,1.82,'#334a46',.12);
  for(const x of [-.19,.19])casing(x,.16,.96,.09,.12,1.82,energy,.1);
  casing(0,.04,2.01,.43,.35,.26,color,.14);
  casing(0,.04,2.19,.18,.18,.13,'#14272a');
  casing(0,.38,-.45,.15,.19,.5,'#34434a');
  casing(0,.51,-.35,.35,.35,.96,'#3b5051',.4);
  casing(0,.51,.17,.44,.43,.18,energy,.4);
  muzzle=[0,.04,2.32];
 }else{
  // Conventional angular service chassis with a single barrel and long magazine.
  casing(0,-.12,-1.19,.53,.44,.8,'#323f49');
  casing(0,0,-.35,.64,.48,1.45,color);casing(0,.24,-.27,.54,.09,1.33,'#a9b0a2');
  casing(0,-.34,-.06,.37,.55,.44,'#344951');casing(0,-.45-reload*.8,.21,.42,.56,.55,energy);
  casing(0,.03,.74,.45,.31,1.06,'#42565f');casing(0,.04,1.41,.46,.28,.19,color);
  casing(0,.03,1.54,.28,.16,.13,'#15242b');
  for(let i=0;i<5;i++)casing(0,.05,.35+i*.15,.49,.35,.045,metal);
  muzzle=[0,.04,1.76];
 }
 if(kind!=='signal'){
  const w=kind==='heavy'?1.03:kind==='pulse'?.88:.64,top=kind==='heavy'?.48:.33;
  for(let i=0;i<(power==='boost'?5:3);i++)casing(w*.5,.055,-.67+i*.16,.026,.085,.088,energy);
  if(optic==='lens'){casing(0,top+.11,-.18,.25,.25,.67,'#35454b');casing(0,top+.11,-.54,.19,.17,.035,energy);}
  else for(const x of [-.10,.10])casing(x,top,-.64,.06,.15,.12,'#303f48');
 }else if(optic==='lens')casing(0,.51,.27,.39,.39,.09,'#a0dca7',.35);
 casing(.13,-.43,-.78,.47,.47,.71,'#393f43');for(let i=0;i<3;i++)casing(.28,-.24-i*.09,-.52,.25,.09,.34,'#505457');
 return {faces:faces.sort((a,b)=>b.depth-a.depth),muzzle:project(muzzle)};
}
export function instrument(g,{flash=0,fit=null,...options}={}){
 const {faces,muzzle}=instrumentGeometry(options);
 g.save();
 if(fit){
  const pts=faces.flatMap(f=>f.pts),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const scale=Math.min(fit[0]/(x1-x0),fit[1]/(y1-y0));g.scale(scale,scale);g.translate(-(x0+x1)/2,-(y0+y1)/2);
 }
 for(const face of faces)polygon(g,face.pts,face.fill,'#263138');
 if(flash>0){const [x,y]=muzzle;g.save();g.translate(x,y);g.scale(flash,flash);
  polygon(g,[[-.10,0],[-.33,-.27],[-.16,-.18],[-.58,-.46],[-.13,-.32],[-.1,-.49],[.05,-.12],[.12,0]],'#ffe6aa');g.restore();}
 g.restore();
}

function cockpit(g,w,h,s,mount){
 const air=s.mode==='air',t=air?'#80e1cc':'#f0bd7f';
 g.save();g.scale(w/1000,h/560);
 for(const flip of [false,true]){g.save();if(flip){g.translate(1000,0);g.scale(-1,1);}
  polygon(g,[[0,0],[26,0],[70,307],[170,455],[134,477],[32,333]],'#34434a');
  polygon(g,[[0,431],[140,433],[228,470],[397,479],[412,560],[0,560]],'#16262e');
  polygon(g,[[0,441],[142,444],[223,480],[382,488],[380,494],[212,484],[133,451],[0,450]],'#768b85');g.restore();}
 g.fillStyle='#23333b';g.fillRect(270,500,460,60);g.fillStyle='#0a1b25';g.fillRect(295,510,410,46);
 g.font='bold 15px monospace';g.fillStyle=t;const speed=Math.round(Math.abs(air?s.aircraft.speed:s.vehicle.speed)*3.6);
 const build=mount?.build??s.machines?.assets[s.machines.active[air?'air':'road']].equipped;
 g.fillText(build?machineTitle(build.frame).toUpperCase():(air?'VT / 09':'COURIER / 09'),306,529);g.fillText(String(speed).padStart(3,'0')+' KM/H',515,529);
 g.font='12px monospace';g.fillText(air?'ALT '+s.aircraft.altitude.toFixed(1)+' M':'HULL '+s.vehicle.hull+'%',306,548);
 for(let i=0;i<20;i++){g.fillStyle=i<Math.ceil(speed/3)?t:'#384d52';g.fillRect(515+i*8,538,6,7);}
 if(build)drawMachineInstruments(g,s,build,mount);
 g.restore();
}
export class CityInstruments {
 constructor(canvas){this.canvas=canvas;this.g=canvas.getContext('2d');this.reset();}
 restoreReload(s){if(s.gear?.reloadLeft)this.reload=s.tick-s.gear.reloadDuration+s.gear.reloadLeft;}
 equip(tick,prior){this.swap=tick;this.prior=prior;}
 reset(){this.swap=-100;this.prior=null;this.shot=-100;this.reload=-100;this.damage=-100;this.hit=-100;this.defeat=-100;this.ready=0;this.phase=0;this.sway=0;this.focus=0;this.tick=-1;}
 observe(a,b,precision,{impact=false,hullDamage=false}={}){
  if(b.weapon.shots>a.weapon.shots||Object.entries(b.playability?.mounted??{}).some(([k,w])=>w.shots>(a.playability?.mounted[k]?.shots??w.shots)))this.shot=b.tick;
  if((!b.hostile||b.mode==='ground')&&((!b.gear&&b.notice==='reloaded')||b.notice==='reload-start'||b.gear?.reloadLeft>a.gear?.reloadLeft))this.reload=b.tick;
  if(hullDamage||b.health<a.health||b.vehicle?.hull<a.vehicle?.hull||b.aircraft?.hull<a.aircraft?.hull)this.damage=b.tick;
  if(impact||b.encounters?.some((n,i)=>n.id!=='escort-hauler'&&n.hp<a.encounters?.[i]?.hp)||b.patrols?.some((n,i)=>n.hp<a.patrols?.[i]?.hp)||b.annex?.guardHP<a.annex?.guardHP||Object.entries(b.sorties??{}).some(([k,n])=>n.hp<a.sorties?.[k]?.hp))this.hit=b.tick;
  if(b.hostile){
   if(b.hostile.actors.some(n=>n.hp<(a.hostile?.actors.find(p=>p.id===n.id)?.hp??n.hp)))this.hit=b.tick;
   if(b.hostile.kills>(a.hostile?.kills??b.hostile.kills))this.defeat=b.tick;
  }
  if(a.mode!==b.mode||b.notice==='equipped')this.ready=b.tick;
  this.phase+=Math.min(.25,Math.hypot(b.position[0]-a.position[0],b.position[1]-a.position[1])*2.4);
  this.sway=this.sway*.72+Math.sin(b.yaw-a.yaw)*.28;
  this.focus+=(Number(precision)-this.focus)*.32;this.tick=b.tick;
 }
 draw(s,{reduced=false,loadout={},mount=null}={}){
  const c=this.canvas,g=this.g;if(!g)return;
  const w=Math.max(1,c.clientWidth),h=Math.max(1,c.clientHeight);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  g.clearRect(0,0,w,h);
  if(s.mode!=='ground'){
   cockpit(g,w,h,s,mount);
   if(mount||s.playability){
    const age=s.tick-this.shot;
    if(s.hostile){drawHostileMount(g,w,h,s,age,reduced);}else if(s.playability){
     // The original pulse rig is visible from its operator seat; its aim is
     // exactly the authoritative camera aim, independent of chassis heading.
     g.save();g.translate(w*.5,h*.83);g.scale(h*.16,h*.16);
     for(const side of [-1,1]){
      g.save();g.translate(side*1.7,0);
      polygon(g,[[-.23,.7],[-.18,-.9],[.12,-1.12],[.26,.7]],'#415c60','#90cbb6');
      polygon(g,[[-.18,-.9],[-.14,-1.10],[.12,-1.12],[.13,-.89]],'#89e9cf');g.restore();
     }g.restore();
    }
    if(!s.hostile&&!reduced&&age>=0&&age<3){
     g.strokeStyle='#ffd58f';g.lineWidth=2;g.beginPath();
     for(const side of [-1,1]){g.moveTo(w*(.5+.15*side),h*.77);g.lineTo(w*(.5+.024*side),h*.54);}
     g.stroke();
    }
    this.markers(w,h,s.tick);
   }
   return;
  }
  const age=s.tick-this.shot,kick=age>=0&&age<7?1-age/7:0;
  const duration=s.gear?.reloadDuration||22,progress=(s.tick-this.reload)/duration;
  const reload=progress>=0&&progress<=1?Math.sin(Math.PI*progress):0;
  const ready=Math.max(0,1-(s.tick-this.ready)/14),motion=reduced?0:1;
  const swapAge=s.tick-this.swap,swapping=swapAge>=0&&swapAge<14;
  const holster=swapping?Math.sin(Math.PI*swapAge/14):0;
  if(swapping&&swapAge<7&&this.prior)loadout=this.prior;
  g.save();g.translate(w*(.655-.155*this.focus)+h*(Math.sin(this.phase)*.012+this.sway*.13)*motion,
   h*(.85+motion*(.26*holster+.10*reload+.075*ready-.032*kick+Math.cos(this.phase*2)*.008+Math.sin(s.tick*.031)*.002)));
  g.scale(h*.265,h*.265);g.rotate(motion*(reload*.42-kick*.055));instrument(g,{...loadout,yaw:.055+this.focus*.46,reload:reload*motion,flash:age>=0&&age<3&&!reduced?1-age/3:0});g.restore();
  this.markers(w,h,s.tick);
 }
 markers(w,h,tick){
  const g=this.g;
  if(tick-this.hit>=0&&tick-this.hit<10){g.strokeStyle='#91edcf';g.lineWidth=2;g.beginPath();for(const [x,y] of [[-1,-1],[-1,1],[1,-1],[1,1]]){g.moveTo(w/2+x*7,h/2+y*7);g.lineTo(w/2+x*12,h/2+y*12);}g.stroke();}
  if(tick-this.defeat>=0&&tick-this.defeat<18){g.strokeStyle='#ffd28b';g.lineWidth=2;g.strokeRect(w/2-16,h/2-16,32,32);}
  if(tick-this.damage<8){g.strokeStyle='rgba(241,122,86,.65)';g.lineWidth=5;g.strokeRect(2,2,w-4,h-4);}
 }
}

// Cosmetic cockpit feedback follows the selected rig, including a resumed reload.
export function mountedReadout(s){
 if(!s.hostile||s.mode==='ground')return null;
 const kind=s.mode==='air'?'air':'road',profile=mountedProfile(s,kind),weapon=s.playability.mounted[kind];
 const readiness=s.phase!=='running'||!(kind==='air'?s.aircraft:s.vehicle).hull?'UNAVAILABLE':weapon.reloadLeft?'RELOADING':weapon.cooldown?'COOLING':Math.max(0,weapon.heat-1)+profile.heat>100?'OVERHEATED':!weapon.mag?(weapon.reserve?'EMPTY · R RELOAD':'NO RESERVE'):'READY';
 return {profile,weapon,readiness,progress:weapon.reloadLeft?1-weapon.reloadLeft/profile.reload:0};
}
function drawHostileMount(g,w,h,s,age,reduced){
 const {profile:p,weapon,readiness,progress}=mountedReadout(s),heavy=p.id==='road-projector',lance=p.id==='air-lance',color=heavy?'#ffc678':lance?'#ccf092':'#83e7d4';
 const reload=weapon.reloadLeft?Math.sin(Math.PI*progress):0,recoil=!reduced&&age>=0&&age<7?(1-age/7)*.22:0;
 g.save();g.translate(w*.5,h*(.83+(reduced?0:reload*.06)+recoil*.08));g.scale(h*.16,h*.16);
 if(heavy){
  polygon(g,[[-.72,.8],[-.66,-.52],[-.40,-.80],[.40,-.80],[.66,-.52],[.72,.8]],'#826a4b','#e6c38b');
  for(let i=0;i<3;i++)polygon(g,[[-.68,-.35+i*.30],[.68,-.35+i*.30],[.67,-.23+i*.30],[-.67,-.23+i*.30]],color);
 }else for(const side of lance?[0]:[-1,1]){
  g.save();g.translate(side*1.7,0);const width=lance?.16:.23;
  polygon(g,[[-width,.7],[-width*.8,lance?-1.60:-.9],[width*.6,lance?-1.78:-1.12],[width*1.1,.7]],'#415c60',color);
  polygon(g,[[-width*.8,lance?-1.60:-.9],[-width*.6,lance?-1.76:-1.10],[width*.6,lance?-1.78:-1.12],[width*.56,lance?-1.59:-.89]],color);g.restore();
 }g.restore();
 if(!reduced&&age>=0&&age<3){
  g.strokeStyle=color;g.lineWidth=heavy?5:lance?1:2;g.beginPath();
  for(const side of heavy||lance?[0]:[-1,1]){g.moveTo(w*(.5+.15*side),h*.76);g.lineTo(w*(.5+.024*side),h*.53);}g.stroke();
 }
 g.save();g.fillStyle='#10242ddd';g.fillRect(w*.025,h*.76,w*.30,59);g.font='12px monospace';g.fillStyle=color;
 g.fillText(p.label,w*.035,h*.76+17);g.fillText(weapon.mag+'/'+p.capacity+' · '+weapon.reserve+' CELLS · '+readiness,w*.035,h*.76+34);
 if(weapon.reloadLeft){g.fillStyle='#43575b';g.fillRect(w*.035,h*.76+43,w*.27,5);g.fillStyle=color;g.fillRect(w*.035,h*.76+43,w*.27*progress,5);}g.restore();
}
