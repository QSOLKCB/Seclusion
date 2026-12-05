// SPDX-License-Identifier: Apache-2.0
import {courierModel,shuttleModel} from '../city/vehicles.js';
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';

const primer=[.39,.52,.52],amber=[.85,.46,.22],lamp=[.66,.96,.82],
      rail=[.18,.24,.27],wheel=[.10,.14,.15],window=[.12,.30,.36];
function newBody(frame,paint = primer) {
  const mesh=[];
  const box=(x,y,z,w,h,d,color)=>boxVertices([x,y,z],[w,h,d],color,mesh);
  if(frame === 'dray'){
    // Low bed and tall offset front cabin. Narrow deck fits the car's swept footprint.
    box(0,.41,0,1.55,.25,2.95,rail);
    box(0,.73,-.87,1.45,.50,.90,paint);
    box(0,1.05,-.85,1.34,.26,.81,window);
    box(0,1.23,-.84,1.38,.10,.85,paint);
    box(0,.63,.53,1.47,.18,1.68,amber);
    for(const side of [-1,1]) {
      box(side*.69,.79,.53,.10,.23,1.68,paint);
      for(const z of [-.93,.87]) {
        box(side*.78,.29,z,.21,.54,.60,wheel);
        box(side*.78,.59,z,.22,.09,.66,paint);
      }
      box(side*.54,.73,-1.34,.33,.10,.04,lamp);
    }
  } else if(frame==='tern'){
    // Short central cabin; four distinct lift nacelles on twin transverse spars.
    box(0,0,-.08,.46,.34,1.82,paint);
    box(0,.25,-.47,.43,.22,.65,window);
    for(const z of [-.50,.44]){
      box(0,-.05,z,1.89,.12,.19,rail);
      for(const side of [-1,1]) {
        box(side*.88,0,z,.37,.29,.54,paint);
        box(side*.88,-.17,z,.27,.07,.37,lamp);
      }
    }
    for(const side of [-1,1]){
      box(side*.29,.10,.74,.11,.42,.61,amber);
      box(side*.23,-.25,.07,.07,.09,1.17,rail);
    }
  } else throw Error('Unknown machine frame');
  return mesh;
}


const finishes = {
  graphite: [.36,.43,.46],
  jade: [.15,.57,.44],
  flare: [.82,.33,.18],
};

// The workshop and deployed vehicle consume the same model-space geometry.
export function machineModel(build) {
  const paint=finishes[build.paint];
  if(!paint)throw TypeError('Unknown machine finish');
  let mesh;
  if(build.frame==='courier')mesh=courierModel(paint);
  else if(build.frame==='shuttle')mesh=shuttleModel(paint);
  else mesh=newBody(build.frame,paint);
  const road=build.frame==='dray'||build.frame==='courier';
  const part=(at,size,color)=>boxVertices(at,size,color,mesh);
  if(build.cargo==='rack'){
    const y=road?.99:.36,z=road?.85:.43;
    part([0,y,z],road?[1.02,.29,.72]:[.41,.19,.44],[.54,.41,.29]);
    for(const dx of [-1,1])part([dx*(road?.28:.13),y,z],[.053,road?.31:.21,road?.74:.46],rail);
  }
  if(build.hull==='plated'){
    for(const sign of [-1,1])part([sign*(road?.87:.37),road?.67:.05,.04],
      road?[.08,.24,1.82]:[.09,.21,1.09],[.43,.48,.47]);
  }
  return mesh;
}

// Orthographic inspection of the very same triangles used by RigidMesh. Canvas
// painting happens only on an inspection change, never on a campaign tick.
export function drawMachinePreview(canvas,mesh,degrees) {
  const g=canvas.getContext('2d');
  if(!g)return;
  const w=canvas.width,h=canvas.height,theta=degrees*Math.PI/180;
  const cos=Math.cos(theta),sin=Math.sin(theta),tilt=.32;
  const ct=Math.cos(tilt),st=Math.sin(tilt);
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  const triangles=[];
  for(let i=0;i<mesh.length;i+=18){
    const points=[];let depth=0;
    for(let j=i;j<i+18;j+=6){
      const x=cos*mesh[j]-sin*mesh[j+2],z=sin*mesh[j]+cos*mesh[j+2];
      const y=-ct*mesh[j+1]+st*z;
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
      points.push([x,y]);depth+=st*mesh[j+1]+ct*z;
    }
    const rgb=mesh.slice(i+3,i+6).map(n=>Math.round(255*n));
    triangles.push({points,depth,color:'rgb('+rgb.join(',')+')'});
  }
  g.fillStyle='#10232a';g.fillRect(0,0,w,h);
  g.strokeStyle='#20383f';g.beginPath();
  for(let x=0;x<w;x+=32){g.moveTo(x,0);g.lineTo(x,h);}
  for(let y=0;y<h;y+=32){g.moveTo(0,y);g.lineTo(w,y);}
  g.stroke();
  g.save();g.translate(w/2,h/2);
  const scale=Math.min((w-48)/(xmax-xmin),(h-44)/(ymax-ymin));
  g.scale(scale,scale);g.translate(-(xmin+xmax)/2,-(ymin+ymax)/2);
  for(const {points,color} of triangles.sort((a,b)=>a.depth-b.depth)){
    g.beginPath();g.moveTo(...points[0]);g.lineTo(...points[1]);g.lineTo(...points[2]);g.closePath();
    g.fillStyle=color;g.fill();
  }
  g.restore();
}

// Each fictional signal drone stays inside the 1.2 m target cube. Their distinct
// silhouettes and bright emitters remain readable at the mounted firing range.
export function sortieModel(kind) {
  const mesh=[];
  const box=(at,size,color)=>boxVertices(at,size,color,mesh);
  const shell=[.29,.21,.27],signal=[1,.37,.16],fin=[.54,.42,.45];
  box([0,0,0],[.62,.42,.50],shell);
  if(kind==='road'){
    box([0,-.27,0],[.85,.13,.43],fin);
    for(const x of [-.4,.4])box([x,.1,0],[.14,.64,.23],fin);
    box([0,.31,0],[.17,.28,.17],signal);
  } else {
    box([0,0,0],[1.07,.10,.29],fin);
    for(const x of [-.43,.43])box([x,0,.06],[.17,.18,.74],shell);
    box([0,.20,.05],[.23,.09,.33],signal);
  }
  for(const z of [-.26,.26])box([0,0,z],[.42,.10,.035],signal);
  return mesh;
}
