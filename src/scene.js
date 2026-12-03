// SPDX-License-Identifier: Apache-2.0
import {admitScene} from '../vendor/fpsjs/modules/sdk/index.js';
const box=(center,size,material)=>({center,size,material});
// Original bounded geometry; XZ metres, Y up, -Z forward.
export const scene=admitScene({
 format:'fpsjs.scene.v1',name:'Garage 09',grid:{origin:[-8,-12],size:[16,24],cell:1},
 spawn:[0,8],yaw:0,relays:[[0,2]],exit:[0,-7],
 materials:[{id:'wall',rgb:[.20,.30,.35]},{id:'steel',rgb:[.36,.47,.48]},{id:'amber',rgb:[.70,.35,.12]},{id:'dark',rgb:[.09,.14,.17]}],
 assets:[{id:'district',splats:[],boxes:[
 box([-7.7,2,0],[.5,4,24],'wall'),box([7.7,2,0],[.5,4,24],'wall'),
 box([0,2,11.7],[15,4,.5],'wall'),box([0,2,-11.7],[15,4,.5],'wall'),
 box([-5,2,0],[5,4,.6],'wall'),box([5,2,0],[5,4,.6],'wall'),
 box([-4.5,1,5],[2,2,3],'steel'),box([4.5,.6,6],[2,1.2,2],'dark'),
 box([-2.8,1.4,-4],[1,2.8,2],'steel'),box([3,1.8,-5],[2,3.6,2],'wall'),
 box([-2.5,2.6,0],[.35,.4,.8],'amber'),box([2.5,2.6,0],[.35,.4,.8],'amber'),
 box([0,3.8,7],[15,.3,8],'dark'),box([0,3.3,2],[2,.2,.3],'amber')
 ]}],instances:[{id:'garage-street',asset:'district',at:[0,0,0],turn:0,scale:1}]
});
