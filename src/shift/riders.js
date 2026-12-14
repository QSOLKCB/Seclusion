// SPDX-License-Identifier: Apache-2.0
import {DataTexture, Sprite, SpriteMaterial, SRGBColorSpace, NearestFilter}
  from '../../vendor/three/build/three.module.min.js';

// One local per district, in world.js order. Hair and jacket dyes are shared
// by the dispatch portraits and the figures waiting on the street.
function rider(name,age,job,line,skin,hair,coat) {
  return Object.freeze({name,age,job,line,skin,hair,coat});
}
export const RIDERS=Object.freeze([
  rider('Orla Venn',42,'Dock welder','Book me as cargo. It gets better cover.',2,0xcf4550,0xffa42b),
  rider('Lev Sato',31,'Grid tech','I cut the power. Why are the lights on?',1,0x267cf3,0x56fff1),
  rider('Juno Kade',59,'Astronomer','That red star just asked for my PIN.',3,0xd1ccff,0xad78ff),
  rider('Gus Bell',52,'Lift pilot','I fly for a living. Roads scare me.',0,0x88483b,0x4db3db),
  rider('Miro Vale',36,'Salvager','I sold you that door. It opens now?',3,0xdfff3f,0xff5c3b),
  rider('Inez Noor',28,'Tailor','Nice seats. I used to make body bags.',1,0x9f3da3,0x5fffc5),
  rider('Vera Lux',33,'Night DJ','That siren samples my first single.',2,0xff3887,0x55efff),
  rider('Sol Park',46,'Diver','The bay is warm. Nobody knows why.',1,0x258f93,0xffdb45),
  rider('Ada Rook',39,'Turbine tech','Hear that hum? You should be hearing two.',3,0xde502e,0xaaf556),
  rider('Dex Moss',26,'Game fixer','You charge extra for the last life too?',0,0x23cb8e,0xeb5dff),
  rider('Paz Quinn',54,'Coroner','Good. This one has a pulse.',1,0xb5d7ec,0x61d7ff),
  rider('Niko Ray',37,'ID dealer','Pick a name. You look like a Neil.',2,0x6e4bc1,0xff5273),
  rider('Uma Pike',43,'Salt miner','Smell the sea? Been dry for thirty years.',0,0xf2a143,0x59ffc1),
  rider('Bo Jin',62,'Signalman','All green. Just like the night it happened.',1,0x575575,0xff902c),
  rider('Kira Holt',32,'Orbital cook','My other ride burned up on re-entry.',3,0x5a60d2,0xffdd54),
  rider('Rafe Bloom',66,'Pump keeper','You take cash? My bank is underwater.',2,0xb0c1d6,0x68dcff)
]);

// Keep numeric district identities stable for all archived shifts.
// Visiting workers rotate through the express, quiet and local slots.
const guests=Object.freeze([
  rider('Malik Flux',38,'Memory courier','Meter running? My memories are rented.',3,0x6056d5,0x71ff91),
  rider('Tess Ion',41,'Tunnel surveyor','I found a station below the last stop.',1,0xe36729,0xffda59),
  rider('Jax Okoro',47,'Synth mechanic','The arm works. It just hates my music.',2,0x384360,0xff854e),
  rider('Rei Static',30,'Pirate host','Wave at the sky. We’re live in orbit.',0,0x44c8f2,0xf960ce),
  rider('Vik Serrano',29,'Holo boxer','The black eye is a paid placement.',1,0xf34360,0x57e9ff),
  rider('Zia Coil',55,'Drone shepherd','If the flock follows us, keep driving.',3,0xf5cfea,0xff7e97)
]);
export const CAST=Object.freeze([...RIDERS,...guests].map((r,i)=>Object.freeze({...r,
  gender:[1,3,4,7,9,11,13,15,16,18,20].includes(i)?'man':'woman'})));
export function passengerId(state,slot=state.selected){
  return state.afterglow && slot===(state.fares+1)%3
    ? RIDERS.length+state.fares%guests.length : state.offers[slot].rider;
}

const ink=0x100f26, midnight=0x242039, steel=0x535778, mist=0xb6ccdc, white=0xfff5df;
const skinTones=[
  [0x903952,0xe48172,0xffc597,0xffe8c2],
  [0x782f47,0xbf5d53,0xee9861,0xffd187],
  [0x58223e,0x98474b,0xcf7151,0xffb570],
  [0x381d3c,0x65314b,0x94484a,0xe48455]
];
const shade=c=>(c&0xfefefe)>>1;
const shine=c=>shade(c)+0x7f7f7f;

// Whole pixel rectangles and stepped polygon edges. Identical pixels can be
// sent to Canvas ImageData (top down) or a Three texture (bottom up).
function pen(data,width,left,top,scale=1,invert=false) {
  function box(color,x,y,w,h) {
    for(let v=top+y*scale;v<top+(y+h)*scale;v++){
      let i=(invert ? data.length-(v+1)*width*4 : v*width*4)+(left+x*scale)*4;
      for(let n=0;n<w*scale;n++){
        data[i++]=color>>16;
        data[i++]=(color>>8)&255;
        data[i++]=color&255;
        data[i++]=255;
      }
    }
  }
  function shape(color,...points) {
    const rows=points.filter((_,i)=>i%2);
    const end=Math.max(...rows);
    for(let y=Math.min(...rows);y<end;y++) {
      const xs=[];
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2) {
        const a=points[i+1], b=points[j+1];
        if ((a>y)!==(b>y)) xs.push(Math.round(points[i]+(points[j]-points[i])*(y+.5-a)/(b-a)));
      }
      xs.sort((a,b)=>a-b);
      for(let k=0;k<xs.length;k+=2)box(color,xs[k],y,xs[k+1]-xs[k],1);
    }
  }
  return {box,shape};
}

// Hair silhouettes and reflected light, hand drawn on a 40-pixel grid.
const cuts=[
  [[8,17,6,8,11,4,20,3,29,7,31,13,25,10,12,12,11,18],[8,10,11,5,22,4,15,6]],
  [[10,17,4,10,9,10,6,4,13,6,17,1,17,6,27,2,24,6,33,5,25,12,15,10],[9,7,14,8,16,4,16,10]],
  [[6,29,6,12,10,5,20,2,29,5,32,12,34,28,29,25,27,13,21,8,14,16,11,29],[7,20,8,10,13,5,20,4,13,8]],
  [[9,17,6,9,12,4,25,4,31,10,26,14,12,13,11,17],[9,10,10,6,19,5,15,8]],
  [[13,11,14,3,19,6,21,1,25,6,30,5,26,12,20,10],[16,6,20,8,21,4,22,9]],
  [[7,18,6,9,14,4,23,5,31,11,28,15,22,9,10,19],[7,13,9,8,19,5,14,9]],
  [[4,26,7,8,15,3,26,4,34,10,29,9,31,14,24,9,18,17,19,13,8,26,11,18],[6,17,9,8,17,4,23,5,16,7]],
  [[7,23,6,13,9,6,17,3,26,5,31,12,31,24,28,20,25,11,13,11,10,21],[8,14,10,7,16,5,13,9]],
  [[8,17,8,7,15,4,23,6,29,5,31,10,25,13,15,11,12,16],[9,11,10,8,17,5,14,9]],
  [[9,15,5,5,7,3,30,4,28,11,17,10,11,12],[7,5,27,5,15,7,8,7]],
  [[8,16,7,9,15,4,23,4,29,9,27,13,23,8,17,12,11,13],[9,11,12,7,21,5,16,8]],
  [[9,23,5,13,6,6,16,7,26,3,33,5,27,12,19,10,12,13],[7,10,17,8,29,5,22,9]],
  [[8,19,5,8,10,5,25,5,31,9,28,16,25,10,21,14,20,10,12,18],[8,11,9,7,15,6,12,9]],
  [[8,17,7,9,12,4,25,4,31,10,26,14,12,13,11,17],[9,10,10,6,19,5,15,8]],
  [[9,23,4,14,6,7,12,6,16,2,26,4,31,9,28,12,21,8,16,14,15,11,11,17],[6,14,7,9,13,7,17,4,14,9]],
  [[9,18,5,11,8,11,7,6,16,7,21,11,25,7,30,9,28,13,24,10,21,13,12,10],[8,8,13,8,18,10,11,9]],
  [[10,14,9,6,13,6,16,2,25,2,31,7,26,11,17,9],[12,8,17,3,26,4,18,6]],
  [[6,28,5,9,12,4,27,5,32,13,21,10,10,18,11,29],[7,16,7,9,14,6,10,12]],
  [[9,14,9,8,16,4,25,5,29,10,16,9],[10,11,15,6,22,6,16,7]],
  [[6,24,6,13,4,5,16,8,25,2,34,6,27,14,26,10,11,14],[11,10,24,4,31,5,22,7]],
  [[12,12,15,5,18,7,20,1,24,5,31,2,27,11],[16,9,21,4,24,7,22,8]],
  [[6,20,6,7,12,4,19,6,24,3,31,9,28,15,23,9,12,13],[8,11,11,6,17,7,12,9]]
];

function bust(p,index) {
  const {box,shape}=p, {skin,hair,coat}=CAST[index], [deep,shadow,face,lit]=skinTones[skin];
  const bright=shine(coat), broad=[0,3,4,9,13,15,16,18,20].includes(index);
  if(index===5 || index===10) for(const x of index===5?[3,25]:[5]) {
    box(ink,x,3,11,10);box(shade(hair),x+1,4,9,8);box(hair,x+2,3,7,6);box(shine(hair),x+2,4,4,1);
  }
  if(index===8 || index===12) for(let y=8;y<32;y+=4) {
    const x=5+(y%8)/2;
    box(ink,x-1,y-1,6,6);box(hair,x,y,4,4);box(shine(hair),x,y,2,2);
  }
  // Jacket, high collar and neck.
  shape(ink,0,40,2,34,10,30,8,25,30,26,30,31,38,34,40,40);
  shape(coat,1,40,3,35,12,31,10,27,16,29,21,38,28,27,29,32,37,35,39,40);
  shape(shade(coat),22,40,28,33,37,35,39,40);
  shape(midnight,5,40,12,35,13,31,19,36,24,35,29,31,31,40);
  shape(shadow,14,24,25,25,25,33,20,37,14,32);
  shape(deep,15,27,25,29,24,32,20,34);
  box(bright,5,35,4,1);box(white,4,36,2,1);box(ink,32,36,4,2);
  box(ink,7,15,25,6);box(shadow,8,16,23,4);box(lit,8,16,2,2);
  const jaw=broad ? 2 : 0;
  shape(ink,9,17,11,8,25,6,30,12,30,21,25+jaw,30,18-jaw,30,10,23);
  shape(shadow,10,16,12,9,24,7,29,12,29,21,24+jaw,29,18-jaw,29,11,22);
  shape(face,13,11,23,8,27,13,26,20,28,21,24+jaw,28,19,28,15,24,15,21,12,20);
  shape(lit,12,13,18,10,22,10,18,14);
  box(lit,14,20,4,1);box(lit,20,27,4,1);
  // Eyes, brows, nose and mouth.
  for(const x of [13,23]) {
    box(deep,x,16,5,3);box(ink,x-1,15,6,1);
    box(ink,x+(x<20?3:-1),index%3===0?14:16,2,1);
    box(white,x,17,5,1);box(ink,x+2,17,2,2);box(bright,x+2,17,1,1);
  }
  shape(shadow,21,16,24,22,20,23,19,22);box(lit,21,18,1,3);
  box(deep,20,22,3,1);box(ink,18,24,7,1);box(deep,19,25,5,1);
  box(lit,19,25,3,1);box(ink,24+(index%2),23,1,1);
  box(coat,10,21,1,3);box(white,10,22,1,1);
  const [cut,gleam]=cuts[index];
  shape(ink,...cut.map((v,i)=>v+(i%2 ? 1 : 0)));
  shape(hair,...cut);shape(shine(hair),...gleam);
  // Job-specific kit.
  function goggles(y,color) {
    box(ink,9,y+1,22,3);
    for(const x of [11,22]){
      box(ink,x,y,8,6);box(shade(color),x+1,y+1,6,4);
      box(color,x+1,y+1,6,2);box(white,x+2,y+1,2,1);
    }
  }
  if(index===16){
    box(ink,10,14,21,6);box(coat,10,16,21,2);box(white,23,16,5,1);
    for(let x=13;x<=25;x+=4)box(coat,x,20,1,2);
  }
  if(index===17)goggles(8,coat);
  if(index===18){
    shape(hair,11,19,18,26,25,25,28,21,27,29,21,33,13,29);
    box(ink,22,13,9,9);box(steel,23,14,7,7);box(coat,24,15,5,5);box(white,25,16,2,2);
  }
  if(index===20){
    box(steel,11,20,5,6);box(steel,25,20,4,6);box(steel,15,26,11,4);
    for(let x=16;x<26;x+=3)box(coat,x,27,2,2);
    box(ink,21,14,8,5);box(hair,22,16,6,1);
  }
  if(index===21)goggles(14,coat);
  if(index===0 || index===3)goggles(8,index===0?coat:mist);
  if(index===2 || index===9)goggles(15,index===2?0x44edff:coat);
  if(index===3 || index===13 || index===15) {
    if(index!==13)shape(hair,11,20,18,27,24,27,28,23,26,29,20,32,14,29);
    shape(hair,14,26,17,23,25,23,28,26,22,24,18,24);
    box(shine(hair),17,23,3,1);
  }
  if(index===1 || index===11 || index===15) {
    const x=index===11 ? 21 : 10;
    box(midnight,x,14,9,6);box(steel,x+1,15,7,4);box(ink,x+1,16,7,2);
    box(coat,x+3,16,4,2);box(white,x+4,16,2,1);box(midnight,x+1,20,2,3);
  }
  if(index===4 || index===10 || index===12) {
    shape(midnight,10,19,19,22,28,20,27,27,23,30,17,30,13,26);
    box(steel,16,23,10,4);
    for(const x of [17,20,23])box(coat,x,24,2,2);
    if(index===12)for(const x of [11,25]){box(ink,x,22,5,6);box(mist,x+1,23,3,4);}
  }
  if(index===6 || index===8 || index===19) {
    box(ink,6,13,5,10);box(coat,7,14,4,8);box(white,7,15,1,4);
    box(ink,9,16,2,4);box(midnight,9,22,2,3);box(ink,10,25,7,1);box(coat,15,24,3,2);
    box(white,27,19,1,2);box(coat,26,20,3,1);
  }
  if(index===5 || index===7 || index===14) {
    box(ink,10,15,21,5);box(shade(coat),11,16,19,3);box(coat,11,16,19,1);
    shape(white,15,16,18,16,15,19,12,19);
    if(index===14)box(coat,24,17,3,5);
  }
  if(index===13) {
    shape(midnight,6,12,8,6,21,3,31,6,29,12);
    box(coat,9,9,21,3);box(ink,12,12,22,2);box(white,19,7,4,3);
  }
}

export function drawPortrait(canvas,index) {
  if (!Number.isInteger(index) || !RIDERS[index]) throw RangeError('Unknown rider');
  drawPassenger(canvas,index);
}
export function drawPassenger(canvas,index) {
  if (!Number.isInteger(index) || !CAST[index]) throw RangeError('Unknown passenger');
  canvas.width=canvas.height=80;
  const g=canvas.getContext('2d'), pixels=g.createImageData(80,80);
  const art=pen(pixels.data,80,0,0,2), tint=shade(CAST[index].coat);
  art.box(midnight,0,0,40,40);
  art.shape(tint,0,20,20,0,40,0,40,20,20,40,0,40);
  for(let y=1;y<40;y+=3)art.box(midnight,0,y,40,1);
  bust(art,index);
  g.putImageData(pixels,0,0);
}

const frameWidth=80, frameHeight=172;
function hailing(data,index,phase) {
  const x=phase*frameWidth, width=frameWidth*2;
  const {box,shape}=pen(data,width,x,0,1,true);
  const {coat,skin}=CAST[index], glove=skinTones[skin][2];
  for(const foot of [23,43]){
    const lean=foot<40 ? -3 : 4;
    shape(ink,foot,91,foot+15,91,foot+12+lean,167,foot+lean,167);
    box(steel,foot+3,100,9,29);box(midnight,foot+1,104,7,23);
    box(shade(coat),foot+lean+1,130,10,27);box(coat,foot+lean+2,132,3,23);
    box(ink,foot+lean-3,162,20,9);box(mist,foot+lean-2,169,18,2);
  }
  // The elbow stays put while the glove swings over the shoulder.
  const hand=phase ? 59 : 72;
  shape(ink,48,51,65,32,hand-4,9,hand+4,9,74,38,54,67);
  shape(coat,51,51,67,33,hand-3,10,hand+3,10,72,37,54,64);
  box(ink,hand-5,2,10,15);box(glove,hand-4,3,8,12);box(white,hand-4,10,8,3);
  shape(ink,14,51,38,44,57,52,55,101,20,101,19,77,16,97,6,96);
  shape(coat,16,53,36,47,55,53,53,91,21,91,20,64,14,90,9,90);
  shape(shade(coat),23,62,40,55,54,64,52,89,24,89);
  box(midnight,29,64,14,26);box(mist,34,64,3,22);
  box(white,45,65,7,4);box(ink,24,89,26,5);box(mist,32,89,8,5);
  // Reflective workwear, cross-body courier bags and split raincoats.
  if([0,4,8,12,13].includes(index)){
    for(const y of [74,80])box(shine(coat),21,y,33,3);
    for(const x of [23,44]){box(ink,x,89,8,10);box(steel,x,90,8,4);}
  } else if([1,5,6,9,11,14].includes(index)){
    shape(ink,19,54,26,53,55,88,49,91);
    box(ink,39,85,22,20);box(shade(coat),41,87,18,16);
    box(coat,41,87,18,8);box(white,47,93,5,4);
  } else {
    shape(ink,19,91,55,91,64,129,39,125,37,103,32,125,11,128);
    shape(coat,19,95,33,95,29,122,14,124);
    shape(shade(coat),41,95,54,95,60,125,43,122);
  }
  box(ink,8,91,9,12);box(glove,9,92,7,9);
  bust(pen(data,width,x+16,16,1,true),index);
}

// One two-frame texture per offer slot. Only a passenger change repaints it.
// The scene owns all three sprites, their materials and maps through disposal.
export function waitingRiders(scene,world) {
  const slots=Array.from({length:3},()=>{
    const map=new DataTexture(new Uint8Array(8*frameWidth*frameHeight),2*frameWidth,frameHeight);
    map.colorSpace=SRGBColorSpace;
    map.minFilter=map.magFilter=NearestFilter;
    map.repeat.x=.5;
    const person=new Sprite(new SpriteMaterial({map,alphaTest:.5,transparent:false}));
    person.center.set(.5,0);
    person.scale.set(3.4*frameWidth/frameHeight,3.4,1);
    person.visible=false;
    scene.add(person);
    return {person,map,rider:null};
  });
  return state=>{
    slots.forEach((slot,i)=>{
      const {person,map}=slot, offer=state.offers?.[i];
      person.visible=Boolean(offer && !state.carrying);
      if(!person.visible)return;
      const id=passengerId(state,i);
      if(slot.rider!==id){
        const data=map.image.data;
        data.fill(0);
        hailing(data,id,0);
        hailing(data,id,1);
        map.needsUpdate=true;
        slot.rider=id;
      }
      // Wait outside the pickup circle. The first stop is mid-block. At a
      // junction stand diagonally outside both regular +/-5 m traffic lanes.
      const [x,z]=world.stops[offer.pickup].position;
      person.position.set(x+(offer.pickup===0?16:11.5),.07,z-(offer.pickup===0?0:11.5));
      map.offset.x=(Math.floor(state.tick/18)+i)%2*.5;
    });
  };
}
