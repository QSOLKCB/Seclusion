// SPDX-License-Identifier: Apache-2.0
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {loadout,initialGear} from '../src/armoury/equipment.js';
import {hostileWeaponStats,hostileWeaponTick,reconfigureHandheld,hostileMountedTick,MOUNTED_PROFILES} from '../src/hostile/equipment.js';
import {hostileCatalogue,CLASSES} from '../src/hostile/catalogue.js';
import {genesisWorld} from '../src/genesis/integration.js';
test('1000 current weapon and mounted lifecycles conserve cells under distinct admitted profiles',()=>{
 const samples=new Set();
 for(let cycle=0;cycle<1000;cycle++){
  const frame=['service','pulse','heavy','signal'][cycle%4],equipped=loadout({format:'seclusion.loadout.v1',frame,mods:['open','stock','standard','balanced']}),spec=hostileWeaponStats(equipped);
  samples.add([spec.capacity,spec.damage,spec.handling,spec.reload,spec.range].join('/'));
  let gear={...initialGear(),equipped},weapon={mag:spec.capacity,reserve:48,shots:0,cooldown:0};const issued=weapon.mag+weapon.reserve;
  for(let tick=0;tick<spec.capacity*spec.handling+spec.reload+200;tick++){
   const result=hostileWeaponTick(weapon,gear,{fire:weapon.mag>0,reload:weapon.mag===0});weapon=result.weapon;gear=result.gear;
   assert.equal(weapon.mag+weapon.reserve+weapon.shots,issued);assert.ok(weapon.mag>=0&&weapon.mag<=spec.capacity);assert.ok(gear.heat<=100&&gear.heat>=0);
  }
  const p=MOUNTED_PROFILES[cycle%4];let w={mag:p.capacity,reserve:48,shots:0,cooldown:0,heat:0,reloadLeft:0,yaw:0,pitch:0,granted:p.capacity+48};
  for(let tick=0;tick<150;tick++){w=hostileMountedTick(w,{fire:w.mag>0,reload:w.mag===0},p).weapon;assert.equal(w.mag+w.reserve+w.shots,w.granted);assert.ok(w.mag<=p.capacity);}
 }
 assert.equal(samples.size,4);
});
test('smaller handheld magazines unload owned overflow or reject without creating ammunition',()=>{
 const gear={...initialGear(),equipped:loadout({format:'seclusion.loadout.v1',frame:'heavy',mods:['open','stock','standard','balanced']})};
 const before={weapon:{mag:12,reserve:80,shots:7}};const r=reconfigureHandheld(before,gear);assert.equal(r.ok,true);assert.deepEqual(r.weapon,{mag:4,reserve:88,shots:7});
 assert.equal(reconfigureHandheld({weapon:{mag:12,reserve:90,shots:0}},gear).ok,false);assert.equal(before.weapon.mag,12);
});
test('city opposition has all seven physical classes and bounded admitted placements across representative seeds',()=>{
 for(let seed=0;seed<32;seed++){
  const world=genesisWorld({seed}),catalogue=hostileCatalogue(world);assert.ok(catalogue.length<=35);assert.equal(new Set(catalogue.map(a=>a.classId)).size,7);
  for(const a of catalogue){assert.ok(world.queries.clear(a.home,a.home,a.half));assert.deepEqual(a.half,CLASSES[a.classId].half);assert.ok(Object.isFrozen(a.home));}
 }
});
