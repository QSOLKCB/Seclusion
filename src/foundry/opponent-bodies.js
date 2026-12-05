// SPDX-License-Identifier: Apache-2.0
// The same centre and extents bound rendering silhouettes, contact and hits.
export const OPPONENT_HALF=Object.freeze({sentry:Object.freeze([.52,.85,.5]),patrol:Object.freeze([.62,.65,.58]),interceptor:Object.freeze([.78,.58,.72])});
export const bounds=(id,position,half)=>({id,min:position.map((v,i)=>v-half[i]),max:position.map((v,i)=>v+half[i])});
export const opponentBody=a=>bounds('chapter-opponent',a.position,OPPONENT_HALF[a.kind]);
export function courierBody(s){
 const half=s.mode==='ground'?[.3,.9,.3]:s.mode==='road'?[2,.735,2]:[1.45,.55,1.45];
 return bounds('courier',[s.position[0],s.mode==='air'?s.air.altitude:half[1],s.position[1]],half);
}
