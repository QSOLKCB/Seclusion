// SPDX-License-Identifier: Apache-2.0
// Original modular signal instrument. Coordinates are model-space game units.
const chassis={service:['#637a7e','#e6b16a'],pulse:['#617e94','#71e9d4'],heavy:['#735c64','#ed8c6f'],signal:['#4c6661','#c3e184']};
function tint(hex,n){const k=parseInt(hex.slice(1),16);return 'rgb('+[k>>16,(k>>8)&255,k&255].map(v=>Math.min(255,Math.round(v*n))).join(',')+')';}
function polygon(g,points,fill,edge){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();
 if(edge){g.strokeStyle=edge;g.lineWidth=.008;g.stroke();}
}
export function instrument(g,{kind='service',housing='stock',optic='open',power='standard',yaw=0,reload=0,flash=0}={}){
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
 const length=kind==='signal'?1.6:kind==='pulse'?.65:1.06,w=kind==='heavy'?.84:.64;
 casing(0,-.12,-1.19,w*.82,.44,.8,'#323f49');
 casing(0,0,-.35,w,.48,1.45,color);casing(0,.24,-.27,w*.84,.09,1.33,'#a9b0a2');
 casing(0,-.34,-.06,.37,.55,.44,'#344951');casing(0,-.45-reload*.8,.21,.42,.48,.55,energy);
 casing(0,.03,.74,w*.70,.31,length,'#42565f');casing(0,.04,1.03+length*.36,w*.72,.28,.19,color);
 casing(0,.03,1.16+length*.36,.28,.16,.13,'#15242b');
 for(let i=0;i<5;i++)casing(0,.05,.35+i*.15,w*.77,.35,.045,metal);
 for(let i=0;i<(power==='boost'?5:3);i++)casing(w*.5,.055,-.67+i*.16,.026,.085,.088,energy);
 if(optic==='lens'||kind==='signal'){casing(0,.38,-.13,.25,.25,.76,'#35454b');casing(0,.38,-.54,.19,.17,.035,energy);}
 else{for(const x of [-.10,.10])casing(x,.34,-.66,.06,.17,.12,'#303f48');casing(0,.30,.94,.055,.19,.09,energy);}
 casing(.13,-.43,-.78,.47,.47,.71,'#393f43');for(let i=0;i<3;i++)casing(.28,-.24-i*.09,-.52,.25,.09,.34,'#505457');
 for(const face of faces.sort((a,b)=>b.depth-a.depth))polygon(g,face.pts,face.fill,'#263138');
 if(flash>0){const [x,y]=project([0,.04,1.38+length*.36]);g.save();g.translate(x,y);g.scale(flash,flash);
  polygon(g,[[-.10,0],[-.33,-.27],[-.16,-.18],[-.58,-.46],[-.13,-.32],[-.1,-.49],[.05,-.12],[.12,0]],'#ffe6aa');g.restore();}
}
function cockpit(g,w,h,s){
 const air=s.mode==='air',t=air?'#80e1cc':'#f0bd7f';
 g.save();g.scale(w/1000,h/560);
 for(const flip of [false,true]){g.save();if(flip){g.translate(1000,0);g.scale(-1,1);}
  polygon(g,[[0,0],[26,0],[70,307],[170,455],[134,477],[32,333]],'#34434a');
  polygon(g,[[0,431],[140,433],[228,470],[397,479],[412,560],[0,560]],'#16262e');
  polygon(g,[[0,441],[142,444],[223,480],[382,488],[380,494],[212,484],[133,451],[0,450]],'#768b85');g.restore();}
 g.fillStyle='#23333b';g.fillRect(270,500,460,60);g.fillStyle='#0a1b25';g.fillRect(295,510,410,46);
 g.font='bold 15px monospace';g.fillStyle=t;const speed=Math.round(Math.abs(air?s.aircraft.speed:s.vehicle.speed)*3.6);
 g.fillText(air?'VT / 09':'COURIER / 09',306,529);g.fillText(String(speed).padStart(3,'0')+' KM/H',515,529);
 g.font='12px monospace';g.fillText(air?'ALT '+s.aircraft.altitude.toFixed(1)+' M':'HULL '+s.vehicle.hull+'%',306,548);
 for(let i=0;i<20;i++){g.fillStyle=i<Math.ceil(speed/3)?t:'#384d52';g.fillRect(515+i*8,538,6,7);}
 g.restore();
}
export class CityInstruments {
 constructor(canvas){this.canvas=canvas;this.g=canvas.getContext('2d');this.reset();}
 equip(tick,prior){this.swap=tick;this.prior=prior;}
 reset(){this.swap=-100;this.prior=null;this.shot=-100;this.reload=-100;this.damage=-100;this.ready=0;this.phase=0;this.sway=0;this.focus=0;this.tick=-1;}
 observe(a,b,precision){
  if(b.weapon.shots>a.weapon.shots)this.shot=b.tick;
  if((!b.gear&&b.notice==='reloaded')||b.notice==='reload-start')this.reload=b.tick;
  if(b.health<a.health)this.damage=b.tick;
  if(a.mode!==b.mode||b.notice==='equipped')this.ready=b.tick;
  this.phase+=Math.min(.25,Math.hypot(b.position[0]-a.position[0],b.position[1]-a.position[1])*2.4);
  this.sway=this.sway*.72+Math.sin(b.yaw-a.yaw)*.28;
  this.focus+=(Number(precision)-this.focus)*.32;this.tick=b.tick;
 }
 draw(s,{reduced=false,loadout={}}={}){
  const c=this.canvas,g=this.g;if(!g)return;
  const w=Math.max(1,c.clientWidth),h=Math.max(1,c.clientHeight);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  g.clearRect(0,0,w,h);
  if(s.mode!=='ground'){cockpit(g,w,h,s);return;}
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
  if(s.tick-this.damage<8){g.strokeStyle='rgba(241,122,86,.65)';g.lineWidth=5;g.strokeRect(2,2,w-4,h-4);}
 }
}
