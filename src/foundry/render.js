// SPDX-License-Identifier: Apache-2.0
import {orientation} from '../../vendor/fpsjs/modules/sdk/index.js';
import {boxVertices} from '../../vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js';
import {CELL} from './pack.js';

// The caller owns the HybridView; its renderer owns the road mesh.
export function roadVertices(pack){
 const data=[];
 for(const r of pack.roads)boxVertices([(r.x+r.w/2)*CELL,.005,(r.z+r.h/2)*CELL],[r.w*CELL,.01,r.h*CELL],[.26,.31,.35],data);
 return data;
}
export function createRoadMesh(view,pack){return view.renderer.mesh(roadVertices(pack));}
export function drawFoundry(view,roadMesh,state){
 view.setRelays(state.mask);
 view.draw([state.position[0],1.59,state.position[1]],orientation(state.yaw,state.pitch),'mesh');
 view.renderer.draw(roadMesh);
}
