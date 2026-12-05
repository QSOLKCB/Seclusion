// SPDX-License-Identifier: Apache-2.0
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';

// Coordinates are relative to the admitted actor centre. Distinct machines
// share the scene renderer and its bounded per-instance GPU mesh buffers.
export function actorVertices(kind) {
 const out=[],shell=[.24,.34,.37],light=[1,.70,.23],visor=[.42,.9,.91],wheel=[.10,.15,.18];
 const box=(at,size,color)=>boxVertices(at,size,color,out);
 if(kind==='sentry'){
  box([0,-.73,0],[.96,.22,.86],shell);box([0,-.30,0],[.36,.75,.36],shell);
  box([0,.29,0],[.93,.50,.80],[.68,.32,.22]);box([0,.37,-.42],[.68,.15,.06],light);
  box([.30,.66,.12],[.07,.35,.07],visor);
 }else if(kind==='patrol'){
  box([0,-.12,0],[1,.42,.96],shell);box([0,.24,-.05],[.73,.30,.62],[.67,.40,.16]);
  for(const side of [-1,1])for(const end of [-1,1])box([side*.49,-.41,end*.34],[.22,.39,.36],wheel);
  box([0,.32,-.37],[.49,.12,.08],light);box([-.22,.48,.16],[.07,.25,.07],visor);
 }else if(kind==='interceptor'){
  box([0,0,0],[.48,.38,1.04],[.30,.31,.52]);box([0,.12,-.40],[.34,.18,.30],visor);
  for(const side of [-1,1]){
   box([side*.47,0,.03],[.57,.12,.41],shell);
   for(const end of [-1,1]){box([side*.66,0,end*.43],[.24,.21,.33],shell);box([side*.66,-.12,end*.43],[.20,.07,.25],light);}
  }
 }else if(kind==='resident'){
  for(const side of [-1,1]){
   box([side*.13,.43,0],[.20,.70,.24],shell);box([side*.13,.10,-.06],[.23,.18,.36],wheel);
   box([side*.31,1.11,0],[.15,.5,.20],[.39,.49,.49]);
  }
  box([0,1.08,0],[.49,.58,.30],[.46,.46,.31]);box([0,1.68,0],[.34,.42,.32],[.64,.47,.36]);
  box([0,1.85,-.02],[.41,.11,.38],shell);box([.12,1.23,-.17],[.11,.15,.05],light);
 }else throw Error('Unknown linked actor model');
 return out;
}
