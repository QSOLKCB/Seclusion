// SPDX-License-Identifier: Apache-2.0
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
const box=(center,size,material)=>({center,size,material});
export const GARAGE=Object.freeze([0,24]), PARK=Object.freeze([0,19]), DROP=Object.freeze([0,-24]);
const boxes=[
 box([-15.7,2,-4],[.5,4,64],'wall'),box([15.7,2,-4],[.5,4,64],'wall'),
 box([0,2,27.7],[31,4,.5],'wall'),box([0,2,-35.7],[31,4,.5],'wall'),
 // The narrow containment gate admits the car, but not a side exit.
 box([-9.25,2,10],[13.5,4,6],'wall'),box([9.25,2,10],[13.5,4,6],'wall'),
 box([-8,2,21],[4,4,11],'steel'),box([8,2,21],[4,4,11],'steel'),
 box([0,4.2,22],[12,.4,10],'dark'),
 box([-10,4,-7],[7,8,14],'steel'),box([10,5,-9],[7,10,18],'wall'),
 box([-10,3,-25],[6,6,10],'wall'),box([10,3,-25],[6,6,10],'steel'),
 box([-4.2,.7,-13],[1.4,1.4,2],'amber'),box([4.5,1,-18],[1.5,2,2],'dark'),
 box([-2.6,3,10],[.3,.45,6],'amber'),box([2.6,3,10],[.3,.45,6],'amber'),
 box([0,3,-24],[4,.35,.4],'cyan')
];
export const scene=admitScene({format:'fpsjs.scene.v1',name:'Containment District 09',
 grid:{origin:[-16,-36],size:[32,64],cell:1},spawn:[0,23],yaw:0,relays:[GARAGE],exit:DROP,
 materials:[{id:'wall',rgb:[.25,.34,.38]},{id:'steel',rgb:[.32,.46,.49]},{id:'amber',rgb:[.85,.43,.13]},{id:'dark',rgb:[.12,.18,.23]},{id:'cyan',rgb:[.17,.82,.78]}],
 assets:[{id:'district',boxes,splats:[]}],instances:[{id:'district-09',asset:'district',at:[0,0,0],turn:0,scale:1}]});
export const world=compileScene(scene);
