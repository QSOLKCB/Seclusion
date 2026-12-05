// SPDX-License-Identifier: Apache-2.0
// All fixtures are authored in the same metre grid as the city. They never enter collision.
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';

export const TILES=Object.freeze({plate:0,slab:1,grate:2,road:3,ceramic:4,vent:5,beacon:6,glass:7,
 garage:8,annex:9,market:10,exchange:11,west:12,east:13,dispatch:14,hazard:15});
const inks=['#49626a','#485458','#475358','#414b51','#7e8982','#576c70','#69d3cb','#233e50'];
const signs=[['09','MAINTENANCE','GARAGE','#ffc584'],['R4','RELAY SYSTEMS','ANNEX','#fd957a'],
 ['M2','PAD SERVICES','MARKET','#77f2cd'],['NX','AUTHORIZATION','EXCHANGE','#e9c082'],
 ['W7','HAULERS GUILD','WEST WORKS','#f4b167'],['E3','BLACK CIRCUIT','EAST WORKS','#eaa1cb'],
 ['09','NORTH  /  SOUTH','DISPATCH','#9dddd9']];
export function atlas(){
 const tile=128,c=document.createElement('canvas');c.width=c.height=4*tile;
 const g=c.getContext('2d'),fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
 for(let id=0;id<16;id++){
  g.save();g.translate(id%4*tile,Math.floor(id/4)*tile);
  fill(0,0,128,128,inks[id]||'#13252b');
  let seed=137+id;
  const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<2200;i++){const n=noise();fill(noise()*128,noise()*128,1+noise()*3,1,n>.5?'#ffffff13':'#00000025');}
  if(id===0||id===4||id===1){
   const h=id===4?32:64,w=id===4?64:128;
   for(let y=0;y<128;y+=h)for(let x=0;x<128;x+=w){
    fill(x,y,w,2,'#1a2529');fill(x,y+2,w,1,'#a3ad9f');fill(x,y,2,h,'#273237');
    if(id===0){fill(x+13,y+12,86,2,'#233338');fill(x+16,y+14,77,1,'#99a5a2');}
    for(const v of [5,w-8]){fill(x+v,y+5,3,3,'#14222a');fill(x+v,y+5,2,1,'#a1b4ae');}
   }
  }else if(id===2||id===5){
   for(let y=3;y<128;y+=id===2?9:12){fill(3,y,122,5,'#19282d');fill(5,y+5,118,2,'#95a4a0');}
   for(const x of [0,64,125])fill(x,0,3,128,'#38454c');
  }else if(id===3){
   fill(0,0,128,2,'#2c353b');for(let j=0;j<12;j++)fill(noise()*128,noise()*128,10+noise()*34,1,'#171e251f');
  }else if(id===6){
   fill(0,0,128,128,'#2f5758');for(let y=5;y<128;y+=16)fill(4,y,120,10,'#ccfff0');
  }else if(id===7){
   for(let x=0;x<128;x+=32)for(let y=0;y<128;y+=24){
    fill(x+3,y+4,25,16,noise()>.45?'#7cb2ad':'#344651');fill(x+3,y+4,25,2,'#bdd3c4');}
  }else if(id===15){
   fill(0,0,128,128,'#26333b');g.fillStyle='#b58a4a';for(let k=-128;k<=128;k+=32){g.beginPath();g.moveTo(k,0);g.lineTo(k+15,0);g.lineTo(k+143,128);g.lineTo(k+128,128);g.fill();}
  }else{
   const [num,kicker,name,color]=signs[id-8];
   fill(0,0,128,128,'#14272e');fill(3,5,122,2,color);fill(4,119,120,4,color);
   g.fillStyle=color;g.font='bold 10px monospace';g.fillText(kicker,6,20);g.font='bold 49px monospace';g.fillText(num,7,72);
   g.font='bold 17px monospace';g.fillText(name,6,100,116);for(let x=8;x<78;x+=4+Math.floor(noise()*4))fill(x,107,2,5,color);
  }
  g.restore();
 }
 return c;
}
export function architecture(add){
 const steel=[.57,.64,.66],light=[1,.89,.69],jade=[.55,1,.85],dark=[.29,.38,.44];
 const beam=(x,y,z,w,h,d,t=0,col=steel)=>add([x,y,z],[w,h,d],col,t);
 const sign=(x,y,z,w,h,id)=>beam(x,y,z,w,h,.07,id,[1,1,1]);
 // Garage portal and suspended service rails face the approaching courier.
 for(const z of [17.3,20.3,23.3,26.3]){
  beam(0,3.94,z,11.8,.23,.33,0);beam(0,3.78,z,4.3,.09,.21,6,light);
  for(const x of [-5.72,5.72]){beam(x,2.0,z,.3,3.9,.42,0);beam(x,.62,z,.32,.27,.45,15);}
 }
 sign(0,3.30,17.45,4.8,1.03,TILES.garage);
 for(const x of [-4.7,4.7])beam(x,3.55,22,.15,.2,9,6,jade);
 // The carriageway is framed by interchange gantries and lit ducts on the existing walls.
 for(const z of [9,0,-10,-20]){
  for(const side of [-1,1]){
   beam(side*6.65,3.7,z,1.3,.45,.6,5);
   beam(side*6.34,3.3,z,.45,.12,.65,6,light);
   beam(side*7.05,3,z,.22,.20,9.5,0);
  }
 }
 sign(0,3.35,12.98,4.8,.94,TILES.dispatch);
 for(const x of [-2.35,2.35])beam(x,3.05,12.95,.16,.12,.3,6,jade);
 // Annex interior: ribbed doorway, inset equipment racks, suspended grid and status lights.
 for(const z of [-27.3,-29.6,-32.1,-34.1]){
  beam(2.6,3.04,z,5.46,.22,.22,2,dark);
  for(const x of [.02,5.19]){beam(x,1.6,z,.2,3.1,.24,0);beam(x,1.88,z,.23,.14,.26,6,jade);}
  beam(2.6,2.90,z,1.50,.08,.31,6,light);
 }
 for(const x of [.22,4.98]){beam(x,1.46,-31.2,.32,1.95,3.4,5);beam(x,2.49,-31.2,.34,.12,3.4,6,jade);}
 sign(2.6,2.96,-26.7,3.63,.88,TILES.annex);
 // Market awning stays at the eastern facade; the vertical VTOL corridor stays visibly open.
 for(const z of [-26,-23,-20]){beam(7.16,1.7,z,.24,3.4,.24);beam(8.15,3.46,z,2.2,.21,.26,15);}
 beam(8.3,3.55,-23.2,2.9,.16,7,2);sign(7.6,2.55,-20.1,2.2,.93,TILES.market);
 for(const x of [-5,5]){beam(x,4.1,48,.65,8.2,.75,0);beam(x,6.5,48,.69,1.9,.79,6,jade);}
 beam(0,8.0,48,11,.55,1,2);sign(0,7.04,47.8,8.3,1.55,TILES.exchange);
 sign(0,3.2,58.9,7.5,2.8,TILES.exchange);
 for(const side of [-1,1]){
  const faction=side<0?light:[.98,.59,.83];
  for(const z of [35,54]){
   const x=side*31;beam(x,5.5,z,19,.31,8.3,6,faction);
   for(let k=-8;k<=8;k+=4)beam(x+k,8.1,z,1,3,8.1,5);
   sign(x,4.45,z+(z===35?4.08:-4.08),8,2.1,side<0?12:13);
  }
 }
 // The existing flanking buildings and north wall form the Exchange hall.
 // Connect their upper faces across the road; leave the whole central floor passable.
 beam(0,4.55,55.5,12,.30,7.6,4,[.66,.66,.58]);
 for(const z of [52.3,55.5,58.5]){beam(0,4.28,z,11.8,.25,.36,0);beam(0,4.10,z,5.8,.08,.22,6,light);}
 sign(2.6,2.62,59.38,4.5,1.45,TILES.exchange);
 for(const side of [-1,1]){
  // A covered pedestrian passage connects the two works facades on each square.
  const x=side*30,tone=side<0?light:[.98,.56,.78];
  beam(x,4.15,44.6,9,.24,10.5,2);beam(x,3.97,44.6,.34,.17,10.45,6,tone);
  for(const z of [40.1,44.6,49.1]){beam(x,3.85,z,9,.25,.28,0);}
 }
 // Distant stepped cooling stacks and window bands belong to the skyline silhouette.
 for(let k=0;k<16;k++){
  const x=-70+k*9,z=-80-(k%3)*4,h=14+(k*17%23);
  beam(x,h/2,z,5+k%4,h,7,7,[.44,.57,.66]);beam(x,h+1,z,3,2,4,5);
  if(k%3===0){beam(x,h+4,z,.16,7,.16,0);beam(x,h+7.5,z,.3,.3,.3,6,light);}
 }
}
export function cityGeometry(base,includeCity=true,genesis=false){
 const data=base.slice(),uv=[];
 function map(part,tile){
  for(let i=0;i<part.length;i+=216){
   for(let face=0;face<6;face++){
    const plane=face<2?[2,1]:face<4?[0,2]:[0,1];
    const start=i+face*36;
    const signs=tile>=8&&tile<=14;
    const us=[],vs=[];
    for(let k=0;k<6;k++){us.push(part[start+k*6+plane[0]]);vs.push(part[start+k*6+plane[1]]);}
    const x0=Math.min(...us),y0=Math.min(...vs),w=Math.max(...us)-x0,h=Math.max(...vs)-y0;
    for(let k=0;k<6;k++)uv.push(signs?(us[k]-x0)/(w||1)*.998+.001:us[k]/2.4,signs?1-((vs[k]-y0)/(h||1)*.998+.001):-vs[k]/2.4,tile);
   }
  }
 }
 for(let i=0;i<base.length;i+=216){
  const part=base.slice(i,i+216),xs=[],ys=[],zs=[];
  for(let k=0;k<part.length;k+=6){xs.push(part[k]);ys.push(part[k+1]);zs.push(part[k+2]);}
  const top=Math.max(...ys),bottom=Math.min(...ys),z=(Math.max(...zs)+Math.min(...zs))/2;
  const tile=top<.1?3:bottom>3&&top-bottom<.6?2:z<-26&&Math.abs(xs[0])<7?4:top-bottom>7?7:i%432?0:1;
  map(part,tile);
 }
 if(includeCity)architecture((c,size,col,tile)=>{if(genesis&&(c[2]<-72||c[2]>58&&Math.abs(c[0])<8))return;const part=boxVertices(c,size,col);data.push(...part);map(part,tile);});
 return {data,uv};
}
