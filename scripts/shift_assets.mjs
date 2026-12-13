// SPDX-License-Identifier: Apache-2.0
// Optional offline mesh inspection. bun run scripts/shift_assets.mjs ../FOUNDRY
// QSOLKCB/FOUNDRY v1.0.0, 366eeb755ec2dfcaad4fa8af287f48352a447064.
import assert from 'node:assert/strict';
import {makeCar} from '../src/shift/vehicles.js';

const inspectorHash = '38ad1b1673a542dddfe6e574cd76a828dd410f5e33e3b80a0360ff1641165bf2';
const digest = bytes => new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
async function inspector(path) {
  if (!path) throw Error('Supply a local FOUNDRY v1.0.0 checkout path.');
  const file = Bun.file(path+'/foundry/glb.js');
  assert.equal(file.size,18549,'Expected FOUNDRY v1.0.0 foundry/glb.js');
  const snapshot = await file.arrayBuffer();
  assert.equal(digest(snapshot),inspectorHash,'Unexpected FOUNDRY inspector bytes');
  // Import the checked snapshot of the single standalone module. Never
  // resolve another file through the checkout after checking the digest.
  const url = URL.createObjectURL(new Blob([snapshot],{type:'text/javascript'}));
  try { return await import(url); } finally { URL.revokeObjectURL(url); }
}

// A transient geometry-only GLB. Materials, lights, shader effects and
// camera transforms are intentionally outside this inspection.
async function pack(car) {
  const chunks = [], bufferViews = [], accessors = [];
  let size = 0;
  const primitives = car.children.map(mesh => {
    const g = mesh.geometry;
    assert.ok(mesh.isMesh && g.index===null && mesh.position.length()===0 &&
      mesh.quaternion.w===1 && mesh.scale.toArray().every(s=>s===1),'Expected untransformed triangle streams');
    g.computeBoundingBox();
    const attributes = {};
    for (const [key,name] of [['position','POSITION'],['normal','NORMAL'],['color','COLOR_0']]) {
      const a = g.getAttribute(key);
      assert.ok(a.itemSize===3 && a.array instanceof Float32Array);
      const accessor = {bufferView:bufferViews.length, componentType:5126, count:a.count, type:'VEC3'};
      if (key==='position') {
        accessor.min = g.boundingBox.min.toArray();
        accessor.max = g.boundingBox.max.toArray();
        for (let i=0; i<a.count; i++) {
          assert.ok(Math.hypot(a.getX(i),a.getZ(i))<=2 && a.getY(i)>=0 && a.getY(i)<=1.9,'Vehicle envelope');
        }
      }
      if (key==='normal') for (let i=0; i<a.count; i++) {
        assert.ok(Math.abs(Math.hypot(a.getX(i),a.getY(i),a.getZ(i))-1)<1e-6,'Non-unit normal');
      }
      attributes[name] = accessors.length;
      accessors.push(accessor);
      bufferViews.push({buffer:0,byteOffset:size,byteLength:a.array.byteLength});
      chunks.push(a.array);
      size += a.array.byteLength;
    }
    return {attributes};
  });
  const json = JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives}],buffers:[{byteLength:size}],bufferViews,accessors});
  // All metadata is ASCII. JSON and BIN chunks are four-byte aligned.
  const padded = json.padEnd(Math.ceil(json.length/4)*4,' ');
  const header = new Uint32Array([0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a]);
  return new Blob([header,padded,new Uint32Array([size,0x004e4942]),...chunks]).arrayBuffer();
}

const {inspectGLB,budgetIssues} = await inspector(Bun.argv[2]);
const models = [];
for (const kind of ['cab','ram','gunner','traffic']) {
  for (let variant=0; variant<(kind==='traffic'?4:1); variant++) {
    const car = makeCar(kind,variant);
    try {
      const data = await pack(car);
      const report = inspectGLB(data);
      assert.deepEqual(budgetIssues(report,'compact'),[]);
      assert.equal(report.primitives,2);
      models.push({kind,variant,triangles:report.triangles,bytes:report.bytes,sha256:digest(data)});
    } finally {
      for (const mesh of car.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
    }
  }
}
assert.equal(new Set(models.map(o=>o.sha256)).size,7);
console.log(JSON.stringify({bun:Bun.version,engine:'JavaScriptCore',inspectorHash,profile:'compact',models},null,2));
