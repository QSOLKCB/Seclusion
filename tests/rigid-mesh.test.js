import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {RigidMesh} from '../src/city/rigid-mesh.js';
test('retention uses complete pose, retries failed upload and preserves immutable geometry',()=>{
 const src=[1,2,3,1,.5,.25],uploads=[];
 let reject=false;
 const r={mesh:()=>({}),draw:()=>{},update:(m,v)=>{if(reject)throw Error('upload');uploads.push(Array.from(v));}};
 const mesh=new RigidMesh(r,src,{retain:true});src[0]=99;
 mesh.draw(1,2,3,0);mesh.draw(1,2,3,0);assert.deepEqual(uploads,[[2,4,6,1,.5,.25]]);
 reject=true;assert.throws(()=>mesh.draw(1,2,3,Math.PI/2));reject=false;
 mesh.draw(1,2,3,Math.PI/2);assert.deepEqual(uploads.at(-1),[4,4,2,1,.5,.25]);
 for(const pose of [[0,2,3,0],[0,3,3,0],[0,3,4,0]])mesh.draw(...pose);
 assert.equal(uploads.length,5);
});
