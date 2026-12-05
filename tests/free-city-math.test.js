import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {InvariantError} from '../src/city/invariants.js';
import {FREE_CITY_MATH as q,MATH_ID,GRID_UNIT,ANGLE_GRID,MAX_MAGNITUDE,PI,TAU,GRID_PI,vector} from '../src/free-city/math.js';

test('Free City numerical identity has independent micrometre and nanoradian reference fixtures',()=>{
 assert.equal(MATH_ID,'free-city.fixed-grid.v1');assert.equal(q.id,MATH_ID);assert.equal(GRID_UNIT,0.000001);assert.equal(ANGLE_GRID,0.000000001);assert.equal(Object.isFrozen(q),true);
 for(const [raw,expected] of [[0,0],[-0,0],[1.2345671,1.234567],[-1.2345671,-1.234567],[1.2345678,1.234568],[-1.2345678,-1.234568],[0.00000049,0],[-0.00000049,0],[0.0000005,0.000001],[-0.0000005,-0.000001],[0.0000015,0.000002],[-0.0000015,-0.000002],[999999.9999994,999999.999999],[1000000,1000000],[-1000000,-1000000]]){
  assert.equal(q.scalar(raw),expected,String(raw));assert.equal(Object.is(q.scalar(raw),-0),false);assert.equal(q.scalar(expected),expected);
 }
 for(const [raw,expected] of [[0,0],[-0,0],[0.1234567891,0.123456789],[-0.1234567898,-0.12345679],[0.00000000049,0],[-0.00000000049,0],[0.0000000005,0.000000001],[-0.0000000005,-0.000000001],[0.0000000015,0.000000002],[-0.0000000015,-0.000000002],[1e6,1e6],[-1e6,-1e6]]){
  assert.equal(q.angle(raw),expected,String(raw));assert.equal(Object.is(q.angle(raw),-0),false);assert.equal(q.angle(expected),expected);
 }
});

test('modular angle wrap has a canonical grid seam and needs no transcendental rewrapping',()=>{
 for(const [raw,expected] of [[0,0],[-0,0],[PI,-GRID_PI],[-PI,-GRID_PI],[GRID_PI,-GRID_PI],[-GRID_PI,-GRID_PI],[TAU,0],[-TAU,0],[TAU+0.25,0.25],[-TAU-0.25,-0.25],[3.2,-3.083185307],[-3.2,3.083185307],[3*PI,-GRID_PI],[-3*PI,-GRID_PI]]){
  assert.equal(q.wrap(raw),expected,String(raw));assert.equal(Object.is(q.wrap(raw),-0),false);assert.equal(q.wrap(expected),expected,'idempotent seam '+raw);
 }
 // Integer fixtures exercise all quadrants without depending on Math.sin,
 // Math.cos, or Math.atan2 as the reference implementation.
 for(let i=-10000;i<=10000;i+=17){const a=q.wrap(i/31);assert.ok(a>=-GRID_PI&&a<GRID_PI);assert.equal(q.wrap(a),a);}
});

test('coordinates and vectors publish fresh immutable finite grid records',()=>{
 const raw=[-43.779637659003726,44.000108973135276],p=q.point(raw);
 assert.deepEqual(p,[-43.779638,44.000109]);assert.notEqual(p,raw);assert.equal(Object.isFrozen(p),true);assert.throws(()=>{p[0]=0;});assert.deepEqual(raw,[-43.779637659003726,44.000108973135276]);
 assert.deepEqual(vector([1.2345678,-0,24.00000049]),[1.234568,0,24]);assert.deepEqual(vector([1,2]),[1,2]);
 // Observed V8/JSC divergence from the first unquantized public replay maps to
 // the same candidate grid pose, while strict replay equality stays unchanged.
 assert.deepEqual(q.point([-43.77963765900371,44.00010897313533]),p);
 assert.equal(q.angle(1.5699400000000043),q.angle(1.5699400000000125));
});

test('grid admission rejects nonfinite, out-of-range and malformed vectors without clamping',()=>{
 for(const bad of [NaN,Infinity,-Infinity,MAX_MAGNITUDE+0.000001,-MAX_MAGNITUDE-0.000001,'1',null,undefined,{},1n])for(const fn of [q.scalar,q.angle,q.wrap])assert.throws(()=>fn(bad),e=>e instanceof InvariantError&&e.id==='INV-MATH-FC-002');
 for(const bad of [null,{},[],[1],[1,2,3],new Float64Array([1,2])])assert.throws(()=>q.point(bad),e=>e instanceof InvariantError&&e.id==='INV-MATH-FC-003');
 for(const bad of [[1,NaN],[Infinity,2],Array(2),[1,,3]])assert.throws(()=>vector(bad),InvariantError);
 for(const bad of [[],[1],[1,2,3,4]])assert.throws(()=>vector(bad),e=>e instanceof InvariantError&&e.id==='INV-MATH-FC-003');
});


test('Free City vehicle exit rounds the candidate before collision while historical arithmetic remains unchanged',async()=>{
 const {createSpatial}=await import('../src/city/spatial.js');
 const {FREE_CITY_WORLD}=await import('../src/free-city/world.js');
 const vehicle={position:[-43.779633,44],yaw:0};
 assert.deepEqual(createSpatial(FREE_CITY_WORLD,q).exitPose(vehicle,true,false),[-41.179633,44]);
 assert.deepEqual(createSpatial(FREE_CITY_WORLD).exitPose(vehicle,true,false),[-43.779633+2.6,44]);
 assert.notEqual(-43.779633+2.6,-41.179633);
});
