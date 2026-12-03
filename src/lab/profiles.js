// SPDX-License-Identifier: Apache-2.0
// Rendering-only camera contract. The public-command route remains unchanged.
export const RENDER_WORKLOAD='sec-009-render.v2';
export function renderPose(profile,poses){
 if(!Object.hasOwn(poses,profile))throw RangeError('Unknown campaign render profile');
 const state=poses[profile];
 // Survey completion hides the ring. At the original forward-facing pose,
 // all nine probes can see only fog/sky. Look back toward the city and down
 // from the same accepted aircraft position; never mutate campaign state.
 return profile==='air'?Object.freeze({...state,yaw:Math.PI,pitch:-.55}):state;
}
export function cameraRecord(state){
 return {position:[state.position[0],state.mode==='air'?state.aircraft.altitude+.2:state.mode==='street'?1.38:1.59,state.position[1]],yaw:state.yaw,pitch:state.pitch};
}
