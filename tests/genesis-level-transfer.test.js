// SPDX-License-Identifier: Apache-2.0
// Independent review regression: the basement extends beyond the building's
// footprint, so a legally parked car can be directly above a ground courier.
import {test,expect} from 'bun:test';
import {Seclusion,GENESIS_RULES,restoreRun} from '../src/city/state.js';
import {boardCar,genesisDrive,genesisRoom,genesisWalk} from '../src/lab/genesis-route.js';
test('a real basement route cannot board the road vehicle through the floor or fault its history',()=>{
 const run=new Seclusion(4,GENESIS_RULES),use=[0,0,0,0,1,0,0,0,0,0];
 boardCar(run);
 for(const p of [[0,54],[0,80],[0,128],[165.8,128],[165.8,183]])genesisDrive(run,p,4);
 run.step(use);
 const room=run.generatedWorld.interiors.find(i=>i.id==='district-3-building-0');
 const site=run.generatedWorld.sites.find(s=>s.id===room.rooms[0].id+'-objective');
 genesisRoom(run,site);run.step(use);genesisWalk(run,[165.8,183]);
 expect(run.state.genesis.elevation).toBe(-4.8);
 expect(Math.hypot(...run.state.position.map((n,i)=>n-run.state.vehicle.position[i]))).toBeLessThan(.5);
 expect(run.world.queries.clearGround(run.state.position,run.state.vehicle.position,.3,-4.8)).toBe(true);
 const before=run.state;run.step(use);
 expect(run.state.mode).toBe('ground');expect(run.state.phase).toBe('running');
 expect(run.state.genesis.elevation).toBe(-4.8);expect(run.state.notice).toBe('out-of-reach');
 expect(run.state.vehicle).toEqual(before.vehicle);expect(run.state.position).toEqual(before.position);expect(run.fault).toBeNull();
 const wire=run.exportRun();expect(restoreRun(wire).exportRun()).toBe(wire);
},30000);
