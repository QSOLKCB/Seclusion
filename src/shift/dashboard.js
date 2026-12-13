// SPDX-License-Identifier: Apache-2.0
import {KITS} from './fares.js';
// Stillwater cab 09. Presentation only. The windscreen remains transparent.
const ink = '#090918', gold = '#ffcb36', aqua = '#69ffde', red = '#ff525f';
const digits = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];

function polygon(g, color, ...xy) {
  g.beginPath();
  for (let i=0; i<xy.length; i+=2) g.lineTo(xy[i],xy[i+1]);
  g.closePath();
  g.fillStyle=color;
  g.fill();
}
function rect(g,color,x,y,w,h) {
  g.fillStyle=color;
  g.fillRect(x,y,w,h);
}
function shade(g,y,h,...colors) {
  const gradient=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
  return gradient;
}
function text(g,color,value,x,y,size,align='left') {
  g.fillStyle=color;
  g.font='bold '+size+'px monospace';
  g.textAlign=align;
  g.fillText(value,x,y);
}
function screw(g,x,y) {
  g.beginPath();
  g.arc(x,y,4.5,0,Math.PI*2);
  g.fillStyle=shade(g,y-4,9,'#9290ab','#181528');
  g.fill();
  rect(g,ink,x-3,y-1,6,2);
}

// Seven-segment display. Leave unlit segments dimly visible in the glass.
function speedometer(g,v,compact) {
  const kmh=Math.round(Math.abs(v.speed)*3.6);
  const glass=g.createRadialGradient(0,125,4,0,125,158);
  glass.addColorStop(0,'#18233a');
  glass.addColorStop(1,'#09091800');
  rect(g,glass,-159,48,318,132);
  g.save();
  g.transform(1,0,-.11,1,-63,90);
  for (const n of String(kmh).padStart(3)) {
    const lit=digits[n] ?? '';
    const color=segment=>lit.includes(segment)?'#e9ffff':'#182137';
    for (const [key,y] of [['a',0],['g',31],['d',62]])
      polygon(g,color(key),1,y,5,y-4,32,y-4,36,y,32,y+4,5,y+4);
    for (const [key,x,y] of [['f',0,0],['b',37,0],['e',0,31],['c',37,31]])
      polygon(g,color(key),x,y+1,x+4,y+5,x+4,y+26,x,y+30,x-4,y+26,x-4,y+5);
    g.translate(52,0);
  }
  g.restore();
  text(g,'#c4c3e4','KM/H',-109,108,16,'center');
  rect(g,v.speed<0?red:gold,-125,118,31,32);
  text(g,ink,v.speed<0?'R':v.speed?'D':'N',-110,143,24,'center');
  if (!compact) {
    text(g,'#c4c3e4','CAB',111,108,16,'center');
    text(g,gold,'09',111,143,28,'center');
  }
  for (let i=0;i<31;i++) {
    const x=(i-15)*6.2;
    const active=i*5<kmh;
    polygon(g,active ? (i>=26?red:gold) : '#363349',
      x-3.7,78,x-1,68,x+3.3,68,x+.6,78);
  }
}

function wheel(g,steer) {
  g.save();
  g.translate(0,258);
  g.rotate(.30*steer);
  // Cast spokes and central boss below the instrument sight line.
  for (const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    polygon(g,ink,44,-52,214,-79,232,-37,78,12);
    polygon(g,'#5f5a70',60,-46,214,-72,218,-56,67,-15);
    polygon(g,'#302c43',99,-45,186,-62,142,-43);
    screw(g,107,-40);
    g.restore();
  }
  polygon(g,'#645f79',-104,0,-97,-59,-60,-82,60,-82,97,-59,104,0);
  polygon(g,'#171525',-100,0,-94,-55,-59,-78,59,-78,94,-55,100,0);
  for (let i=-2;i<=2;i++) polygon(g,gold,i*12,-70,i*12+7,-70,i*12,-58,i*12-7,-58);
  function arc(r,width,color,angle=0,span=2) {
    g.beginPath();
    const mid=angle-Math.PI/2;
    g.arc(0,0,r,mid-span,mid+span);
    g.lineWidth=width;
    g.strokeStyle=color;
    g.stroke();
  }
  arc(230,49,'#080815');
  arc(232,41,shade(g,-250,190,'#463956','#29253c','#171426'));
  arc(249,4,'#655870');
  arc(243,7,'#453d59');
  arc(218,9,'#181525');
  for (const sign of [-1,1]) {
    arc(232,42,'#131221',sign*1.18,.43);
    for (let i=0;i<15;i++) arc(233,34,'#272337',sign*(.8+i*.054),.01);
    arc(232,40,gold,sign*.73,.012);
    arc(232,40,gold,sign*.69,.009);
  }
  arc(232,42,gold,0,.055);
  arc(246,5,'#fff094',0,.055);
  g.restore();
}

function systems(g,state,small) {
  const hull=state.vehicle.hull, remaining=Math.max(0,state.nextPulse-state.tick);
  polygon(g,'#66607c',0,0,254,0,266,12,266,129,254,141,0,141,-10,131,-10,10);
  rect(g,'#211f35',-7,4,270,133);
  rect(g,shade(g,10,121,'#171729',ink,'#101120'),2,10,252,121);
  polygon(g,'#ffffff08',2,10,203,10,42,131,2,131);
  polygon(g,'#ffffff08',217,10,236,10,75,131,56,131);
  rect(g,'#302d48',12,71,232,2);
  function meter(y,label,value,fraction,color) {
    text(g,'#e1dff5',label,16,y,small?25:20);
    text(g,color,value,239,y,small?26:22,'right');
    for (let i=0;i<16;i++) {
      const x=17+i*14;
      rect(g,'#2c2840',x,y+10,11,10);
      rect(g,color,x,y+10,11*Math.max(0,Math.min(1,16*fraction-i)),10);
      rect(g,'#ffffff26',x,y+10,11,2);
    }
  }
  meter(38,'HULL',hull+'%',hull/100,hull<30?red:aqua);
  const kit=KITS[state.weapon??'pulse'];
  const delay=KITS[state.effects.findLast(e=>e.kind==='shot')?.weapon??'pulse'].delay;
  meter(99,kit.name.toUpperCase(),remaining?'CHARGE':'READY',1-remaining/delay,kit.color);
}

function panel(g,w,state,steer,compact,small) {
  // A 210-unit-high panel with a recessed central instrument cluster.
  const half=w/2;
  polygon(g,ink,-half,12,-half*.53,35,half*.53,35,half,12,half,210,-half,210);
  polygon(g,shade(g,18,65,'#83728a','#483d5a','#2f2c46'),
    -half,17,-half*.53,40,half*.53,40,half,17,half,85,-half,85);
  rect(g,shade(g,76,134,'#524a67','#29263e','#141222'),-half,76,w,134);
  rect(g,ink,-half,85,w,7);
  rect(g,'#756581',-half,93,w,2);
  for (const s of [-1,1]) {
    g.save();
    g.scale(s,1);
    for (let i=0;i<22;i++) {
      const x=half*(.54+i*.02), y=56-i*.67;
      polygon(g,'#19182d',x,y,x+half*.012,y,x+half*.027,y+10,x+half*.014,y+10);
    }
    polygon(g,ink,0,24,170,24,232,48,306,210,0,210);
    polygon(g,'#655c76',0,29,168,29,228,52,296,210,0,210);
    polygon(g,'#2c283e',0,33,165,33,225,57,280,210,0,210);
    polygon(g,ink,0,39,146,39,200,65,250,210,0,210);
    g.restore();
  }
  if (!compact) {
    const x=-Math.min(half*.63,447);
    rect(g,ink,x-5,73,120,117);
    rect(g,gold,x,78,110,40);
    text(g,ink,'TAXI',x+55,108,28,'center');
    for(let i=0;i<11;i++) rect(g,gold,x+i*10,118+(i%2)*10,10,10);
    text(g,aqua,String(state.kills).padStart(2,'0')+' DOWN',x+55,170,18,'center');
    screw(g,x+3,182);
    screw(g,x+107,182);
    for(let y=112;y<190;y+=13) rect(g,ink,306,y,Math.max(0,half-626),9);
  }
  speedometer(g,state.vehicle,compact);
  wheel(g,steer);
  g.save();
  const scale=Math.min(1.07,(half-(compact?114:270))/276);
  g.translate(half-273*scale-10,53);
  g.scale(scale,scale);
  systems(g,state,small);
  g.restore();
}

export function drawDashboard(canvas,state,steer=0) {
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if (!w || !h) return;
  const dpr=Math.min(window.devicePixelRatio||1,2,2048/w,1440/h);
  const width=Math.max(1,Math.round(w*dpr)), height=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const g=canvas.getContext('2d');
  g.save();
  g.setTransform(width/w,0,0,height/h,0,0);
  g.clearRect(0,0,w,h);
  const compact=w<700 || w<h;
  const scale=Math.min(h/720,w/(compact?758:1180));
  for (const s of [-1,1]) {
    g.save();
    g.translate(s<0?w:0,0);
    g.scale(s,1);
    const side=Math.min(w*.084,h*.16);
    polygon(g,ink,0,0,side,0,0,h*.83);
    polygon(g,'#423850',0,0,.85*side,0,0,h*.76);
    polygon(g,'#231f32',0,0,.74*side,0,0,h*.67);
    polygon(g,'#f48f46',side*.86,0,side*.89,0,0,h*.765,0,h*.752);
    g.restore();
  }
  g.translate(w/2,h-210*scale);
  g.scale(scale,scale);
  panel(g,w/scale,state,steer,compact,scale<.62);
  g.restore();
}
