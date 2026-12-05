// SPDX-License-Identifier: Apache-2.0
// Optional native SDK adapter: each admitted 512 m district owns a 64 x 64
// scene at eight-metre navigation cells. Gameplay uses the finer physical
// witnesses and static sweeps, never this coarse presentation floor grid.
import {admitScene,compileScene} from '../../vendor/fpsjs/modules/sdk/index.js';
export function districtScene(world,districtId){
 const district=world.districts.find(d=>d.id===districtId);if(!district)throw Error('Unknown generated district');
 const [x,z,x1,z1]=district.bounds;
 const boxes=world.boxes.filter(b=>b.district===districtId||b.district==='city'&&b.max[0]>x&&b.min[0]<x1&&b.max[2]>z&&b.min[2]<z1);
 const palette=[...new Map(boxes.map(b=>[b.material,{id:b.material,rgb:b.color}])).values()];
 const pad=world.sites.find(s=>s.district===districtId&&s.kind==='landing-pad'),garage=world.sites.find(s=>s.district===districtId&&s.kind==='garage');
 return admitScene({format:'fpsjs.scene.v1',name:'Seclusion Genesis · '+district.name,grid:{origin:[x,z],size:[64,64],cell:8},
  spawn:[x+128,z+128],yaw:0,relays:[garage.position],exit:pad.position,materials:palette,
  assets:[{id:'generated-district',boxes:boxes.map(b=>({center:b.center,size:b.size,material:b.material})),splats:[]}],
  instances:[{id:'generated-district',asset:'generated-district',at:[0,0,0],turn:0,scale:1}]});
}
export const compileDistrict=(world,id)=>compileScene(districtScene(world,id));
