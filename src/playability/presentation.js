// SPDX-License-Identifier: Apache-2.0
// Original presentation only. Resource transfers are owned by the simulation.
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {PICKUPS,RESUPPLY} from './resources.js';
export const supplyColor=kind=>kind==='ammo'?[.22,.95,.79]:kind==='medical'?[.93,.97,.90]:[1,.64,.22];
export function supplyMesh(kind){
 const data=[],add=(p,s,c)=>boxVertices(p,s,c,data),color=supplyColor(kind);
 add([0,.26,0],[.72,.52,.52],[.12,.24,.29]);
 add([0,.54,0],[.79,.08,.59],color);
 for(const x of [-.27,.27])add([x,.27,0],[.06,.48,.55],color);
 if(kind==='medical'){
  add([0,.29,.274],[.11,.28,.03],color);add([0,.29,.277],[.32,.10,.03],color);
 }else if(kind==='ammo')for(const x of [-.13,0,.13])add([x,.30,.28],[.065,.24,.03],color);
 else{add([0,.30,.28],[.10,.27,.03],color);add([0,.44,.28],[.29,.08,.03],color);}
 add([0,.87,0],[.07,.5,.07],color);add([0,1.17,0],[.32,.12,.10],color);
 return data;
}
export function stationMesh(){
 const data=[],add=(p,s,c)=>boxVertices(p,s,c,data);
 add([0,.42,0],[1,.84,.48],[.17,.31,.34]);add([0,.89,0],[1.12,.10,.59],[.27,.87,.72]);
 for(const x of [-.43,.43])add([x,1.38,0],[.08,.9,.10],[.21,.59,.53]);
 add([0,1.86,0],[1.05,.24,.12],[.26,.92,.76]);return data;
}
export function mountedMesh(){
 const data=[],add=(p,s,c)=>boxVertices(p,s,c,data);
 add([0,0,0],[.64,.24,.55],[.21,.30,.34]);add([0,.18,-.12],[.50,.22,.7],[.43,.55,.55]);
 for(const x of [-.18,.18]){
  add([x,.16,-.65],[.14,.16,.78],[.16,.24,.29]);
  add([x,.16,-1.05],[.20,.21,.10],[.48,.95,.81]);
 }
 return data;
}
export function supplyGuide(s){
 if(!s.playability||s.mode!=='ground')return '';
 const remaining=PICKUPS.filter(p=>!s.playability.collected.includes(p.id));
 const empty=s.weapon.mag+s.weapon.reserve===0;
 const choices=empty?[...remaining.filter(p=>p.kind==='ammo'&&!p.owner),RESUPPLY]:remaining;
 const nearest=choices.map(p=>({p,d:Math.hypot(p.position[0]-s.position[0],p.position[1]-s.position[1])})).sort((a,b)=>a.d-b.d)[0];
 if(!nearest)return empty?'Emergency supplies at Garage 09 · return on foot':'';
 const {p,d}=nearest;if(d>12&&!empty)return '';
 return (d<=1.6?'E · ':'')+p.label+' · '+d.toFixed(1)+' m'+(d>1.6?' · look for the lit supply marker':'');
}
