// SPDX-License-Identifier: Apache-2.0
import {CHAPTER_LIMITS,PROP_PRESETS,makeAsset,parseAsset,identifier} from './chapter-data.js';
import {MATERIALS} from './pack.js';
import * as machine from '../machines/domain.js';
import * as gear from '../armoury/equipment.js';
import {machineModel,drawMachinePreview} from '../machines/models.js';
import {bindPractice,COURSES} from '../machines/practice-ui.js';
import {RangeRun,verifyRange,targetCenter} from '../armoury/range.js';
import {element,field,button,choices,distinctId,sceneIds} from './scene-controls.js';

const presets=[...PROP_PRESETS.map(id=>['prop/'+id,'Interior · '+id]),...machine.FRAMES.map(f=>['machine/'+f.id,'Machine · '+f.title]),
  ...gear.FRAMES.map(id=>['equipment/'+id,'Equipment · '+gear.label(id)])];
const defaultEquipment=frame=>gear.loadout({format:gear.FORMAT,frame,mods:gear.SLOTS.map(slot=>gear.available(frame,slot)[0])});
export function bindSceneAssets(host,{getChapter,getSelection,getCursor,select,change,notify}){
  const listeners=new AbortController(),on=(node,type,fn)=>node.addEventListener(type,fn,{signal:listeners.signal});
  const form=element('div');form.className='scene-fields';host.append(form);
  const library=field(form,'Library asset','scene-assets',{options:[]});
  const preset=field(form,'Template','scene-preset',{options:presets});
  const name=field(form,'New asset ID (optional)','scene-new-asset-id');
  const bar=element('div');bar.className='scene-actions';host.append(bar);
  button(bar,'Create asset','scene-new-asset',()=>{
    const [kind,p]=preset.value.split('/'),id=name.value.trim()||distinctId(getChapter(),p);
    change('Create asset '+id,doc=>{
      identifier(id);if(sceneIds(doc).has(id))throw Error('Identifier already in use: '+id);
      if(doc.assets.length>=CHAPTER_LIMITS.assets)throw Error('Asset library is full');
      doc.assets.push(makeAsset(kind,id,p,kind==='equipment'?defaultEquipment(p):p));
    },{collection:'assets',id});
  });
  function chosen(){return getChapter().assets.find(a=>a.id===library.value);}
  const place=button(bar,'Place at cursor','scene-place-asset',()=>{
    const a=chosen();if(!a)return;const id=distinctId(getChapter(),'placed-'+a.id);
    change('Place '+a.label,doc=>{
      if(doc.placements.length>=CHAPTER_LIMITS.placements)throw Error('Placement limit reached');
      doc.placements.push({id,asset:a.id,...getCursor(),turn:0});
    },{collection:'placements',id});
  });
  on(library,'change',()=>{if(chosen())select({collection:'assets',id:library.value});});
  const edit=button(bar,'Edit selected asset','scene-edit-asset',()=>{if(chosen())select({collection:'assets',id:library.value});});
  const picker=field(host,'Import local asset','scene-import-asset',{type:'file'});picker.accept='.json,application/json';
  let disposed=false,serial=0;
  on(picker,'change',async()=>{
    const file=picker.files[0];picker.value='';if(!file)return;
    const generation=++serial,original=getChapter();
    try{
      if(file.size>CHAPTER_LIMITS.assetBytes)throw Error('Asset exceeds 16 KiB');
      const a=parseAsset(await file.text());
      if(disposed||serial!==generation)return;
      if(getChapter()!==original)throw Error('Draft changed during import. Choose the file again.');
      if(sceneIds(original).has(a.id))throw Error('Identifier already in use: '+a.id);
      change('Import asset '+a.id,doc=>{
        if(doc.assets.length>=CHAPTER_LIMITS.assets)throw Error('Asset library is full');
        doc.assets.push(structuredClone(a));
      },{collection:'assets',id:a.id});
    }catch(error){notify(error.message);}
  });
  const editor=element('div');editor.id='scene-asset-editor';host.append(editor);
  const tools=element('div');host.append(tools);const practice=bindPractice(tools);
  const returnBtn=tools.querySelector('[data-return]');returnBtn.textContent='Return to editor';
  let boxIndex=0,lastId='',range=null;
  const mutate=(asset,label,callback)=>change(label,doc=>{
    const row=doc.assets.find(r=>r.id===asset.id);if(!row)throw Error('Asset no longer in chapter');
    callback(row);parseAsset(JSON.stringify(row));
  });
  function propEditor(a){
    boxIndex=Math.max(0,Math.min(a.boxes.length-1,boxIndex));const b=a.boxes[boxIndex],parts=element('div');
    parts.className='scene-fields';editor.append(parts);
    const box=field(parts,'Geometry box','scene-box',{options:a.boxes.map((b,i)=>[String(i),(i+1)+' · '+b.material]),value:String(boxIndex)});
    box.onchange=()=>{boxIndex=Number(box.value);refresh();};
    const material=field(parts,'Material','scene-box-material',{options:Object.keys(MATERIALS),value:b.material});
    const labels=['X','Y','Z'],inputs={};
    for(const prop of ['center','size']){
      const wrap=element('fieldset'),legend=element('legend',prop==='center'?'Local center (m)':'Box size (m)');wrap.append(legend);wrap.className='scene-fields';editor.append(wrap);
      inputs[prop]=labels.map((label,i)=>field(wrap,label,'scene-box-'+prop+'-'+label.toLowerCase(),
        {type:'number',value:b[prop][i],min:prop==='size'?.01:-32,max:32,step:'any'}));
    }
    const actions=element('div');actions.className='scene-actions';editor.append(actions);
    button(actions,'Apply box','scene-box-apply',()=>mutate(a,'Refit '+a.id+' box '+(boxIndex+1),row=>{
      const values=k=>inputs[k].map(el=>el.valueAsNumber);
      row.boxes[boxIndex]={center:values('center'),size:values('size'),material:material.value};
    }));
    button(actions,'Add box','scene-box-add',()=>{const index=a.boxes.length;if(index>=CHAPTER_LIMITS.boxesPerAsset)return;
      boxIndex=index;mutate(a,'Add box to '+a.id,row=>row.boxes.push({center:[0,.5,0],size:[1,1,1],material:'steel'}));}).disabled=a.boxes.length>=CHAPTER_LIMITS.boxesPerAsset;
    button(actions,'Remove box','scene-box-remove',()=>mutate(a,'Remove box from '+a.id,row=>row.boxes.splice(boxIndex,1))).disabled=a.boxes.length<2;
  }
  function configEditor(a){
    const road=a.kind==='machine',b=a.build,form=element('div');form.className='scene-fields';editor.append(form);
    const frames=road?machine.FRAMES.map(f=>[f.id,f.title]):gear.FRAMES.map(f=>[f,gear.label(f)]);
    const frame=field(form,'Frame','scene-asset-frame',{options:frames,value:b.frame});
    frame.onchange=()=>mutate(a,'Choose '+frame.value+' frame',row=>{row.build=structuredClone(road?machine.defaultBuild(frame.value):defaultEquipment(frame.value));});
    const slots=road?machine.SLOTS:gear.SLOTS;
    slots.forEach((slot,i)=>{
      const input=field(form,slot[0].toUpperCase()+slot.slice(1),'scene-slot-'+slot,{options:road?machine.options(b.frame,slot):gear.available(b.frame,slot),value:road?b[slot]:b.mods[i]});
      input.onchange=()=>mutate(a,'Configure '+a.id+' '+slot,row=>{if(road)row.build[slot]=input.value;else row.build.mods[i]=input.value;});
    });
    const spec=road?machine.machineStats(b):gear.stats(b),stats=element('dl');stats.className='scene-stats';
    for(const [key,val] of Object.entries(spec)){stats.append(element('dt',key.replace(/[A-Z]/g,m=>' '+m.toLowerCase())),element('dd',String(Number(val.toFixed(3)))));}
    editor.append(stats);
    if(road){
      const canvas=element('canvas');canvas.width=396;canvas.height=160;canvas.className='scene-machine-preview';canvas.setAttribute('aria-label','Configured '+b.frame+' preview');editor.append(canvas);
      drawMachinePreview(canvas,machineModel(b),34);const kind=machine.FRAMES.find(f=>f.id===b.frame).kind;
      const test=field(editor,'Handling course','scene-bench-course',{options:COURSES.filter(c=>c.kind===kind).map(c=>[c.id,c.title])});
      button(editor,'Run handling test','scene-bench-start',()=>{try{practice.start(b,test.value,2096);}catch(e){notify(e.message);}});
    }else{
      const bench=element('div');bench.className='scene-bench';editor.append(bench);const message=element('output');
      message.id='scene-bench-score';message.setAttribute('aria-live','polite');
      const target=field(bench,'Calibration target','scene-bench-target',{options:['1','2','3','4']});
      const describe=()=>{if(!range)return;const s=range.scorecard;
        message.textContent=range.state.phase+' · '+s.hits+'/'+s.shots+' hits · '+s.accuracy+'% accuracy · '+s.remaining+' rounds · '+s.ticks+' ticks';};
      button(bench,'Start calibration','scene-bench-start',()=>{range=new RangeRun(b,2096,'calibration');describe();});
      button(bench,'Fire test pulse','scene-bench-fire',()=>{
        if(!range){notify('Start calibration first.');return;}
        if(range.state.phase!=='running'){describe();return;}
        const idle=[0,0,0,0,0,0,0,0,0,0],targetId=Number(target.value)-1;
        const aim=()=>{
          const s=range.state,[x,y,z]=targetCenter(range.targets[targetId],s.tick+1),
            azimuth=Math.atan2(-x,s.position[1]-z),pitch=Math.atan2(y-1.59,Math.hypot(x,s.position[1]-z));
          const units=n=>Math.max(-127,Math.min(127,Math.round(n/.004)));
          return [units(azimuth-s.yaw),units(pitch-s.pitch)];
        };
        for(let i=0;i<60&&range.state.phase==='running';i++){
          const [turn,look]=aim(),s=range.state,c=[...idle];c[2]=turn;c[3]=look;
          if(!s.weapon.mag)c[7]=1;else if(Math.abs(turn)<2&&Math.abs(look)<2&&!s.weapon.cooldown)c[6]=1;
          const shots=s.weapon.shots;range.step(c);if(range.state.weapon.shots>shots)break;
        }
        verifyRange(range.exportRun());describe();
      });
      bench.append(message);describe();
    }
  }
  function refresh(){
    const doc=getChapter(),sel=getSelection(),asset=sel?.collection==='assets'?doc.assets.find(a=>a.id===sel.id):null,
      ref=sel?.collection==='placements'?doc.placements.find(p=>p.id===sel.id)?.asset:null;
    choices(library,doc.assets.map(a=>[a.id,a.label+' · '+a.kind]),asset?.id??ref??library.value);
    place.disabled=edit.disabled=!doc.assets.length;editor.replaceChildren();
    if(!asset){lastId='';range=null;return;}
    const identity=asset.id+'/'+JSON.stringify(asset.build??null);
    if(lastId!==identity){range=null;boxIndex=0;lastId=identity;}
    editor.append(element('h4',asset.label),element('p',asset.id+' · '+doc.placements.filter(p=>p.asset===asset.id).length+' placed instances'));
    if(asset.kind==='prop')propEditor(asset);else configEditor(asset);
  }
  return {refresh,dispose(){disposed=true;serial++;listeners.abort();practice.dispose();host.replaceChildren();}};
}
