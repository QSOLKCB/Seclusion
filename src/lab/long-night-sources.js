// SPDX-License-Identifier: Apache-2.0
// Replay the same actual closing operation under each compatible city edition.
import {Seclusion,RULES,ARMOURY_RULES,restoreRun} from '../city/state.js';
import {completedCampaign,cityAction,accept} from './free-city-fixtures.js';
import {machinePurchase,machinesReady} from './machine-fixtures.js';
import {defaultBuild,machineCapacity} from '../machines/domain.js';
import {cargoUnits} from '../free-city/domain.js';

export function endingSources(faction) {
  const free=completedCampaign(faction),patrol=JSON.parse(free.exportRun()).anchor;
  const earlier=edition=>{
    const run=new Seclusion(patrol.seed,edition);
    for(const command of patrol.commands)run.step(command);
    return run;
  };
  return [earlier(RULES),earlier(ARMOURY_RULES),restoreRun(JSON.stringify(patrol)),free,Seclusion.continueMachines(free)];
}
export function fittedEnding(faction='guild') {
  const run=Seclusion.continueMachines(machinesReady('road',faction));
  const stock=defaultBuild('dray'),fitted={...stock,paint:'jade',power:'torque',cargo:'rack'};
  machinePurchase(run,'buy',stock);machinePurchase(run,'refit',fitted);machinePurchase(run,'equip',fitted);
  const weapon={format:'seclusion.loadout.v1',frame:'service',mods:['lens','oxide','standard','damped']};
  if(!run.equipment('purchase',weapon).ok||!run.equipment('equip',weapon).ok)throw Error('Public loadout purchase failed.');
  const offer=run.quote('garage09','cells',1,'buy');
  cityAction(run,{op:'buy',siteId:'garage09',commodityId:'cells',quantity:1,expectedTotal:offer.total});
  accept(run,'courier');
  const remaining=machineCapacity(run.state)-cargoUnits(run.state);
  if(remaining>0) {
    const more=run.quote('garage09','cells',remaining,'buy');
    cityAction(run,{op:'buy',siteId:'garage09',commodityId:'cells',quantity:remaining,expectedTotal:more.total});
  }
  return run;
}
