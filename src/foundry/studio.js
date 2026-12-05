// SPDX-License-Identifier: Apache-2.0
import {CAMPAIGN_BYTES,starterCampaign,serializeCampaign} from './campaign.js';
import {CampaignEditor,promoteCampaign,promotedCampaign,promotedIds} from './editor.js';
import {CampaignProgress,inspectHistoricalProgress,PROGRESS_BYTES,restoreCampaignProgress} from './campaign-run.js';
import {bindEncounterEditor} from './encounter-editor.js';
import {bindStoryEditor} from './story-editor.js';
import {mountSceneEditor} from './scene-editor.js';
import {bindChapterPlayer} from './chapter-player.js';

const $=id=>document.getElementById(id);
const editor=new CampaignEditor();
let tab='scene',readGeneration=0,progress=null,activeOperation=null,scenePanel=null,storyPanel=null;
function status(message,error=false){$('status').textContent=message;$('status').dataset.error=String(error);}
function failed(error){status(error.message,true);return false;}
function guard(fn){try{const result=fn();return result instanceof Promise?result.catch(failed):result;}catch(error){return failed(error);}}
function updateLibrary(){
  const old=$('library').value,ids=promotedIds(localStorage);
  $('library').replaceChildren(...ids.map(id=>new Option(id,id)));
  if(ids.includes(old))$('library').value=old;
  $('open-local').disabled=ids.length===0;
}
function dispatch(){
  const list=$('dispatch-list');list.replaceChildren();
  $('export-progress').disabled=!progress;
  if(!progress){$('campaign-state').textContent='';return;}
  $('campaign-state').textContent=progress.pack.title+' · '+progress.faction+' · '+progress.completed.length+' assignments complete · '+progress.credits+' CR'+(progress.ending?' · '+progress.ending:'');
  const pending=progress.pending;
  for(const op of progress.available){
    const item=document.createElement('article'),title=document.createElement('h3'),brief=document.createElement('p'),button=document.createElement('button');
    title.textContent=op.title+(op.optional?' · optional':'');
    const contact=progress.pack.characters.find(p=>p.id===op.contact),chapter=progress.pack.chapters.find(c=>c.id===op.chapter);
    const districts=chapter.city.districts.filter(d=>op.access.includes(d.id)).map(d=>d.name);
    brief.textContent=contact.name+' · '+contact.role+' · '+districts.join(', ')+' — '+op.briefing;
    const resume=pending?.operation===op.id;
    button.disabled=Boolean(pending&&!resume);
    button.textContent=resume?'Resume saved assignment':'Start assignment';button.dataset.operation=op.id;
    button.onclick=()=>guard(async()=>{
      const session=progress,generation=readGeneration;
      if(resume)player.restore(JSON.stringify(pending.replay),chapter);
      else {const run=await session.start(op.id);if(progress!==session||generation!==readGeneration)return;player.openRun(run);}
      activeOperation=op.id;
    });item.append(title,brief,button);
    if(resume){
      const abandon=document.createElement('button');abandon.textContent='Abandon saved assignment';
      abandon.onclick=()=>guard(async()=>{
        if(!confirm('Discard the saved checkpoint for '+op.title+' and return to dispatch?'))return;
        const session=progress;session.abandon(op.id);player.stop();activeOperation=null;dispatch();
        await session.save(localStorage);status('Checkpoint discarded. Choose an assignment.');
      });item.append(abandon);
    }
    list.append(item);
  }
}
function refresh(){
  $('pack-title').textContent=editor.draft.title;
  $('chapters').replaceChildren(...editor.draft.chapters.map(c=>new Option(c.title,c.id)));$('chapters').value=editor.chapter.id;
  $('undo').disabled=!editor.canUndo;$('redo').disabled=!editor.canRedo;
  $('history').textContent=editor.history.undo+' undo · '+editor.history.redo+' redo';
  if(tab==='scene')scenePanel?.refresh();if(tab==='mission')storyPanel?.mission();if(tab==='campaign')storyPanel?.campaign();
}
function selectTab(next){
  if(next!==tab)readGeneration++;
  if(tab==='play'&&next!==tab){player.stop();activeOperation=null;}
  tab=next;
  document.querySelectorAll('.studio-pane').forEach(p=>p.hidden=p.id!==tab);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
  $('chapter-bar').hidden=tab==='play';
  refresh();if(tab==='play')dispatch();
}
function abandonPlay(){player.stop();activeOperation=null;progress=null;readGeneration++;}
function download(name,text){
  const url=URL.createObjectURL(text instanceof Blob?text:new Blob([text],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function changeHistory(action,message){
  guard(()=>{if(action()){abandonPlay();refresh();status(message);}});
}
function loadFile(input,limit,read){
  input.onchange=async()=>{
    const version=++readGeneration,revision=editor.revision,file=input.files[0];input.value='';if(!file)return;
    try{
      if(file.size>limit)throw Error('File exceeds its byte budget.');
      const text=await file.text();
      if(version!==readGeneration||revision!==editor.revision)return;
      await read(text,file);
    }catch(error){if(version===readGeneration)status(error.message,true);}
  };
}
function samePromoted(){
  const current=editor.validate(),pack=promotedCampaign(localStorage,current.id);
  if(serializeCampaign(pack)!==serializeCampaign(current))throw Error('Promote the current revision under its own ID before playing it.');
  return pack;
}
const player=bindChapterPlayer($('chapter-player'),{
  onComplete:(state,run)=>guard(async()=>{
    if(!progress||!activeOperation){status('Chapter complete · '+state.credits+' local credits.');return;}
    const {operation}=progress.assignment(activeOperation);
    const session=progress;await session.complete(activeOperation,run.exportRun());if(progress!==session)return;activeOperation=null;dispatch();
    status(operation.debrief+' · '+state.credits+' CR');await session.save(localStorage);
  }),
  onSave:(text,run)=>guard(async()=>{
    if(!activeOperation||!progress){download(run.chapter.id+'-playtest.json',text??run.exportRun());status('Exported local playtest.');return;}
    const session=progress;await session.checkpoint(activeOperation,text);await session.save(localStorage);if(progress===session){dispatch();status('Verified assignment saved.');}
  })
});
scenePanel=mountSceneEditor($('scene-editor'),{getChapter:()=>editor.chapter,getSelection:()=>editor.selection,
  onDistrictChange:(label,modify)=>{const id=editor.chapter.id;editor.edit(d=>modify(d.chapters.find(c=>c.id===id),d.operations));refresh();status(label);},
  onSelect:selection=>{editor.select(selection);scenePanel?.refresh();},
  onChange:(label,modify)=>{editor.editChapter(modify);refresh();status(label);}
});
const encounterPanel=bindEncounterEditor($('campaign'),{getRevision:()=>editor.revision,getCampaign:()=>editor.validate(),download,status,
  getFaction:()=>$('faction').value,preview:run=>{activeOperation=null;selectTab('play');player.openRun(run);status('Local actor playtest. Save progress to export the verified recording.');}});
storyPanel=bindStoryEditor({editor,refresh,guard});
for(const t of document.querySelectorAll('[data-tab]'))t.onclick=()=>selectTab(t.dataset.tab);
$('chapters').onchange=()=>guard(()=>{editor.selectChapter($('chapters').value);refresh();});
$('undo').onclick=()=>changeHistory(()=>editor.undo(),'Edit undone.');
$('redo').onclick=()=>changeHistory(()=>editor.redo(),'Edit restored.');
$('revert').onclick=()=>guard(()=>{editor.revert();abandonPlay();refresh();status('Restored last accepted draft.');});
$('new-pack').onclick=()=>guard(()=>{editor.import(serializeCampaign(starterCampaign()));encounterPanel.clear();abandonPlay();selectTab('campaign');status('New campaign draft. Undo restores the previous draft.');});
$('validate').onclick=()=>guard(()=>{const p=editor.validate();status('Validated '+p.title+' · '+p.chapters.length+' chapters · '+p.operations.length+' operations.');});
$('export-pack').onclick=()=>guard(()=>{download(editor.draft.id+'.json',editor.export());status('Exported validated campaign.');});
loadFile($('import-pack'),CAMPAIGN_BYTES,text=>{editor.import(text);encounterPanel.clear();abandonPlay();selectTab('scene');status('Imported and validated '+editor.draft.title+'.');});
$('promote').onclick=()=>guard(()=>{promoteCampaign(localStorage,editor.validate());updateLibrary();status('Promoted to the local custom campaign library.');});
$('open-local').onclick=()=>guard(()=>{editor.import(serializeCampaign(promotedCampaign(localStorage,$('library').value)));encounterPanel.clear();abandonPlay();selectTab('campaign');status('Opened local campaign.');});
$('test-chapter').onclick=()=>guard(()=>{const p=editor.validate();activeOperation=null;player.start(p.chapters.find(c=>c.id===editor.chapter.id),$('faction').value);status('Chapter preview. Return to editor to revise this draft.');});
$('back-editor').onclick=()=>selectTab('scene');
$('start-campaign').onclick=()=>guard(()=>{const candidate=new CampaignProgress(samePromoted(),$('faction').value);abandonPlay();progress=candidate;dispatch();status('Select an available assignment.');});
$('resume-campaign').onclick=()=>guard(async()=>{const generation=readGeneration,candidate=await CampaignProgress.load(localStorage,samePromoted(),$('faction').value);if(generation!==readGeneration)return;abandonPlay();progress=candidate;dispatch();status('Verified saved campaign.');});
$('export-progress').onclick=()=>guard(()=>download(progress.pack.id+'-progress.json',progress.export()));
loadFile($('import-progress'),PROGRESS_BYTES,async(text,file)=>{
  const generation=readGeneration;
  let candidate;
  try{candidate=await restoreCampaignProgress(text,samePromoted(),$('faction').value);}
  catch(error){
    if(generation!==readGeneration)return;
    const archive=inspectHistoricalProgress(text);
    if(!archive)throw error;
    showArchive(archive,file);return;
  }
  if(generation!==readGeneration)return;
  abandonPlay();progress=candidate;dispatch();status('Verified imported custom campaign.');
});
function showArchive(archive,original){
  $('archive-summary').textContent=archive.title+' · '+archive.faction+' · '+archive.completed.length+
    ' assignments complete · '+archive.credits+' historical CR';
  const lines=archive.completed.map(row=>row.title+' · completed at tick '+row.tick+' · '+row.credits+' CR');
  if(archive.pending)lines.push(archive.pending.title+' · saved at tick '+archive.pending.tick);
  $('archive-assignments').replaceChildren(...lines.map(line=>{
    const item=document.createElement('li');item.textContent=line;return item;
  }));
  $('export-archive').onclick=()=>download(original.name||archive.id+'-v2-progress.json',original);
  $('progress-archive').hidden=false;
  status('Opened verified historical campaign progress for read-only inspection.');
}
$('close-archive').onclick=()=>{
  $('progress-archive').hidden=true;$('archive-summary').textContent='';
  $('archive-assignments').replaceChildren();$('export-archive').onclick=null;
};
window.addEventListener('pagehide',e=>{if(!e.persisted){readGeneration++;scenePanel.dispose();player.dispose();}});
guard(updateLibrary);refresh();status('Edit the scene or mission graph, then validate your draft.');

if(location.hash==='#long-night')guard(async()=>{
  const generation=readGeneration,revision=editor.revision;
  const {officialContent}=await import('../long-night/content.js');
  const {pack,descriptors}=await officialContent();
  if(generation!==readGeneration||revision!==editor.revision)return;
  editor.import(serializeCampaign(pack));encounterPanel.clear();
  encounterPanel.install({format:'seclusion.encounter-bindings.v1',campaign:pack.id,
    operations:pack.operations.map(o=>({id:o.id,encounters:descriptors[o.id]}))});
  abandonPlay();selectTab('campaign');status('Opened Long Night and its encounter actors as a custom draft. Export a copy to keep your changes.');
});
