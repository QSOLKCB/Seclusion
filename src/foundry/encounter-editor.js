// SPDX-License-Identifier: Apache-2.0
import {ENCOUNTER_BYTES,ENCOUNTER_FORMAT,ENCOUNTER_KINDS,admitEncounterBindings,parseEncounterBindings,serializeEncounterBindings} from './encounter-bindings.js';
import {startEncounterPreview,verifyEncounterPreview} from './encounter-preview.js';
import {field,button,element,choices} from './scene-controls.js';

// Keep compatible choices across local edits. Replacing a campaign explicitly
// clears its sidecar. Each import/export validates against the complete pack.
export function bindEncounterEditor(host,{getRevision,getCampaign,download,status,preview,getFaction}){
  const details=element('details'),body=element('div');body.className='property-grid';
  details.append(element('summary','Encounter actors'),body);host.append(details);
  let pack=null,revision=-1,bindings=new Map();
  const op=field(body,'Assignment','encounter-op',{options:[]}),node=field(body,'Defeat objective','encounter-node',{options:[]});
  const kind=field(body,'Actor','encounter-kind',{options:[['','Choose actor'],...ENCOUNTER_KINDS]});
  function guarded(callback){try{callback();}catch(e){status(e.message,true);}}
  function load(){
    if(revision===getRevision()&&pack)return;
    const next=getCampaign(),retained=new Map();
    for(const o of next.operations){
      const actors=new Map(),old=pack?.id===next.id&&pack.operations.find(p=>p.id===o.id&&p.chapter===o.chapter);
      if(old){
        const previous=pack.chapters.find(c=>c.id===o.chapter),current=next.chapters.find(c=>c.id===o.chapter);
        for(const n of current.nodes)if(n.op==='defeat'&&previous.nodes.some(p=>p.id===n.id&&p.op==='defeat'&&p.site===n.site)){
          const choice=bindings.get(o.id)?.get(n.id);if(choice)actors.set(n.id,choice);
        }
      }
      retained.set(o.id,actors);
    }
    pack=next;revision=getRevision();bindings=retained;
    choices(op,pack.operations.map(o=>[o.id,o.title]),op.value);showOp();
  }
  function pick(){kind.value=bindings.get(op.value)?.get(node.value)??'';kind.disabled=!node.value;}
  function showOp(){
    const chosen=pack.operations.find(o=>o.id===op.value),chapter=pack.chapters.find(c=>c.id===chosen?.chapter);
    choices(node,(chapter?.nodes??[]).filter(n=>n.op==='defeat').map(n=>[n.id,n.label+' · '+n.id]),node.value);
    pick();
  }
  op.onchange=()=>guarded(()=>{load();showOp();});node.onchange=()=>guarded(()=>{load();pick();});
  kind.onchange=()=>guarded(()=>{
    if(revision!==getRevision())throw Error('Campaign changed. Reopen encounter actors for the revised draft.');
    if(node.value&&ENCOUNTER_KINDS.includes(kind.value))bindings.get(op.value).set(node.value,kind.value);
    else bindings.get(op.value)?.delete(node.value);
  });
  details.ontoggle=()=>{if(details.open)guarded(load);};details.id='encounter-editor';
  button(body,'Read validated campaign','encounter-open',()=>guarded(load));
  button(body,'Export encounter actors','encounter-export',()=>guarded(()=>{
    load();
    const operations=pack.operations.map(o=>({id:o.id,encounters:[...bindings.get(o.id)].map(([node,kind])=>({node,kind}))}));
    const result=serializeEncounterBindings({format:ENCOUNTER_FORMAT,campaign:pack.id,operations},pack);
    download(pack.id+'-encounters.json',result);status('Exported validated encounter actors.');
  }));
  function previewStart(){
    load();return startEncounterPreview(pack,op.value,bindings.get(op.value),getFaction());
  }
  button(body,'Playtest selected assignment','encounter-play',()=>guarded(()=>preview(previewStart())));
  const recording=field(body,'Verify actor playtest recording','encounter-replay',{type:'file'});
  recording.accept='.json,application/json';
  recording.onchange=async()=>{
    const file=recording.files[0];recording.value='';if(!file)return;
    try{
      if(file.size>8*1024*1024)throw Error('Encounter replay exceeds file limit.');
      const start=getRevision(),chosen=op.value,source=await file.text();
      if(start!==getRevision()||chosen!==op.value)throw Error('The selected assignment changed.');
      const verified=verifyEncounterPreview(source,previewStart());preview(verified);
      status('Verified actor playtest · '+verified.state.tick+' ticks.');
    }catch(e){status(e.message,true);}
  };
  function install(raw){
    load();const parsed=admitEncounterBindings(raw,pack);
    bindings=new Map(parsed.operations.map(o=>[o.id,new Map(o.encounters.map(a=>[a.node,a.kind]))]));showOp();
  }
  const input=field(body,'Import encounter actors','encounter-import',{type:'file'});input.accept='.json,application/json';
  input.onchange=async()=>{
    const file=input.files[0];input.value='';if(!file)return;
    try{
      load();const current=pack,start=revision;
      if(file.size>ENCOUNTER_BYTES)throw Error('Encounter file exceeds byte limit.');
      const text=await file.text();if(start!==getRevision()||pack!==current)throw Error('Campaign changed during encounter import.');
      install(parseEncounterBindings(text,pack));status('Imported validated encounter actors.');
    }catch(e){status(e.message,true);}
  };
  return {install,clear(){pack=null;revision=-1;bindings.clear();choices(op,[]);choices(node,[]);kind.value='';kind.disabled=true;}};
}
