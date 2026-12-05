// SPDX-License-Identifier: Apache-2.0
import {MATERIALS} from './pack.js';

// Material identifiers already belong to City Foundry v1. Each finish specifies
// bounded original marks in face-local coordinates. It contributes triangles
// only to the renderer buffer, never to a compiled scene or a collision box.
export const FINISHES=Object.freeze([
  ['steel','Steel · pressed ribs'],['concrete','Concrete · panel joints'],
  ['amber','Amber · chevrons'],['cyan','Cyan · inset traces'],
].map(Object.freeze));
const marks={
  steel:[[[.22,.06],[.27,.06],[.27,.94],[.22,.94]],[[.72,.06],[.77,.06],[.77,.94],[.72,.94]]],
  concrete:[[[.03,.48],[.97,.48],[.97,.5],[.03,.5]],[[.48,.04],[.50,.04],[.50,.48],[.48,.48]],[[.70,.50],[.72,.50],[.72,.96],[.70,.96]]],
  amber:[[[.1,.23],[.5,.49],[.5,.59],[.1,.33]],[[.5,.49],[.9,.23],[.9,.33],[.5,.59]]],
  cyan:[[[.10,.30],[.65,.30],[.65,.35],[.10,.35]],[[.60,.35],[.65,.35],[.65,.73],[.60,.73]],[[.6,.7],[.9,.7],[.9,.75],[.6,.75]]],
};
const ink={steel:[.49,.58,.61],concrete:[.15,.19,.22],amber:[.33,.23,.15],cyan:[.34,.83,.75]};
export function finishVertices(out,b,material){
  if(!Object.hasOwn(marks,material))throw Error('Unknown surface finish');
  for(let normal=0;normal<3;normal++){
    const u=(normal+1)%3,v=(normal+2)%3;
    const du=b.size[u],dv=b.size[v];
    if(Math.min(du,dv)<.16)continue;
    for(const side of [-1,1]){
      const level=b.center[normal]+side*(b.size[normal]/2+.004);
      for(const polygon of marks[material]){
        for(const index of [0,1,2,0,2,3]){
          const [a,c]=polygon[index],point=[0,0,0];
          point[normal]=level;point[u]=b.center[u]+(a-.5)*du;point[v]=b.center[v]+(c-.5)*dv;
          out.push(...point,...ink[material]);
        }
      }
    }
  }
}
export function finishSwatches(host){
  const list=document.createElement('div');list.className='scene-swatches';list.setAttribute('aria-label','Procedural surface finishes');
  for(const [id,name] of FINISHES){
    const entry=document.createElement('span'),canvas=document.createElement('canvas');canvas.width=48;canvas.height=32;
    canvas.setAttribute('aria-hidden','true');const g=canvas.getContext('2d'),color=a=>'rgb('+a.map(n=>n*255).join(',')+')';
    g.fillStyle=color(MATERIALS[id]);g.fillRect(0,0,48,32);g.fillStyle=color(ink[id]);
    for(const p of marks[id]){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x*48,y*32):g.moveTo(x*48,y*32));g.closePath();g.fill();}
    entry.append(canvas,document.createTextNode(name));list.append(entry);
  }
  host.append(list);
}
