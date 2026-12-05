// SPDX-License-Identifier: Apache-2.0
import {GROUPS,makeOperation} from './campaign.js';
import {makeNode,NODE_OPS,starterChapter} from './chapter.js';

function element(tag,text){
  const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;
}
function button(parent,id,title,action){
  const b=element('button',title);b.type='button';b.id=id;b.onclick=action;parent.append(b);return b;
}
function field(parent,id,title,value,choices=null,multiline=false){
  const wrapper=element('label',title),control=element(choices?'select':multiline?'textarea':'input');
  control.id=id;
  if(choices)for(const entry of choices){
    const [key,text]=Array.isArray(entry)?entry:[entry,entry];
    control.append(new Option(text,key));
  }
  control.value=value??'';wrapper.append(control);parent.append(wrapper);if(multiline)wrapper.className='wide-field';
  return control;
}
const read=id=>document.getElementById(id).value.trim();
const split=text=>text.split(',').map(s=>s.trim()).filter(Boolean);
function panel(parent,title){
  const part=element('fieldset');part.append(element('legend',title));
  const grid=element('div');grid.className='property-grid';part.append(grid);parent.append(part);return grid;
}
function nextId(ids,prefix){
  let n=1;while(ids.includes(prefix+'-'+n))n++;return prefix+'-'+n;
}
function replace(list,row){
  const i=list.findIndex(x=>x.id===row.id);
  if(i===-1)list.push(row);else list[i]=row;
}
export function bindStoryEditor({editor,refresh,guard}){
  let focusNode=null,focusOperation=null,focusContact=null;
  const edit=change=>guard(()=>{editor.edit(change);refresh();});
  const chapterEdit=change=>guard(()=>{editor.editChapter(change);refresh();});
  function mission(){
    const host=document.getElementById('mission-editor');host.replaceChildren();
    const chapter=editor.chapter,nodes=chapter.nodes;
    const node=nodes.find(n=>n.id===focusNode)??nodes.find(n=>n.id===chapter.start)??nodes[0];focusNode=node?.id;
    const grid=element('div');grid.className='edit-grid';host.append(grid);
    const outline=element('div'),inspector=element('div');grid.append(outline,inspector);
    field(outline,'graph-start','First objective',chapter.start,nodes.map(n=>n.id));
    button(outline,'set-start','Set starting objective',()=>chapterEdit(c=>{c.start=read('graph-start');}));
    const list=element('ol');list.id='node-list';outline.append(list);
    for(const n of nodes){
      const li=element('li'),b=button(li,'select-node-'+n.id,n.label+' · '+n.op,()=>{focusNode=n.id;mission();});
      b.setAttribute('aria-current',String(n.id===node?.id));list.append(li);
      const edges=[n.next,n.guild,n.circuit,n.yes,n.no].filter(Boolean);if(edges.length)li.append(element('small',' → '+edges.join(' / ')));
    }
    const create=panel(outline,'New objective');
    field(create,'new-node-id','New ID',nextId(nodes.map(n=>n.id),'objective'));
    field(create,'new-node-op','Objective type','reach',NODE_OPS);
    button(create,'add-node','Add objective',()=>chapterEdit(c=>{
      const id=read('new-node-id');if(c.nodes.some(n=>n.id===id))throw Error('Choose a unique objective ID.');
      if(c.nodes.length>=64)throw Error('Objective quota reached.');
      c.nodes.push(makeNode(read('new-node-op'),id,c));focusNode=id;
    }));
    if(!node)return;
    const props=panel(inspector,'Objective · '+node.id);
    field(props,'node-label','Player instruction',node.label);
    const rows=nodes.map(n=>n.id),sites=chapter.sites.map(s=>[s.id,s.label+' · '+s.kind]);
    for(const key of ['site','next','mode','dialogue','item','hits','reward','faction','yes','no','guild','circuit']){
      if(!Object.hasOwn(node,key))continue;
      const values=key==='site'?sites:['next','yes','no','guild','circuit'].includes(key)?rows:key==='mode'?(node.op==='enter'?['road','air']:['ground','road','air']):key==='faction'?GROUPS:null;
      field(props,'node-'+key,{site:'Target site',next:'Next objective',mode:'Control mode',dialogue:'Contact dialogue',item:'Cargo ID',hits:'Required hits',reward:'Credit reward',faction:'Faction condition',yes:'When matched',no:'Otherwise',guild:'Guild choice',circuit:'Circuit choice'}[key],node[key],values,key==='dialogue');
    }
    button(inspector,'save-node','Apply objective',()=>chapterEdit(c=>{
      const updated={...node,label:read('node-label')};
      for(const k of Object.keys(node))if(!['id','op','label'].includes(k))updated[k]=['hits','reward'].includes(k)?Number(read('node-'+k)):read('node-'+k);
      replace(c.nodes,updated);
    }));
    button(inspector,'delete-node','Delete objective',()=>chapterEdit(c=>{c.nodes=c.nodes.filter(n=>n.id!==node.id);focusNode=null;}));
  }
  function campaign(){
    const pack=editor.draft,host=document.getElementById('campaign-editor');host.replaceChildren();
    const meta=panel(host,'Campaign identity');
    field(meta,'campaign-id','Campaign ID',pack.id);field(meta,'campaign-title','Title',pack.title);
    field(meta,'campaign-description','Synopsis',pack.description,null,true);
    button(meta,'save-meta','Apply campaign details',()=>edit(d=>{d.id=read('campaign-id');d.title=read('campaign-title');d.description=read('campaign-description');}));
    const ch=panel(host,'Chapter library');
    field(ch,'new-chapter-id','New chapter ID',nextId(pack.chapters.map(c=>c.id),'chapter'));
    field(ch,'new-chapter-title','Chapter title','New district');
    button(ch,'add-chapter','Create chapter from template',()=>guard(()=>{
      const id=read('new-chapter-id'),title=read('new-chapter-title');
      if(pack.chapters.some(c=>c.id===id))throw Error('Choose a unique chapter ID.');
      editor.edit(d=>{d.chapters.push({...structuredClone(starterChapter()),id,title});});editor.selectChapter(id);refresh();
    }));
    field(ch,'chapter-id','Open chapter ID',editor.chapter.id);
    field(ch,'chapter-title','Open chapter title',editor.chapter.title);
    button(ch,'rename-chapter','Apply chapter identity',()=>guard(()=>{
      const old=editor.chapter.id,updated=read('chapter-id'),title=read('chapter-title');
      if(!/^[a-z][a-z0-9-]{0,39}$/.test(updated)||old!==updated&&pack.chapters.some(c=>c.id===updated))throw Error('Choose a unique chapter identifier.');
      editor.edit(d=>{
        const chapter=d.chapters.find(c=>c.id===old);chapter.id=updated;chapter.title=title;
        for(const op of d.operations)if(op.chapter===old)op.chapter=updated;
      });
      editor.selectChapter(updated);refresh();
    }));
    const roster=panel(host,'Contacts');
    const person=pack.characters.find(p=>p.id===focusContact)??pack.characters[0];
    const choosePerson=field(roster,'contact-choice','Edit contact',person?.id,pack.characters.map(p=>[p.id,p.name]));
    choosePerson.onchange=()=>{focusContact=choosePerson.value;campaign();};
    field(roster,'contact-id','Contact ID',person?.id);field(roster,'contact-name','Name',person?.name);
    field(roster,'contact-role','Role',person?.role);field(roster,'contact-bio','Background',person?.bio,null,true);
    button(roster,'save-contact','Add or update contact',()=>edit(d=>{
      const id=read('contact-id');replace(d.characters,{id,name:read('contact-name'),role:read('contact-role'),bio:read('contact-bio')});focusContact=id;
    }));
    const draft=panel(host,'Operation schedule');
    const op=pack.operations.find(o=>o.id===focusOperation)??pack.operations[0];
    const selector=field(draft,'operation-choice','Edit scheduled operation',op?.id,pack.operations.map((o,i)=>[o.id,(i+1)+' · '+o.title]));
    selector.onchange=()=>{focusOperation=selector.value;campaign();};
    field(draft,'new-operation-id','New operation ID',nextId(pack.operations.map(o=>o.id),'operation'));
    button(draft,'add-operation','Schedule open chapter',()=>edit(d=>{
      const id=read('new-operation-id');if(d.operations.some(o=>o.id===id))throw Error('Choose a unique operation ID.');
      const op=makeOperation(id,editor.chapter,d.characters[0]?.id??'');op.endings={guild:'',circuit:''};
      d.operations.push(op);focusOperation=id;
    }));
    if(!op)return;
    const props=panel(host,'Operation · '+op.id);
    field(props,'op-title','Operation title',op.title);
    field(props,'op-chapter','Chapter',op.chapter,pack.chapters.map(c=>[c.id,c.title]));
    field(props,'op-contact','Briefing contact',op.contact,pack.characters.map(c=>[c.id,c.name]));
    field(props,'op-requires','Required operation IDs, comma separated',op.requires.join(', '));
    field(props,'op-access','District IDs, comma separated',op.access.join(', '));
    field(props,'op-factions','Eligible faction',op.factions.length===2?'both':op.factions[0],['both',...GROUPS]);
    field(props,'op-optional','Assignment',op.optional?'optional':'mandatory',['mandatory','optional']);
    field(props,'op-briefing','Briefing',op.briefing,null,true);field(props,'op-debrief','Debrief',op.debrief,null,true);
    for(const f of GROUPS)field(props,'op-ending-'+f,(f==='guild'?'Guild':'Circuit')+' ending text (final operation only)',op.endings[f],null,true);
    button(props,'save-operation','Apply operation',()=>edit(d=>{
      const factions=read('op-factions');
      replace(d.operations,{...op,title:read('op-title'),chapter:read('op-chapter'),contact:read('op-contact'),requires:split(read('op-requires')),
        access:split(read('op-access')),factions:factions==='both'?[...GROUPS]:[factions],optional:read('op-optional')==='optional',
        briefing:read('op-briefing'),debrief:read('op-debrief'),endings:{guild:read('op-ending-guild'),circuit:read('op-ending-circuit')}});
    }));
    for(const [delta,name] of [[-1,'earlier'],[1,'later']]){
      const index=pack.operations.indexOf(op),other=index+delta;
      button(props,'move-'+name,'Move '+name,()=>edit(d=>{[d.operations[other],d.operations[index]]=[d.operations[index],d.operations[other]];})).disabled=other<0||other>=pack.operations.length;
    }
    button(props,'delete-operation','Remove assignment',()=>edit(d=>{d.operations=d.operations.filter(o=>o.id!==op.id);focusOperation=null;}));
  }
  return {mission,campaign};
}
