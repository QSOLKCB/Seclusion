// SPDX-License-Identifier: Apache-2.0
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
const box=(center,size,material)=>({center,size,material});
export const GARAGE=Object.freeze([0,24]), PARK=Object.freeze([0,19]), DROP=Object.freeze([0,-24]);
export const DOOR=Object.freeze([2.6,-27]), GUARD=Object.freeze([2.6,-32]);
export const DOOR_BOX=Object.freeze([1.5,-27.15,3.7,-26.85]);
export const PAD=Object.freeze([5,-23.4]), SURVEY=Object.freeze([5,14,-48]);
export const PAD_EXIT=Object.freeze([2.6,-23.4]);
export const HUB=Object.freeze([2.6,52]);
export const CITY_BOUNDS=Object.freeze([-48,-36,48,60]);
export const districtAt=([x,z])=>z<28?'district-09':x<-16?'district-10-west':x>16?'district-12-east':'district-11-central';
const boxes=[
 box([-15.7,2,-4],[.5,4,64],'wall'),box([15.7,2,-4],[.5,4,64],'wall'),
 box([-10,2,27.7],[11,4,.5],'wall'),box([10,2,27.7],[11,4,.5],'wall'),
 // New contiguous northern districts: open central avenue and lateral roads.
 box([-47.7,2,44],[.5,4,32],'wall'),box([47.7,2,44],[.5,4,32],'wall'),
 box([0,2,59.7],[96,4,.5],'wall'),box([-32,2,28],[32,4,.5],'wall'),box([32,2,28],[32,4,.5],'wall'),
 box([-10,5,35],[8,10,8],'steel'),box([10,6,35],[8,12,8],'wall'),
 box([-10,4,55],[8,8,6],'steel'),box([10,7,55],[8,14,6],'wall'),
 box([-32,8,35],[20,16,8],'wall'),box([32,6,35],[20,12,8],'steel'),
 box([-32,6,54],[20,12,8],'steel'),box([32,8,54],[20,16,8],'wall'),box([0,2,-35.7],[31,4,.5],'wall'),
 // The narrow containment gate admits the car, but not a side exit.
 box([-9.25,2,10],[13.5,4,6],'wall'),box([9.25,2,10],[13.5,4,6],'wall'),
 box([-8,2,21],[4,4,11],'steel'),box([8,2,21],[4,4,11],'steel'),
 box([0,4.2,22],[12,.4,10],'dark'),
 box([-10,4,-7],[7,8,14],'steel'),box([10,5,-9],[7,10,18],'wall'),
 box([-10,3,-25],[6,6,10],'wall'),box([10,3,-25],[6,6,10],'steel'),
 box([-4.2,.7,-13],[1.4,1.4,2],'amber'),box([4.5,1,-18],[1.5,2,2],'dark'),
 box([-2.6,3,10],[.3,.45,6],'amber'),box([2.6,3,10],[.3,.45,6],'amber'),
 box([0,3,-24],[4,.35,.4],'cyan'),
 // Relay annex: walkable doorway in the south end of the same district.
 box([-.25,1.7,-30.8],[.3,3.4,7.8],'steel'),box([5.45,1.7,-30.8],[.3,3.4,7.8],'steel'),
 box([.55,1.7,-27],[1.9,3.4,.3],'wall'),box([4.65,1.7,-27],[1.9,3.4,.3],'wall'),
 box([2.6,1.7,-34.55],[6,3.4,.3],'wall'),box([2.6,3.3,-30.8],[6,.2,7.8],'dark'),
 // Original exterior skyline, in the same world coordinates; flight collision uses these boxes.
 box([-27,9,-44],[10,18,12],'steel'),box([28,12,-50],[12,24,12],'wall'),
 box([-22,6,-62],[8,12,8],'wall'),box([24,8,-20],[8,16,10],'steel')
];
export const scene=admitScene({format:'fpsjs.scene.v1',name:'Seclusion — Northern City',
 grid:{origin:[-48,-36],size:[48,48],cell:2},spawn:[0,23],yaw:0,relays:[GARAGE],exit:DROP,
 materials:[{id:'wall',rgb:[.25,.34,.38]},{id:'steel',rgb:[.32,.46,.49]},{id:'amber',rgb:[.85,.43,.13]},{id:'dark',rgb:[.12,.18,.23]},{id:'cyan',rgb:[.17,.82,.78]}],
 assets:[{id:'district',boxes,splats:[]}],instances:[{id:'district-09',asset:'district',at:[0,0,0],turn:0,scale:1}]});
export const world=compileScene(scene);
