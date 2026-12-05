// SPDX-License-Identifier: Apache-2.0
// A public-command setup for observing a hostile route around the parked car.
// The historical ancestor remains explicit; no state injection or teleport.
import {Seclusion} from '../city/state.js';
import {completedCampaign,prepareCity,boardCar,driveTo,accept} from './free-city-fixtures.js';
import {C} from './fixture.js';
export function playabilityDetourFixture(){
 const old=prepareCity(completedCampaign());boardCar(old);driveTo(old,[0,44],3);driveTo(old,[27,44],3);old.step(C.use);
 const run=Seclusion.continuePlayability(old);accept(run,'interception');boardCar(run);
 for(let tick=0;tick<16;tick++){
  const s=run.state,p=s.encounters.find(n=>n.id==='intercept-unit').position,yaw=Math.atan2(s.position[0]-p[0],s.position[1]-p[1]);
  const delta=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw)),turn=Math.max(-127,Math.min(127,Math.round(delta/.004)));
  if(!turn)break;run.step([0,0,turn,0,0,0,0,0,0,0]);
 }
 return run;
}
