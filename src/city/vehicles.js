// SPDX-License-Identifier: Apache-2.0
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
// Cross-sections along the chassis. Faceted sill, shoulder and roof follow each station.
function shell(data,sections,color){
 const rings=sections.map(([z,half,low,high,roof])=>[[-half,low,z],[-half,high-.12,z],[-roof,high,z],[roof,high,z],[half,high-.12,z],[half,low,z]]);
 function quad(a,b,c,d,level){for(const p of [a,b,c,a,c,d])data.push(...p,...color.map(n=>n*level));}
 for(let k=1;k<rings.length;k++){
  const a=rings[k-1],b=rings[k];
  for(let j=0;j<6;j++){const n=(j+1)%6;quad(a[j],a[n],b[n],b[j],[.7,.88,1,.84,.65,.5][j]);}
 }
 for(const r of [rings[0],rings.at(-1)]){quad(r[0],r[1],r[4],r[5],.68);quad(r[1],r[2],r[3],r[4],.85);}
}
export function courierModel(){
 const data=[],paint=[.34,.51,.51],black=[.08,.13,.16],copper=[.89,.49,.20];
 const part=(p,size,color)=>boxVertices(p,size,color,data);
 shell(data,[[-1.82,.68,.35,.59,.57],[-1.42,.90,.26,.84,.76],[.92,.92,.26,.85,.76],[1.72,.82,.31,.83,.69]],paint);
 shell(data,[[-.78,.76,.75,.81,.65],[-.25,.70,.76,1.42,.54],[.54,.69,.76,1.44,.54],[1.11,.77,.76,.86,.61]],[.17,.28,.31]);
 part([0,1.435,.17],[1.11,.07,.77],paint);
 for(const x of [-.84,.84]){
  for(const z of [-1.1,1.06]){part([x,.36,z],[.26,.60,.67],black);part([x*1.13,.36,z],[.03,.32,.36],[.39,.45,.43]);}
  part([x,.60,.05],[.09,.095,2.89],copper);part([x*.83,.91,1.27],[.16,.10,.58],black);
 }
 part([0,.55,1.73],[1.48,.15,.04],black);
 for(const x of [-.52,.52]){part([x,.66,1.73],[.39,.095,.052],[1,.21,.09]);part([x,.62,-1.73],[.37,.13,.19],[1,.86,.58]);}
 part([0,.53,1.763],[.31,.14,.025],[.88,.82,.59]);part([0,.33,1.72],[1.55,.11,.10],[.23,.28,.29]);
 for(let j=0;j<5;j++)part([0,.85,1.12+j*.10],[.75,.035,.042],black);
 return data;
}
export function shuttleModel(){
 const data=[],hull=[.40,.54,.57],part=(p,size,col)=>boxVertices(p,size,col,data);
 shell(data,[[-1.4,.23,-.18,.17,.12],[-.7,.48,-.33,.48,.33],[.28,.55,-.30,.50,.38],[1.15,.39,-.20,.28,.27]],hull);
 shell(data,[[-1.13,.22,.10,.19,.14],[-.54,.40,.22,.56,.27],[.20,.41,.26,.61,.29]],[.15,.29,.32]);
 for(const x of [-1,1]){
  part([x*.80,-.1,.25],[.75,.16,.89],[.55,.63,.58]);part([x,.0,.19],[.41,.34,1.1],hull);
  part([x,-.18,.19],[.30,.08,.60],[.28,1,.78]);part([x*.50,-.41,.22],[.14,.19,1.2],[.19,.25,.29]);
  part([x*.30,.39,1.0],[.13,.44,.51],[.79,.48,.24]);
 }return data;
}
