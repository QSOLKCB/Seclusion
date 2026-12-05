// SPDX-License-Identifier: Apache-2.0
import {fields} from '../armoury/equipment.js';
import {rows,identifier,caption,readDocument} from './chapter-data.js';
export {identifier};
import {admitChapter,compileChapter,compileRecordedChapter,scopeDistricts,starterChapter} from './chapter.js';

export const CAMPAIGN_FORMAT='seclusion.campaign-content.v2';
export const CAMPAIGN_BYTES=2*1024*1024;
export const GROUPS=Object.freeze(['guild','circuit']);
const admitted=new WeakSet();

function distinct(list,field){
  if(new Set(list).size!==list.length)throw Error('Duplicate '+field);
  return list;
}
const ordered=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const packedBytes=s=>new TextEncoder().encode(s).length;
function links(raw,max,field,min=0){
  return Object.freeze(distinct(rows(raw,max,field,min).map(identifier),field).sort());
}
export function makeOperation(id,chapter,contact){
  return {id,title:chapter.title,chapter:chapter.id,contact,requires:[],access:chapter.city.districts.map(d=>d.id),
    factions:[...GROUPS],briefing:'Meet your contact and inspect the district.',debrief:'The courier returned with a field report.',
    endings:{guild:'The Guild records your dispatch.',circuit:'The Circuit records your dispatch.'},optional:false};
}
export function starterCampaign(){
  const chapter=starterChapter(),contact={id:'dispatcher',name:'Station dispatcher',role:'Dispatch',bio:'Coordinates courier routes across the quarter.'};
  return admitCampaign({format:CAMPAIGN_FORMAT,id:'switchyard-campaign',title:'Switchyard dispatches',description:'Field operations at the interchange.',
    chapters:[chapter],characters:[contact],operations:[makeOperation('first-dispatch',chapter,contact.id)]});
}
function validateCampaign(raw,recorded){
  if(admitted.has(raw))return raw;
  if(!fields(raw,['format','id','title','description','chapters','characters','operations'])||raw.format!==CAMPAIGN_FORMAT)throw Error('Unsupported campaign content.');
  const chapters=Object.freeze(rows(raw.chapters,12,'chapters',1).map(chapter=>
    recorded?compileRecordedChapter(chapter).chapter:admitChapter(chapter)).sort(ordered));
  const characters=Object.freeze(rows(raw.characters,32,'characters',1).map(c=>{
    if(!fields(c,['id','name','role','bio']))throw Error('Invalid contact fields.');
    return Object.freeze({id:identifier(c.id),name:caption(c.name,80,'contact name'),role:caption(c.role,60,'contact role'),bio:caption(c.bio,480,'contact biography')});
  }).sort(ordered));
  const chaptersById=new Map(chapters.map(c=>[c.id,c]));
  distinct(chapters.map(c=>c.id),'chapter ID');distinct(characters.map(c=>c.id),'contact ID');
  const prior=new Map();
  const operations=Object.freeze(rows(raw.operations,16,'operations',1).map(o=>{
    if(!fields(o,['id','title','chapter','contact','requires','access','factions','briefing','debrief','endings','optional'])||
      !fields(o.endings,GROUPS)||typeof o.optional!=='boolean')throw Error('Invalid operation fields.');
    const id=identifier(o.id),chapter=chaptersById.get(identifier(o.chapter)),contact=identifier(o.contact);
    if(prior.has(id)||!chapter||!characters.some(c=>c.id===contact))throw Error('Duplicate operation or missing chapter/contact: '+id);
    const requires=links(o.requires,15,'dependency'),access=links(o.access,16,'district',1),factions=links(o.factions,2,'faction',1);
    if(recorded){
      // Original campaign v2 validated the names and played the whole chapter.
      if(access.some(key=>!chapter.city.districts.some(d=>d.id===key)))throw Error('Unknown district for '+id);
    }else scopeDistricts(compileChapter(chapter),access);
    if(factions.some(f=>!GROUPS.includes(f)))throw Error('Unknown operation faction.');
    for(const k of requires){
      const before=prior.get(k);
      if(!before||(!o.optional&&before.optional)||factions.some(f=>!before.factions.includes(f)))throw Error('Unreachable prerequisite '+k+' for '+id);
    }
    const endings=Object.freeze(Object.fromEntries(GROUPS.map(f=>{
      const line=o.endings[f];
      if(line!==''&&(o.optional||!factions.includes(f)))throw Error('Ending cannot belong to an optional or ineligible route.');
      return [f,line===''?'':caption(line,480,'ending')];
    })));
    const operation=Object.freeze({id,title:caption(o.title,80,'operation title'),chapter:chapter.id,contact,requires,access,factions,
      briefing:caption(o.briefing,640,'briefing'),debrief:caption(o.debrief,640,'debrief'),endings,optional:o.optional});
    prior.set(id,operation);
    return operation;
  }));
  for(const faction of GROUPS){
    const mandatory=operations.filter(o=>!o.optional&&o.factions.includes(faction));
    if(!mandatory.length||!mandatory.at(-1).endings[faction]||mandatory.slice(0,-1).some(o=>o.endings[faction]))throw Error('Set one final mandatory ending for '+faction+'.');
    const required=new Set();
    for(const o of [...mandatory].reverse()){
      if(o===mandatory.at(-1)||required.has(o.id))for(const k of o.requires)required.add(k);
    }
    if(mandatory.slice(0,-1).some(o=>!required.has(o.id)))throw Error('The '+faction+' ending must depend on every mandatory operation.');
  }
  const pack=Object.freeze({format:CAMPAIGN_FORMAT,id:identifier(raw.id),title:caption(raw.title,80,'campaign title'),
    description:caption(raw.description,640,'description'),chapters,characters,operations});
  if(packedBytes(JSON.stringify(pack))>CAMPAIGN_BYTES)throw Error('Campaign byte budget exceeded.');
  if(!recorded)admitted.add(pack);
  return pack;
}
export function admitCampaign(raw){return validateCampaign(raw,false);}
export function readRecordedCampaign(raw){return validateCampaign(raw,true);}
export function parseCampaign(text){return admitCampaign(readDocument(text,CAMPAIGN_BYTES));}
export function serializeCampaign(pack){return JSON.stringify(admitCampaign(pack));}
export function availableOperations(pack,faction,completed){
  if(!GROUPS.includes(faction))throw Error('Unknown campaign faction.');
  return admitCampaign(pack).operations.filter(o=>o.factions.includes(faction)&&!completed.includes(o.id)&&o.requires.every(id=>completed.includes(id)));
}
