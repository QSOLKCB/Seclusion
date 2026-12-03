// SPDX-License-Identifier: Apache-2.0
import {Seclusion} from '../city/state.js';
import {route,C} from './fixture.js';

// Positions and command histories come exclusively through the public simulation.
export function cityFixtures(){
 const historical=JSON.parse(route().run.exportRun()),run=new Seclusion(historical.seed);
 const records={ground:run.exportRun()};
 for(const c of historical.commands){
  const s=run.step(c);
  if(!records.street&&s.mode==='street'&&s.position[1]<5)records.street=run.exportRun();
  if(!records.combat&&s.annex.doorOpen&&s.position[1]<-28)records.combat=run.exportRun();
  if(!records.air&&s.aircraft.mission==='surveyed')records.air=run.exportRun();
 }
 for(let n=0;n<2200&&run.state.position[1]<52;n++)run.step(C.back);
 while(run.state.vehicle.speed!==0)run.step(C.brake);
 run.step(C.use);
 if(run.state.mode!=='ground'||run.state.position[1]<52)throw Error('Exchange fixture unreachable');
 records.exchange=run.exportRun();
 return records;
}
