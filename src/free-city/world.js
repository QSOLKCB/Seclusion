// SPDX-License-Identifier: Apache-2.0
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
import {scene as historicalScene} from '../city/scene.js';
import {invariant} from '../city/invariants.js';

export const FREE_CITY_CONTENT='free-city.v1';
export const FREE_CITY_GEOMETRY='free-city.geometry.v1';
export const FREE_CITY_TOPOLOGY='free-city.topology.v1';
const freeze=value=>{
 if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;
};
// Ground-floor shells replace exactly identified historical solid buildings.
// Their footprints and skyline heights stay fixed; the changed traversable
// topology belongs only to the Free City content identity.
export const FREE_CITY_INTERIORS=freeze([
 {id:'guild-office',center:[-10,5,35],size:[8,10,8],door:[-10,39],side:'north'},
 {id:'circuit-contact',center:[10,7,55],size:[8,14,6],door:[10,52],side:'south'},
 {id:'west-works',center:[-32,6,54],size:[20,12,8],door:[-32,50],side:'south'},
 {id:'east-market',center:[32,6,35],size:[20,12,8],door:[32,39],side:'north'},
 {id:'recovery-locker',center:[-10,4,55],size:[8,8,6],door:[-10,52],side:'south'}
]);
const box=(center,size,material)=>({center,size,material});
function shell(original,room){
 const [x,,z]=room.center,[w,h,d]=room.size,t=.3,ceiling=3.4,opening=3.4;
 const front=z+(room.side==='north'?d/2:-d/2),back=2*z-front;
 const pier=(w-opening)/2,material=original.material;
 return [
  box([x,(h+ceiling)/2,z],[w,h-ceiling,d],material),
  box([x-w/2+t/2,ceiling/2,z],[t,ceiling,d],material),
  box([x+w/2-t/2,ceiling/2,z],[t,ceiling,d],material),
  box([x,ceiling/2,back+(front>z?t/2:-t/2)],[w,ceiling,t],material),
  box([x-(opening+pier)/2,ceiling/2,front+(front>z?-t/2:t/2)],[pier,ceiling,t],material),
  box([x+(opening+pier)/2,ceiling/2,front+(front>z?-t/2:t/2)],[pier,ceiling,t],material),
  box([x,2.95,front],[opening,.25,.35],'cyan')
 ];
}
const source=structuredClone(historicalScene),admitted=new Set();
source.name='Seclusion — The Free City';
source.assets[0].boxes=source.assets[0].boxes.flatMap(original=>{
 const room=FREE_CITY_INTERIORS.find(r=>r.center.every((n,i)=>n===original.center[i])&&r.size.every((n,i)=>n===original.size[i]));
 if(!room)return [original];
 invariant(!admitted.has(room.id),'INV-DATA-251','Duplicate interior source');admitted.add(room.id);return shell(original,room);
});
invariant(admitted.size===FREE_CITY_INTERIORS.length,'INV-DATA-251','Missing historical building');
// Functional room fixtures are solid and share the same rendered/collision boxes.
source.assets[0].boxes.push(
 box([-10,.55,32],[3,1.1,.8],'steel'),box([10,.55,57],[3,1.1,.8],'dark'),
 box([-37,.6,56.5],[2.4,1.2,.7],'amber'),box([-27,.6,56.5],[2.4,1.2,.7],'cyan'),
 box([32,.6,32],[9,1.2,.8],'steel'),box([-10,.6,56.7],[2,1.2,.6],'amber')
);
export const FREE_CITY_SCENE=admitScene(source);
export const FREE_CITY_WORLD=compileScene(FREE_CITY_SCENE);

const site=(label,position,role,faction='neutral')=>({label,position,radius:1.55,mode:'ground',role,faction});
export const FREE_CITY_SITES=freeze({
 garage09:site('Garage 09',[3.2,24],'garage','guild'),
 'guild-office':site('Free Haulers Guild',[-10,35],'contact','guild'),
 'circuit-contact':site('Black Circuit',[10,55],'contact','syndicate'),
 'west-works':site('West Works',[-32,54],'industrial','guild'),
 'east-market':site('East Works market',[32,35],'market','guild'),
 'exchange-contact':site('Northern Exchange',[-2.6,54],'contact'),
 'vtol-market':site('VTOL maintenance',[-4.5,-23.4],'maintenance'),
 'salvage-yard':site('Salvage collection',[-43.5,44],'salvage'),
 'west-terminal-a':site('West Works intake',[-37,55],'terminal'),
 'west-terminal-b':site('West Works dispatch',[-27,55],'terminal'),
 'recovery-locker':site('Equipment recovery',[-10,55],'recovery'),
 'recon-air':{label:'Eastern aerial survey',position:[32,44],altitude:24,radius:3,mode:'air',role:'survey',faction:'neutral'}
});
export const ESCORT_ROUTE=freeze([[0,32],[0,44],[-18,44],[-38,44]]);
// Explicit access witnesses are useful in tests and creator documentation. They
// are not teleport commands or a second navigation system.
const avenue=[[0,23],[0,44]];
export const FREE_CITY_ACCESS=freeze({
 garage09:[[0,23],[3.2,24]],
 'guild-office':[...avenue,[-10,44],[-10,35]],
 'circuit-contact':[...avenue,[10,44],[10,55]],
 'west-works':[...avenue,[-32,44],[-32,54]],
 'east-market':[...avenue,[32,44],[32,35]],
 'exchange-contact':[...avenue,[-2.6,44],[-2.6,54]],
 'vtol-market':[[0,23],[2.6,23],[2.6,15],[0,15],[0,-23.4],[-4.5,-23.4]],
 'salvage-yard':[...avenue,[-43.5,44]],
 'west-terminal-a':[...avenue,[-32,44],[-32,54],[-37,55]],
 'west-terminal-b':[...avenue,[-32,44],[-32,54],[-27,55]],
 'recovery-locker':[...avenue,[-10,44],[-10,55]]
});
