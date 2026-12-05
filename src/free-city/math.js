// SPDX-License-Identifier: Apache-2.0
// Versioned numerical boundary for Free City only. Quantize candidate movement
// before collision admission; never round an already-published state to make a
// replay compare. Historical kernels keep their original arithmetic.
import {invariant} from '../city/invariants.js';

export const MATH_ID='free-city.fixed-grid.v1';
export const GRID_UNIT=1e-6,ANGLE_GRID=1e-9,MAX_MAGNITUDE=1e6;
const DISTANCE_SCALE=1000000,ANGLE_SCALE=1000000000;
// Explicit IEEE-754 constants, not a transcendental evaluation at runtime.
export const PI=3.141592653589793,TAU=6.283185307179586;
export const GRID_PI=3.141592654;

function admitted(value){
 invariant(typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=MAX_MAGNITUDE,'INV-MATH-FC-002','Finite bounded grid input');
 return value;
}
function quantize(value,scale){
 admitted(value);
 // Nearest integer, exact half-grid ties away from zero. The bounded product
 // stays below 2^53, including the nanoradian scale. Normalize signed zero.
 const units=Math.floor(Math.abs(value)*scale+.5);
 return units===0?0:(value<0?-units:units)/scale;
}
const scalar=value=>quantize(value,DISTANCE_SCALE);
const angle=value=>quantize(value,ANGLE_SCALE);
function point(value){
 invariant(Array.isArray(value)&&value.length===2,'INV-MATH-FC-003','Expected planar coordinate pair');
 return Object.freeze([scalar(value[0]),scalar(value[1])]);
}
export function vector(value){
 invariant(Array.isArray(value)&&(value.length===2||value.length===3),'INV-MATH-FC-003','Expected two or three dimensional vector');
 const out=[];for(let i=0;i<value.length;i++)out.push(scalar(value[i]));return Object.freeze(out);
}
function wrap(value){
 let radians=admitted(value)%TAU;
 if(radians>=PI)radians-=TAU;else if(radians< -PI)radians+=TAU;
 // π lies between nanoradian grid points. Both rounded seam values have one
 // canonical representative, -GRID_PI. The half-nanoradian seam band includes
 // that representative after modulo reduction, making wrapping idempotent.
 // Angular error in this seam band is below one nanoradian; ordinary angle()
 // quantization keeps its nearest-grid, half-away-from-zero rule.
 if(Math.abs(radians)>=PI-ANGLE_GRID/2)return -GRID_PI;
 return angle(radians);
}
export const FREE_CITY_MATH=Object.freeze({id:MATH_ID,point,scalar,angle,wrap});

// This bounds propagation of small libm differences; it is not a universal
// cross-engine proof. Values arbitrarily close to half-grid ties may straddle
// a boundary. Exact JSC↔V8 route/replay qualification remains mandatory.
