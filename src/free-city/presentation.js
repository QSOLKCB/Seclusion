// SPDX-License-Identifier: Apache-2.0
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {FREE_CITY_SITES,FREE_CITY_INTERIORS} from './world.js';
export const factionColor=faction=>faction==='guild'?[.90,.68,.31]:['circuit','syndicate'].includes(faction)?[.76,.43,.79]:[.30,.80,.73];
// Original non-solid contacts and low floor markings identify interaction sites.
// Furnishings and building shells themselves come from the authoritative world.
export function cityContacts(data){
 for(const room of FREE_CITY_INTERIORS){
  const [x,,z]=room.center,[w,,d]=room.size;
  boxVertices([x,.012,z],[w-.62,.012,d-.62],[.20,.30,.32],data);
  boxVertices([room.door[0],.023,room.door[1]],[2.5,.014,1],[.25,.72,.67],data);
 }
 for(const site of Object.values(FREE_CITY_SITES)){
  if(site.mode!=='ground')continue;
  const [x,z]=site.position,c=factionColor(site.faction);
  boxVertices([x,.03,z],[1.1,.025,1.1],c,data);
  if(['garage','contact','market','maintenance'].includes(site.role)){
   // Contacts stand behind their floor marker and never enter combat queries.
   boxVertices([x,.91,z+.48],[.42,.64,.30],c,data);
   boxVertices([x,1.43,z+.48],[.27,.31,.27],[.57,.57,.49],data);
   for(const offset of [-.12,.12])boxVertices([x+offset,.36,z+.48],[.16,.55,.20],[.19,.24,.27],data);
   boxVertices([x,1.46,z+.32],[.25,.07,.04],[.37,.92,.83],data);
  }else boxVertices([x,.55,z],[.45,1.02,.35],c,data);
 }
}
export function encounterModel(kind){
 const out=[],box=(p,s,c)=>boxVertices(p,s,c,out),dark=[.14,.20,.24],hot=[.96,.30,.15];
 if(kind==='hauler'){
  box([0,.52,0],[1.6,.65,1.8],[.44,.57,.53]);box([0,1.04,-.43],[1.3,.45,.7],[.27,.39,.43]);
  box([0,1.13,-.81],[1.1,.21,.035],[.46,.91,.84]);
  for(const x of [-.73,.73])for(const z of [-.65,.65])box([x,.25,z],[.22,.42,.38],dark);
  for(const z of [.1,.42,.74])box([0,.91,z],[1.42,.12,.18],[.81,.60,.27]);return out;
 }
 if(kind==='interceptor'){
  box([0,0,0],[.42,.38,.58],dark);for(const x of [-.31,.31]){box([x,-.07,0],[.19,.45,.65],[.41,.34,.51]);box([x,.18,-.1],[.16,.06,.42],hot);}
  box([0,.22,0],[.19,.19,.30],[.64,.51,.70]);
 }else if(kind==='raider'){
  box([0,0,0],[.65,.34,.42],[.51,.39,.26]);box([0,.22,0],[.82,.12,.23],dark);for(const x of [-.25,.25])box([x,-.2,0],[.16,.25,.52],hot);
 }else{
  box([0,0,0],[.65,.50,.50],[.42,.49,.48]);box([0,.28,0],[.31,.12,.31],[.69,.57,.35]);for(const x of [-.32,.32])box([x,-.02,0],[.18,.32,.64],dark);
 }
 box([0,.04,-.30],[.38,.10,.045],hot);return out;
}
