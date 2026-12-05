// SPDX-License-Identifier: Apache-2.0
import {bindChapterPlayer} from '../foundry/chapter-player.js';
import {openLongNight, restoreLongNight, loadLongNight, LONG_NIGHT_LIMITS,LONG_NIGHT_SLOT,PLAYABLE_NIGHT_FORMAT} from './campaign.js';
import {readDeparture,readNightReturn,stageDeparture} from './transfer.js';
import {FREE_CITY_SAVE_LIMIT} from '../city/save.js';

const el = id => document.getElementById(id);
const label = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
let session = null, busy = false;
function notice(message, failed=false) {
  el('notice').textContent=message;el('notice').dataset.error=String(failed);
}
async function act(action) {
  if(busy)return false;
  busy=true;el('dispatch').inert=true;el('entry').inert=true;
  try { await action(); return true; }
  catch(error) { notice(error.message,true);if(session&&/damaged Long Night/i.test(error.message))el('recover').hidden=false;return false; }
  finally { busy=false;el('dispatch').inert=false;el('entry').inert=false;render(); }
}
function actionButton(text, action) {
  const b=label('button',text);b.type='button';b.onclick=()=>act(action);return b;
}
function download(text,name='seclusion-long-night.json') {
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function rememberNight(){
  // A navigation preference only; resumption still verifies the actual journal.
  try{localStorage.setItem('seclusion.last-session.v1','night');}catch{}
}
const player=bindChapterPlayer(el('player'),{
  onEnd:()=>act(async()=>{
    await session.advance();player.stop();notice(session.state.ending||'Dispatch updated. Review the field journal.');
  }),
  onSave:()=>act(async()=>{await session.save(localStorage);rememberNight();notice('Verified progress saved.');}),
});
function install(candidate) {
  player.stop();session=candidate;el('recover').hidden=true;notice(candidate.format===PLAYABLE_NIGHT_FORMAT?'Courier ready. Mounted weapons and solid opposition enabled.':'Historical Long Night resumed with its recorded rules. Continue the original city in the current edition for corrected gameplay.');
}
function equipmentLine(gear) {
  return gear.frame+' · '+gear.mods.join(', ');
}
function holdList(s) {
  const rows=['Equipped weapon · '+equipmentLine(s.gear.equipped)];
  for(const b of s.gear.owned)if(b!==s.gear.equipped&&equipmentLine(b)!==equipmentLine(s.gear.equipped))rows.push('Stored weapon · '+equipmentLine(b));
  for(const [id,a] of Object.entries(s.machines.assets)){
    const deployed=Object.values(s.machines.active).includes(id);
    rows.push((deployed?'Deployed':'Stored')+' · '+id+' · '+Object.entries(a.equipped).filter(([k])=>!['format','frame'].includes(k)).map(([,v])=>v).join(', '));
  }
  rows.push('City inventory · '+(s.inventory.join(', ')||'empty'));
  for(const [id,count] of Object.entries(s.goods))if(count)rows.push(id+' × '+count);
  for(const parcel of s.sealedCargo)rows.push('Sealed city cargo · '+(parcel.kind+' × '+parcel.quantity+' · '+parcel.contractId));
  rows.push('Dispatch satchel · '+(s.item||'empty'));
  return rows.map(text=>label('li',text));
}
function render() {
  el('dispatch').hidden=!session;
  if(!session)return;
  const s=session.state, op=session.operation, pack=session.pack;
  el('introduction').textContent=pack.description;
  el('standing').textContent=(s.faction==='guild'?'Free Haulers Guild':'Black Circuit')+' · City record v'+s.sourceVersion;
  const pairs=[['Credits',s.credits+' CR'],['Earned',s.earned+' CR'],['Spent',s.spent+' CR'],['Health',s.health+'%'],
    ['Ammunition',s.weapon.mag+' loaded / '+s.weapon.reserve+' reserve'],['Road hull',s.roadHull+'%'],['Aircraft hull',s.airHull+'%']];
  if(!s.weapon.mag&&s.weapon.reserve)pairs.push(['Weapon readiness','Press R after departure to load the magazine']);
  if(s.mounted)for(const k of ['road','air'])pairs.push([k==='road'?'Road mounted rounds':'Aircraft mounted rounds',s.mounted[k].mag+' loaded / '+s.mounted[k].reserve+' reserve']);
  el('ledger').replaceChildren(...pairs.map(([term,value])=>{const pair=document.createElement('div');pair.append(label('dt',term),label('dd',value));return pair;}));
  el('hold').replaceChildren(...holdList(s));
  el('ending').textContent=s.ending||'';
  el('active').hidden=!op;
  if(op){
    el('current').textContent=op.title;
    el('instructions').textContent=s.phase==='failed'?'The attempt is in the journal. Recover at your last verified checkpoint.':op.briefing;
    el('play').hidden=!session.active||session.active.state.phase!=='running';
    el('advance').hidden=!session.active||session.active.state.phase==='running'||s.phase==='failed';
    el('retry').hidden=s.phase!=='failed';
  }
  const board=el('missions');board.replaceChildren();
  for(const mission of session.available){
    const a=document.createElement('article'),contact=pack.characters.find(c=>c.id===mission.contact);
    const chapter=pack.chapters.find(c=>c.id===mission.chapter);
    const areas=chapter.city.districts.filter(d=>mission.access.includes(d.id)).map(d=>d.name);
    a.append(label('small',(mission.optional?'Optional contract':'Story operation')+' · '+areas.join(' / ')),label('h3',mission.title),
      label('p',contact.name+' · '+contact.role),label('p',mission.briefing));
    const actions=document.createElement('div');actions.className='actions';
    const start=actionButton('Accept assignment',async()=>{const run=await session.start(mission.id);player.openRun(run);notice(mission.title);});
    const admission=session.quoteStart(mission.id);
    start.dataset.operation=mission.id;start.disabled=!admission.ok;actions.append(start);
    if(!admission.ok)actions.append(label('small',admission.reason));
    const supplies=actionButton('Claim briefing supplies',async()=>{await session.service('provision',mission.id);notice('Briefing supplies recorded.');});
    const provision=session.quote('provision',mission.id);
    supplies.dataset.provision=mission.id;supplies.disabled=!provision.ok;
    const changes=provision.ok?Object.entries(provision.changes).filter(([,amount])=>amount>0).map(([kind,amount])=>'+'
      +amount+' '+({reserve:'rounds',health:'health',roadHull:'road hull',airHull:'air hull',roadRounds:'road mounted rounds',airRounds:'air mounted rounds'}[kind])).join(', '):provision.reason;
    actions.append(supplies,label('small',changes));
    a.append(actions);board.append(a);
  }
  el('board').hidden=!board.children.length;
  for(const b of el('services').children){
    b.hidden=b.dataset.service==='mounted-ammo'&&!s.mounted;
    const quote=session.quote(b.dataset.service);
    b.disabled=!quote.ok;b.title=quote.reason;
    b.textContent=b.dataset.label+(quote.cost===null?'':' · '+quote.cost+' CR');
  }
  el('history').replaceChildren(...s.completed.map(id=>{
    const m=pack.operations.find(value=>value.id===id);return label('li',m.title+' — '+m.debrief);
  }));
}
for(const [id,name] of [['ammo','Six reserve rounds'],['mounted-ammo','Mounted ammunition'],['medical','Medical care'],['road-repair','Repair road vehicle'],['air-repair','Repair aircraft']]){
  const button=actionButton(name,async()=>{await session.service(id);notice('Service recorded in the courier ledger.');});
  button.dataset.service=id;button.dataset.label=name;el('services').append(button);
}
el('play').onclick=()=>act(()=>player.openRun(session.active));
el('retry').onclick=()=>act(async()=>{await session.retry();player.openRun(session.active);notice('Verified checkpoint restored.');});
el('withdraw').onclick=()=>act(async()=>{
  if(!confirm('Leave this attempt and return to night dispatch? The journal will retain the attempt and its withdrawal.'))return;
  await session.withdraw();player.stop();notice('Withdrawal recorded. Review your equipment and briefing supplies before the next departure.');
});
el('advance').onclick=()=>act(async()=>{await session.advance();notice('Dispatch updated.');});
el('save').onclick=()=>act(async()=>{await session.save(localStorage);rememberNight();notice('Verified progress saved.');});
el('recover').onclick=()=>act(async()=>{
  if(!confirm('Keep the damaged record in the archive and save this verified Long Night campaign?'))return;
  await session.save(localStorage,{recover:true});rememberNight();el('recover').hidden=true;notice('Verified progress saved. The damaged record is retained.');
});
el('export').onclick=()=>act(async()=>download(await session.export()));
el('original').onclick=()=>act(()=>download(session.originalCity(),'seclusion-city-departure.json'));
el('return-city').onclick=event=>{
  if(!session)return;
  event.preventDefault();act(async()=>{
    const ticket=await stageDeparture(session.originalCity(),await session.export());
    location.assign('../?nightReturn='+encodeURIComponent(ticket));
  });
};
el('resume').onclick=()=>act(async()=>install(await loadLongNight(localStorage)));
el('backup').onclick=()=>act(async()=>install(await loadLongNight(localStorage,true)));
const historical=actionButton('Load historical Long Night',async()=>install(await loadLongNight(localStorage,false,LONG_NIGHT_SLOT)));
el('backup').after(historical);
function fileInput(id,limit,restore) {
  el(id).onchange=()=>act(async()=>{
    const input=el(id),file=input.files[0];input.value='';if(!file)return;
    if(file.size>limit)throw Error('This file exceeds the campaign recording limit.');
    install(await restore(await file.text()));
  });
}
fileInput('source-file',FREE_CITY_SAVE_LIMIT,openLongNight);
fileInput('night-file',LONG_NIGHT_LIMITS.bytes,restoreLongNight);
const query=new URL(location.href).searchParams;
if(query.has('resumeTicket'))act(async()=>install(await restoreLongNight(await readNightReturn(query.get('resumeTicket')))));
else if(query.has('departure'))act(async()=>install(await openLongNight(await readDeparture(query.get('departure')))));
else if(query.get('resume')==='1')act(async()=>install(await loadLongNight(localStorage)));
window.addEventListener('pagehide',event=>{if(!event.persisted)player.dispose();});
