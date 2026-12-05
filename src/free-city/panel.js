// SPDX-License-Identifier: Apache-2.0
// Presentation only: the injected transaction boundary owns every ledger change.
import {CITY_ACTION_FORMAT,COMMODITIES,MARKETS,QUANTITY_LIMIT,ACTIVE_CONTRACT_LIMIT,cargoUnits} from './domain.js';
import {FREE_CITY_SITES} from './world.js';
import {ENCOUNTERS} from './encounters.js';
import {machineCapacity} from '../machines/domain.js';
import {repairPrice} from '../underworld/economy.js';
import {label as equipmentLabel} from '../armoury/equipment.js';

const $=id=>document.getElementById(id);
const faction=id=>id==='guild'?'Free Haulers Guild':['syndicate','circuit'].includes(id)?'Black Circuit':'Independent';
const readable=id=>id.split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');
const siteName=id=>FREE_CITY_SITES[id]?.label??readable(id);
const put=(node,value)=>{const text=String(value);if(node.textContent!==text)node.textContent=text;};
function element(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function option(id,text){const node=element('option',text);node.value=id;return node;}
function location(id){
 const site=FREE_CITY_SITES[id];
 return site?site.label+' · map '+site.position.join(', ')+(site.mode==='air'?' · altitude '+site.altitude+' m':''):siteName(id);
}
function objectiveText(objective){
 const verbs={deliver:'Deliver cargo to',collect:'Recover cargo at',scan:'Survey',inspect:'Inspect',return:'Return to'};
 if(objective.kind==='escort')return 'Accompany the hauler by car along the north road to the western unloading point.';
 if(objective.kind==='defeat')return 'Disable the designated '+readable(objective.actor)+'.';
 return (verbs[objective.kind]??readable(objective.kind))+' '+location(objective.site)+(objective.guard?' after disabling '+readable(objective.guard):'')+'.';
}
function storyObjective(s){
 if(s.finale==='resolved')return 'Authorization recovered. The original campaign is complete; your faction decision is preserved.';
 if(s.mission.status==='available')return 'Interact at Garage 09 to accept the original dispatch.';
 if(s.mission.status==='carrying')return 'Drive the dispatch to its checkpoint.';
 if(s.annex.status==='locked')return 'Park, exit and open the Relay Annex.';
 if(s.annex.status==='breach')return s.annex.guardHP?'Disable the annex sentry.':'Recover the relay core.';
 if(s.annex.status==='recovered')return 'Return the relay core to your car.';
 if(s.aircraft.mission!=='complete')return 'Board the VTOL, survey the aerial marker and land at the pad.';
 if(!s.story.decoded)return 'Decode the intercepted records at the VTOL pad terminal. The original journal holds the carrier clues.';
 if(!s.story.ending)return 'Choose the Guild or Black Circuit at the pad terminal.';
 return 'Return on foot to the Northern Exchange and recover the authorization record.';
}
const services=[
 {id:'ammo',title:'Six reserve rounds',price:()=>24},
 {id:'medical',title:'Treatment · up to 25 health',price:()=>20},
 {id:'repair-car',title:'Repair road vehicle',price:s=>repairPrice(s.economy,s.vehicle.hull)},
 {id:'repair-air',title:'Repair aircraft',price:s=>repairPrice(s.economy,s.aircraft.hull)}
];

export function bindFreeCity({getRun,transact,start,continueRun,pause,report}){
 const panel=$('free-city'),list=$('city-contracts'),filter=$('city-contract-filter');
 const market=$('city-market'),commodity=$('city-commodity'),quantity=$('city-quantity');
 const listeners=[],cards=new Map(),serviceRows=new Map();
 let disposed=false,catalogueKey=null,shownRun=null,shownSequence=null,quotes={},serviceQuotes={},lastRefresh=-Infinity;
 const on=(node,type,fn)=>{node.addEventListener(type,fn);listeners.push(()=>node.removeEventListener(type,fn));};
 const tell=text=>{put($('city-message'),text);report?.(text);};
 function attempt(fn){
  if(disposed)return;
  try{pause();const result=fn();if(result?.reason)tell(result.reason);refresh(true);}
  catch(error){tell(error.message);refresh(true);}
 }
 function submit(makeRecord){
  // Capture the displayed transaction revision before pause() can refresh the
  // HUD. A changed quote must be rejected by the owner, never silently repriced.
  const observedRun=shownRun,seq=shownSequence;
  attempt(()=>{
   if(getRun()!==observedRun)throw Error('The campaign changed. Review the refreshed board before trading.');
   return transact({format:CITY_ACTION_FORMAT,seq,...makeRecord()});
  });
 }
 function open(){pause();panel.open=true;refresh(true);}
 on($('free-city-link'),'click',()=>open());
 on(panel,'toggle',()=>{if(panel.open)open();});
 on($('city-start'),'click',()=>attempt(()=>{const result=start();panel.open=true;return result;}));
 on($('city-continue'),'click',()=>attempt(()=>{const result=continueRun();panel.open=true;return result;}));
 on(filter,'change',()=>refresh(true));
 for(const link of document.querySelectorAll('#free-city a[href^="#"],.free-city-entry a[href^="#"]'))on(link,'click',()=>{
  pause();const target=$(link.hash.slice(1));if(target?.tagName==='DETAILS')target.open=true;
 });
 market.replaceChildren(...MARKETS.map(m=>option(m.id,m.title+' · '+faction(m.faction))));
 commodity.replaceChildren(...COMMODITIES.map(c=>option(c.id,c.title)));
 quantity.max=String(QUANTITY_LIMIT);
 for(const node of [market,commodity,quantity])on(node,node===quantity?'input':'change',()=>{pause();refresh(true);});
 for(const direction of ['buy','sell'])on($('city-'+direction),'click',()=>{
  const quote=quotes[direction];
  submit(()=>{
   if(!quote?.ok)throw Error('Choose a valid quantity and review the quote.');
   return {op:direction,siteId:quote.siteId,commodityId:quote.commodityId,quantity:quote.quantity,expectedTotal:quote.total};
  });
 });
 $('city-services').replaceChildren();
 for(const service of services){
  const row=element('li'),title=element('span',service.title),price=element('output'),button=element('button','Purchase service');
  button.type='button';button.setAttribute('aria-label',service.title);row.append(title,price,button);$('city-services').append(row);
  serviceRows.set(service.id,{price,button});
  on(button,'click',()=>{
   const quote=serviceQuotes[service.id];
   submit(()=>{
    if(!quote)throw Error('Review the service quote first.');
    return {op:'service',siteId:quote.siteId,service:service.id,expectedTotal:quote.total};
   });
  });
 }
 on(list,'click',event=>{
  const button=event.target.closest('button[data-city-op]');if(!button||!list.contains(button))return;
  const record={op:button.dataset.cityOp,contractId:button.dataset.contract};submit(()=>record);
 });
 function buildCards(catalogue,key){
  if(catalogueKey===key)return;
  catalogueKey=key;cards.clear();list.replaceChildren();
  for(const definition of catalogue){
   const card=element('article'),title=element('h3',definition.title),status=element('strong'),summary=element('p',definition.description),issuer=element('p'),requirements=element('p'),reward=element('p'),progress=element('p'),objectives=element('ol'),cargo=element('p'),reason=element('p'),button=element('button');
   card.className='city-contract';card.dataset.contract=definition.id;status.className='city-contract-status';
   title.id='city-job-'+definition.template;card.setAttribute('aria-labelledby',title.id);
   put(issuer,definition.type+' · '+faction(definition.faction)+' · '+location(definition.issuer));
   put(reward,definition.reward+' CR · '+definition.xp+' XP · '+definition.reputation+' reputation on completion and return.');
   const steps=definition.objectives.map(o=>element('li',objectiveText(o)));objectives.append(...steps);
   button.type='button';button.dataset.contract=definition.id;
   card.append(title,status,summary,issuer,requirements,reward,progress,objectives,cargo,reason,button);list.append(card);
   cards.set(definition.id,{card,status,requirements,progress,steps,cargo,reason,button});
  }
 }
 function contracts(run,s){
  const catalogue=run.catalogue,fc=s.freeCity;
  buildCards(catalogue,fc.catalogue+'/'+fc.seed);
  let visible=0;
  for(const d of catalogue){
   const record=fc.contracts.find(c=>c.id===d.id),row=cards.get(d.id),active=['ACCEPTED','ACTIVE'].includes(record.status);
   row.card.hidden=filter.value==='current'?!active:filter.value==='available'?record.status!=='AVAILABLE':filter.value==='closed'?record.status==='AVAILABLE'||active:false;
   if(!row.card.hidden)visible++;
   put(row.status,readable(record.status.toLowerCase()));row.card.dataset.status=record.status;
   const requirement=d.prerequisite==='aircraft'?'Complete Relay Annex recovery and have an intact aircraft.':d.prerequisite==='car'?'Complete the original dispatch and have an intact car.':d.prerequisite==='ammunition'?'Carry ammunition.':'No equipment prerequisite.';
   put(row.requirements,'Requirements: '+requirement+' '+faction(d.faction)+' reputation '+d.minimumReputation+' or higher (current '+s.economy.factions[d.faction]+').');
   const completed=record.status==='COMPLETED'?d.objectives.length:record.stage;
   put(row.progress,record.status==='ACCEPTED'?'Next: resume gameplay and Interact with '+siteName(d.issuer)+' to begin.':record.status==='ACTIVE'?'Next: '+objectiveText(d.objectives[record.stage]):record.status==='AVAILABLE'?'Visit the issuing contact on foot to accept this work.':'Closed · '+completed+'/'+d.objectives.length+' objectives completed.');
   for(const [i,node] of row.steps.entries()){
    node.dataset.progress=i<completed?'done':record.status==='ACTIVE'&&i===record.stage?'current':'pending';
    if(record.status==='ACTIVE'&&i===record.stage)node.setAttribute('aria-current','step');else node.removeAttribute('aria-current');
   }
   const held=fc.sealedCargo.filter(c=>c.contractId===record.id);
   const payload=d.payload??d.objectives.find(o=>o.cargo)?.cargo;
   put(row.cargo,'Cargo: '+(held.length?held.map(c=>readable(c.kind)+' × '+c.quantity).join(', '):payload?readable(payload)+' · not currently carried':'None')+(d.deadline?' · Timed delivery; pausing pauses its deadline.':''));
   put(row.reason,record.reason?'Outcome: '+readable(record.reason)+'.':active?'Defeat or loss of required equipment can fail this work. Cancelled work pays no reward.':'');
   row.button.hidden=!active&&record.status!=='AVAILABLE';row.button.dataset.cityOp=active?'cancel':'accept';
   put(row.button,active?'Cancel contract':'Accept contract');row.button.disabled=s.phase!=='running'||(!active&&!run.cityContext.canReach(s,d.issuer));
   row.button.setAttribute('aria-label',(active?'Cancel ':'Accept ')+d.title);
  }
  put($('city-contract-count'),fc.contracts.filter(c=>['ACCEPTED','ACTIVE'].includes(c.status)).length+'/'+ACTIVE_CONTRACT_LIMIT+' accepted or active · '+visible+' shown.');
 }
 function trading(run,s){
  const atMarket=run.cityContext.canReach(s,market.value),running=s.phase==='running';
  put($('city-market-location'),location(market.value)+(atMarket?' · At counter.':' · Visit this counter on foot to trade.'));
  const amount=quantity.valueAsNumber,valid=quantity.checkValidity()&&Number.isSafeInteger(amount);
  put($('city-stock'),'Merchant stock: '+s.freeCity.stocks[market.value][commodity.value]+' · Carried: '+s.freeCity.goods[commodity.value]);
  quotes={};
  for(const direction of ['buy','sell']){
   const quote=valid?run.quote(market.value,commodity.value,amount,direction):{ok:false,reason:'Enter a whole quantity from 1 to '+QUANTITY_LIMIT+'.'};
   quotes[direction]=quote;
   const unavailable=!quote.ok?quote.reason:direction==='buy'&&quote.total>s.credits?'Insufficient credits.':direction==='buy'&&cargoUnits(s)+amount>machineCapacity(s)?'Cargo capacity exceeded.':direction==='sell'&&s.freeCity.goods[commodity.value]<amount?'Not enough carried goods.':null;
   put($('city-'+direction+'-quote'),quote.ok?(direction==='buy'?'Pay ':'Receive ')+quote.total+' CR total'+(unavailable?' · '+unavailable:''):quote.reason);
   $('city-'+direction).disabled=!running||!atMarket||Boolean(unavailable);
  }
  serviceQuotes={};
  for(const service of services){
   const total=service.price(s),row=serviceRows.get(service.id),asset=service.id==='repair-car'?s.vehicle:s.aircraft;
   let reason=!running?'Campaign stopped.':!atMarket?'Visit this counter.':market.value==='circuit-contact'?'No service bay here.':s.credits<total?'Insufficient credits.':null;
   if(!reason&&service.id==='ammo'&&s.weapon.reserve>(s.playability?90:18))reason='Reserve ammunition full.';
   if(!reason&&service.id==='medical'&&s.health===100)reason='Health full.';
   if(!reason&&service.id.startsWith('repair-'))reason=service.id==='repair-air'&&market.value!=='vtol-market'?'Use the VTOL market.':asset.hull===100?'Hull undamaged.':!run.cityContext.canService(s,market.value,service.id==='repair-car'?'car':'air')?'Park the unoccupied asset nearby.':null;
   serviceQuotes[service.id]={siteId:market.value,total};put(row.price,total+' CR'+(reason?' · '+reason:''));row.button.disabled=Boolean(reason);
  }
 }
 function refresh(force=false){
  if(disposed)return;
  // This is presentation time only. No timers, simulation steps or ledger
  // changes occur here; actions and opening/editing the board refresh at once.
  const now=performance.now();if(!force&&now-lastRefresh<250)return;lastRefresh=now;
  const run=getRun(),s=run?.state,campaign=Boolean(s?.economy&&s?.story),active=Boolean(s?.freeCity);
  put($('city-edition'),active?'Free City campaign · '+readable(s.phase):campaign?'Original campaign loaded · optional Free City continuation available.':'Return from practice to use the campaign board.');
  $('city-continue').disabled=!campaign||['dead','crashed'].includes(s.phase);
  put($('city-continue'),active?'Continue verified Free City checkpoint':'Continue verified campaign in Free City');
  $('city-active').hidden=!active;$('city-unavailable').hidden=active;
  if(!panel.open)return;
  shownRun=run;shownSequence=active?s.freeCity.nextSequence:null;
  put($('city-story'),campaign?storyObjective(s):'Practice does not change campaign progression.');
  put($('city-story-status'),campaign?'Dispatch: '+s.mission.status+' · Relay Annex: '+s.annex.status+' · Air survey: '+s.aircraft.mission+' · Archive: '+(s.story.ending?faction(s.story.ending):s.story.decoded?'Decoded; choose a faction':'Encrypted'): '');
  if(!active){quotes={};serviceQuotes={};return;}
  put($('city-wallet'),s.credits+' CR · '+cargoUnits(s)+'/'+machineCapacity(s)+' shared cargo spaces · '+s.economy.xp+' XP');
  put($('city-reputation'),'Free Haulers Guild '+s.economy.factions.guild+' · Black Circuit '+s.economy.factions.syndicate);
  put($('city-equipment'),'Equipped: '+equipmentLabel(s.gear.equipped.frame)+' · '+s.gear.owned.length+' owned configurations · Ammunition '+s.weapon.mag+' loaded / '+s.weapon.reserve+' reserve · Health '+s.health+' · Car hull '+s.vehicle.hull+' · Aircraft hull '+s.aircraft.hull);
  const cargo=[...s.inventory.map(readable),...COMMODITIES.filter(c=>s.freeCity.goods[c.id]).map(c=>c.title+' × '+s.freeCity.goods[c.id]),...s.freeCity.sealedCargo.map(c=>readable(c.kind)+' × '+c.quantity)];
  put($('city-cargo'),cargo.length?cargo.join(' · '):'Cargo hold empty.');
  const hostiles=(s.patrols??[]).filter(n=>n.hp>0).length+(s.encounters??[]).filter(n=>n.status==='active'&&n.hp>0&&ENCOUNTERS.find(d=>d.id===n.id)?.kind!=='hauler').length;
  put($('city-warning'),'Security patrols remain hostile. '+hostiles+' active hostile units. Contracts can activate further opposition; use cover, protect mission cargo and return to the issuer for payment.');
  contracts(run,s);trading(run,s);
 }
 refresh();
 return {refresh,dispose(){if(disposed)return;disposed=true;for(const remove of listeners)remove();cards.clear();quotes={};serviceQuotes={};}};
}
