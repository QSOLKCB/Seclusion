// SPDX-License-Identifier: Apache-2.0
// Original Seclusion machines; no imported meshes, textures or donor models.
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {CLASSES} from './catalogue.js';
export const HOSTILE_ASSETS='seclusion.hostile-native-assets.v1';
const paint={dark:[.12,.18,.22],metal:[.34,.44,.49],light:[.71,.77,.73],red:[1,.26,.17],amber:[1,.67,.25],cyan:[.28,.88,.92],ochre:[.78,.50,.23]};

// Shapes are normalized together into an inscribed horizontal cylinder. The
// authoritative collider is an axis-aligned box: every facing, scanner turn
// and admitted cosmetic bob must remain inside that same occupied volume.
export function hostileModel(classId,{half=CLASSES[classId]?.half,hp=CLASSES[classId]?.hp,flash=false,dormant=false}={}){
 const spec=CLASSES[classId];
 if(!spec||!Array.isArray(half)||half.length!==3||half.some(v=>!Number.isFinite(v)||v<=0))throw TypeError('Unknown hostile body');
 const parts=[],detail=[],box=(p,size,c=paint.metal,animated=false)=>{(animated?detail:parts).push({p,size,c});};
 const lit=flash?[1,.96,.73]:dormant?[.43,.25,.19]:paint.red;
 const health=Math.max(0,Math.min(1,hp/spec.hp)),healthColor=health>.5?[.37,.95,.67]:health>.25?paint.amber:paint.red;
 const pips=(y,z,width=.7)=>{for(let i=0;i<5;i++)box([(i-2)*width/5,y,z],[width/7,.07,.035],i<Math.ceil(health*5)?healthColor:paint.dark);};
 switch(classId){
  case 'drone':
   box([0,0,0],[.86,.55,.70],paint.light);box([0,-.31,-.10],[.37,.22,.38],paint.dark);
   for(const [x,z] of [[-.72,0],[.72,0],[0,-.72],[0,.72]]){
    box([x,0,z],[.47,.25,.47],paint.dark);box([x,.16,z],[.49,.10,.49],paint.metal);
    box([x,.22,z],[.31,.035,.10],paint.cyan);box([x,.22,z],[.10,.035,.31],paint.cyan);
   }
   box([0,.04,-.975],[.35,.14,.055],lit);box([0,.36,0],[.11,.17,.12],paint.amber,true);
   box([0,.48,0],[.62,.035,.08],paint.cyan,true);pips(-.13,-.98,.42);break;
  case 'sentinel':
   for(const x of [-.29,.29]){
    box([x,-.76,.05],[.27,.48,.28],paint.dark);box([x,-.94,-.10],[.32,.12,.48],paint.metal);
    box([x,-.41,0],[.19,.22,.20],paint.light);box([x*1.8,.21,.01],[.26,.37,.32],paint.light);
    box([x*1.83,-.13,-.12],[.18,.37,.22],paint.dark);
   }
   box([0,.08,0],[.67,.72,.40],paint.metal);box([0,.20,-.24],[.54,.38,.10],paint.light);
   box([0,.58,0],[.18,.18,.20],paint.dark);box([0,.79,-.03],[.51,.34,.36],paint.light,true);
   box([0,.80,-.23],[.42,.10,.06],lit,true);box([0,.14,.28],[.37,.56,.20],paint.dark);pips(.31,-.30,.50);break;
  case 'patrol':
   box([0,-.38,.02],[1.0,.53,1.35],paint.metal);box([0,-.02,-.19],[.72,.22,.89],paint.light);
   for(const x of [-.59,.59])for(const z of [-.53,0,.53]){
    box([x,-.63,z],[.27,.54,.33],paint.dark);box([x*1.13,-.63,z],[.06,.20,.18],paint.ochre);
   }
   box([0,.23,.10],[.18,.35,.18],paint.dark);box([0,.54,.04],[.61,.29,.45],paint.light,true);
   box([0,.57,-.40],[.16,.14,.60],paint.dark,true);box([0,.58,-.72],[.19,.17,.06],lit,true);
   for(const x of [-.38,.38])box([x,-.25,-.69],[.18,.12,.07],paint.amber);pips(.00,-.66,.65);break;
  case 'heavy':
   for(const x of [-.62,.62])for(const z of [-.40,.40]){
    box([x,-.88,z],[.42,.24,.54],paint.dark);box([x,-.53,z],[.22,.54,.25],paint.metal);
    box([x,-.52,z-.14],[.10,.43,.08],paint.amber);
   }
   box([0,.12,.02],[1.02,1.02,.91],paint.ochre);box([0,.35,-.49],[.72,.38,.14],paint.dark);
   box([0,.38,-.59],[.41,.14,.07],lit);box([0,.77,0],[1.33,.27,.65],paint.light);
   for(const x of [-.86,.86]){
    box([x,.27,0],[.32,.74,.52],paint.metal);box([x,-.13,-.32],[.31,.26,.77],paint.dark);
    box([x,-.13,-.72],[.35,.29,.08],paint.amber);
   }
   for(const x of [-.30,0,.30])box([x,.33,.56],[.15,.70,.18],paint.dark);
   box([0,.98,0],[.38,.09,.11],paint.amber,true);pips(.04,-.49,.72);break;
  case 'road-interceptor':
   box([0,-.30,0],[1.11,.39,1.81],paint.dark);box([0,-.01,-.12],[1.04,.29,1.51],paint.metal);
   box([0,.27,.14],[.80,.35,.68],paint.light);box([0,.31,-.23],[.71,.16,.05],paint.cyan);
   for(const x of [-.61,.61])for(const z of [-.64,.64]){
    box([x,-.49,z],[.28,.51,.42],paint.dark);box([x*1.14,-.48,z],[.05,.22,.22],paint.ochre);
   }
   box([0,.54,.13],[.32,.19,.38],paint.dark,true);
   for(const x of [-.18,.18]){box([x,.60,-.24],[.11,.12,.84],paint.metal,true);box([x,.60,-.69],[.13,.14,.08],lit,true);}
   for(const x of [-.42,.42])box([x,.02,-.91],[.19,.12,.08],paint.amber);
   box([0,.30,.58],[.97,.09,.12],paint.red);pips(-.09,-.96,.84);break;
  case 'air-interceptor':
   box([0,0,0],[.39,.43,1.22],paint.metal);box([0,.23,-.28],[.27,.18,.44],paint.cyan);
   box([0,-.07,-.78],[.20,.20,.40],paint.light);
   for(const x of [-.56,.56]){
    box([x,-.02,.03],[.77,.12,.47],paint.light);box([x*1.42,0,.16],[.25,.34,.66],paint.dark);
    box([x*1.42,0,.53],[.21,.25,.08],paint.amber);box([x*.58,-.16,-.38],[.11,.12,.53],lit);
   }
   box([0,.37,.47],[.09,.37,.39],paint.light);box([0,.15,.67],[.67,.08,.21],paint.metal);
   box([0,-.34,0],[.13,.12,.31],paint.red,true);pips(.13,-.63,.29);break;
  case 'guardian':
   for(const [x,z] of [[-.63,-.36],[.63,-.36],[0,.64]]){
    box([x,-.91,z],[.34,.18,.40],paint.dark);box([x*.75,-.57,z*.75],[.20,.56,.22],paint.metal);
   }
   box([0,.08,0],[.77,.95,.66],paint.dark);box([0,.69,-.03],[.79,.30,.58],paint.light,true);
   box([0,.71,-.35],[.61,.08,.05],lit,true);
   for(const x of [-.64,0,.64]){
    box([x,.16,-.37],[.41,1.06,.20],paint.light);box([x,.15,-.49],[.12,.73,.06],x===0?paint.amber:paint.metal);
   }
   box([0,-.29,-.54],[.28,.16,.20],paint.dark);pips(.50,-.49,.65);break;
 }
 const all=[...parts,...detail];let radius=0,vertical=0;
 for(const {p,size} of all){
  radius=Math.max(radius,Math.hypot(Math.abs(p[0])+size[0]/2,Math.abs(p[2])+size[2]/2));
  vertical=Math.max(vertical,Math.abs(p[1])+size[1]/2);
 }
 const radial=Math.min(half[0],half[2])*.96/radius,yscale=half[1]*(spec.mode==='hover'||spec.mode==='air'?.90:.98)/vertical;
 const build=boxes=>{const data=[];for(const {p,size,c} of boxes)boxVertices([p[0]*radial,p[1]*yscale,p[2]*radial],[size[0]*radial,size[1]*yscale,size[2]*radial],flash?c.map(v=>Math.min(1,v*.55+.45)):c,data);return Object.freeze(data);};
 return Object.freeze({body:build(parts),detail:build(detail),half:Object.freeze([...half]),classId,asset:HOSTILE_ASSETS});
}

export function hostileDropModel(kind){
 const data=[],add=(p,s,c)=>boxVertices(p,s,c,data),colors={ammo:[.23,.96,.76],medical:[.94,.98,.91],repair:[1,.69,.24],mounted:[1,.43,.20],salvage:[.64,.66,1]};
 const c=colors[kind];if(!c)throw TypeError('Unknown hostile supply kind');
 add([0,-.08,0],[.64,.44,.50],paint.dark);add([0,.17,0],[.70,.09,.56],c);
 for(const x of [-.26,.26])add([x,-.04,-.27],[.07,.38,.06],c);
 if(kind==='medical'){add([0,-.02,-.28],[.08,.29,.04],c);add([0,-.02,-.29],[.31,.08,.04],c);}
 else if(kind==='salvage'){for(const x of [-.12,.12])add([x,-.05,-.29],[.12,.19,.05],c);add([0,.08,-.29],[.12,.10,.05],c);}
 else if(kind==='repair'){add([0,-.04,-.29],[.09,.25,.04],c);add([0,.09,-.29],[.26,.08,.04],c);}
 else for(const x of kind==='mounted'?[-.12,.12]:[-.14,0,.14])add([x,-.02,-.29],[kind==='mounted'?.11:.06,.28,.04],c);
 add([0,.38,0],[.06,.35,.06],c);add([0,.60,0],[.34,.10,.10],c);
 return Object.freeze(data);
}

// Four original owned mounts. These are cosmetic loadout indicators only;
// ammunition, aim and hits come from the independent authoritative rig ledger.
export function hostileMountedModel(profile){
 const data=[],add=(p,s,c)=>boxVertices(p,s,c,data);
 if(!['road-pulse','road-projector','air-pulse','air-lance'].includes(profile))throw TypeError('Unknown mounted presentation');
 add([0,0,0],[.64,.24,.55],paint.dark);
 if(profile==='road-projector'){
  add([0,.24,-.26],[.72,.40,.95],paint.ochre);
  for(const z of [-.37,-.62,-.87])add([0,.26,z],[.81,.46,.10],paint.amber);
  add([0,.26,-1.01],[.61,.31,.10],paint.dark);
 }else if(profile==='air-lance'){
  add([0,.19,-.37],[.37,.28,1.18],paint.metal);
  for(const x of [-.20,.20])add([x,.31,-.54],[.07,.07,1.45],paint.cyan);
  add([0,.19,-1.13],[.25,.22,.33],paint.light);
  add([0,.19,-1.32],[.13,.11,.04],paint.cyan);
 }else{
  const air=profile==='air-pulse',width=air?.36:.18;
  add([0,.18,-.12],[.50,.22,.70],paint.metal);
  if(air)add([0,.10,-.2],[1.05,.10,.48],paint.light);
  for(const x of [-width,width]){add([x,.16,-.65],[.14,.16,.78],paint.dark);add([x,.16,-1.05],[.20,.21,.10],air?paint.cyan:[.48,.95,.81]);}
 }
 return Object.freeze(data);
}
