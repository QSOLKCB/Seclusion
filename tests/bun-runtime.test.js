import {test} from 'bun:test';
import assert from 'node:assert/strict';

test('Bun strict compatibility assertions reject coercion, changed shape and missing exceptions',()=>{
 assert.equal(Bun.version,'1.4.5');
 for(const reject of [
  ()=>assert.equal(1,'1'),
  ()=>assert.equal(0,-0),
  ()=>assert.deepEqual({value:1},{value:'1'}),
  ()=>assert.deepEqual(new Uint8Array([1]),new Uint16Array([1])),
  ()=>assert.notEqual(1,1),
  ()=>assert.notDeepEqual([1],[1]),
  ()=>assert.ok(false),
  ()=>assert.throws(()=>{}),
  ()=>assert.throws(()=>{throw Error('wrong');},/expected/),
  ()=>assert.throws(()=>{throw Error('wrong');},()=>false)
 ])assert.throws(reject,assert.AssertionError);
 assert.equal(NaN,NaN);
 assert.throws(()=>{throw RangeError('bounded');},RangeError);
 assert.throws(()=>{throw Error('bounded');},/bounded/);
 assert.throws(()=>{throw Error('bounded');},e=>e.message==='bounded');
});
