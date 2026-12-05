// SPDX-License-Identifier: Apache-2.0
import {SITE_KINDS,makeSite,CHAPTER_LIMITS,caption,identifier} from './chapter-data.js';
import {FINISHES,finishSwatches} from './material-finishes.js';
import {LIMITS} from './pack.js';
import {bindSceneViewport,rows,collections} from './scene-viewport.js';
import {bindDistrictEditor} from './district-editor.js';
import {bindSceneAssets} from './scene-assets.js';
import {element,field,button,distinctId,sceneIds} from './scene-controls.js';

const collectionTitles={'city.roads':'Roads','city.buildings':'Buildings','city.markers':'City markers',sites:'Chapter sites',placements:'Placed assets',assets:'Library'};
const listKeys=[...collections,'assets'];
const siteTools=SITE_KINDS.map(k=>['site/'+k,'Site · '+k]);
const quotas={'city.roads':LIMITS.roads,'city.buildings':LIMITS.buildings,'city.markers':LIMITS.markers,sites:CHAPTER_LIMITS.sites,placements:CHAPTER_LIMITS.placements,assets:CHAPTER_LIMITS.assets};
export function mountSceneEditor(host,{getChapter,onChange,onSelect,getSelection,onDistrictChange}){
  host.classList.add('scene-studio');
  host.innerHTML='<div class="scene-section-head"><h2>Scene editor</h2><output id="scene-readout"></output></div>'+
    '<div class="scene-layout"><section class="scene-pane"><div id="scene-toolbar" class="scene-bar"></div>'+
    '<div class="scene-stage"><canvas id="scene-canvas" tabindex="0" aria-label="District plan. Select and drag an object or choose a placement cell."></canvas>'+
    '<canvas id="scene-perspective" tabindex="0" hidden aria-label="3D district. Drag to orbit, scroll to zoom or use arrow keys."></canvas></div>'+
    '<div id="scene-layers" class="scene-layers" role="group" aria-label="Scene layers"></div><div class="scene-caption"><span id="scene-guidance"></span><output id="scene-cursor-status"></output></div>'+
    '<details open><summary>Build and place</summary><div id="scene-tools" class="scene-fields"></div></details>'+
    '</section><section class="scene-pane scene-side"><h3>Scene objects</h3><label for="scene-objects">Select by identifier</label>'+
    '<select id="scene-objects"></select><div id="scene-inspector"></div></section></div>'+
    '<details class="scene-library" open><summary>Prefab library and test bench</summary><div id="scene-library-body"></div></details>'+
    '<output id="scene-message" role="status"></output>';
  const $=id=>host.querySelector('#'+id),abort=new AbortController(),on=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
  let disposed=false,viewMode='plan',cursor={x:0,z:0},assets,viewport;
  const notify=text=>{$('scene-message').textContent=text;};
  function selected(doc=getChapter(),s=getSelection()){return s&&listKeys.includes(s.collection)?rows(doc,s.collection).find(o=>o.id===s.id):null;}
  function select(s){
    onSelect(s);refresh();
  }
  function change(label,callback,next){
    try{
      onChange(label,callback);
      if(next)onSelect(next);
      refresh();notify(label);return true;
    }catch(e){notify(e.message);return false;}
  }
  const toolbar=$('scene-toolbar');
  const view=field(toolbar,'View','scene-view',{options:[['plan','District plan'],['space','3D perspective']]});
  const snap=field(toolbar,'Snap','scene-snap',{options:[['1','1 cell'],['2','2 cells'],['4','4 cells']]});
  const fit=button(toolbar,'Fit view','scene-fit',()=>viewport.fit());fit.hidden=true;
  function instructions(){$('scene-guidance').textContent=viewMode==='plan'?'Click to place the cursor. Drag an object to move it.':'Drag to orbit · scroll or +/− to zoom · click to inspect';}
  on(view,'change',()=>{
    if(!viewport.setView(view.value))view.value=viewMode;
  });
  for(const [key,label] of [['routes','Routes'],['triggers','Site triggers'],['collision','Collision']]){
    const node=element('label'),cb=element('input');cb.type='checkbox';cb.id='scene-layer-'+key;cb.checked=key!=='collision';
    node.append(cb,document.createTextNode(label));$('scene-layers').append(node);
    on(cb,'change',()=>viewport.setLayer(key,cb.checked));
  }
  const districtPanel=bindDistrictEditor($('scene-tools').closest('.scene-pane'),{getChapter,notify,
    apply:(label,operation)=>{
      if(onDistrictChange)onDistrictChange(label,operation);
      else onChange(label,chapter=>operation(chapter,[]));
      refresh();
    }});
  const toolHost=$('scene-tools');
  finishSwatches(toolHost.parentElement);
  const kind=field(toolHost,'Object type','scene-kind',{options:[['building','Building'],['road','Road segment'],['marker','City mission marker'],...siteTools]});
  const newId=field(toolHost,'New object ID (optional)','scene-new-object-id');
  const cursorX=field(toolHost,'Cursor X','scene-cursor-x',{type:'number',min:0,value:0,step:1});
  const cursorZ=field(toolHost,'Cursor Z','scene-cursor-z',{type:'number',min:0,value:0,step:1});
  function setCursor(at){
    cursor=at;cursorX.value=at.x;cursorZ.value=at.z;
    $('scene-cursor-status').textContent='Cell '+at.x+', '+at.z;
  }
  function readCursor(){
    const grid=getChapter().city.grid,x=cursorX.valueAsNumber,z=cursorZ.valueAsNumber,step=Number(snap.value);
    if(!Number.isInteger(x)||!Number.isInteger(z)||x<0||x>=grid.width||z<0||z>=grid.height)throw Error('Choose a cell inside the district grid.');
    const at={x:Math.min(grid.width-1,Math.round(x/step)*step),z:Math.min(grid.height-1,Math.round(z/step)*step)};
    setCursor(at);return at;
  }
  for(const el of [cursorX,cursorZ])on(el,'change',()=>{try{viewport.setCursor(readCursor());}catch(e){notify(e.message);}});
  function district(doc,at){
    const d=doc.city.districts.find(d=>at.x>=d.x&&at.x<d.x+d.w&&at.z>=d.z&&at.z<d.z+d.h);
    if(!d)throw Error('Cell is outside every city district');return d.id;
  }
  function add(doc,collection,obj){
    const items=rows(doc,collection);if(items.length>=quotas[collection])throw Error(collectionTitles[collection]+' limit reached');items.push(obj);
  }
  button(toolHost,'Create at cursor','scene-create',()=>{
    try{
      const value=kind.value,at=readCursor(),site=value.startsWith('site/'),type=site?value.slice(5):value,
        collection=site?'sites':({building:'city.buildings',road:'city.roads',marker:'city.markers'})[value],id=newId.value.trim()||distinctId(getChapter(),type);
      change('Create '+id,doc=>{
        identifier(id);if(sceneIds(doc).has(id))throw Error('Identifier already in use: '+id);
        let obj;
        if(site)obj=makeSite(type,id,at.x,at.z);
        else {obj={id,...at,district:district(doc,at)};
          if(value!=='marker')Object.assign(obj,{w:1,h:1});
          if(value==='building')Object.assign(obj,{height:4,material:'steel'});
        }
        add(doc,collection,obj);
      },{collection,id});
    }catch(e){notify(e.message);}
  });
  function applyPosition(doc,s,delta){
    const row=selected(doc,s);if(!row)throw Error('Object no longer in scene');
    const next={...row,...delta},grid=doc.city.grid;
    if(!Number.isInteger(next.x)||!Number.isInteger(next.z)||next.x<0||next.z<0||next.x+(next.w??1)>grid.width||next.z+(next.h??1)>grid.height)throw Error('Footprint exceeds district grid.');
    Object.assign(row,delta);if('district' in row)row.district=district(doc,row);
  }
  viewport=bindSceneViewport($('scene-canvas'),$('scene-perspective'),{
    getChapter,getSelection,getSnap:()=>Number(snap.value),onError:notify,onCell:setCursor,onPick:select,
    onViewChange:mode=>{view.value=viewMode=mode;fit.hidden=mode==='plan';instructions();},
    onMove:(s,at)=>change('Move '+s.id,doc=>applyPosition(doc,s,at),s),
  });
  assets=bindSceneAssets($('scene-library-body'),{getChapter,getSelection,getCursor:readCursor,select,change,notify});
  const objects=$('scene-objects');
  on(objects,'change',()=>{const [collection,id]=objects.value.split('/');if(id)select({collection,id});});
  function inspect(){
    const doc=getChapter(),s=getSelection(),a=selected(doc,s),box=$('scene-inspector');box.replaceChildren();
    if(!a){box.append(element('p','Select an object in the plan or list.'));return;}
    box.append(element('h4',a.label??a.id),element('p',collectionTitles[s.collection]+' · '+a.id));
    const form=element('div');form.className='scene-fields';box.append(form);
    const fields={};
    const numeric=(key,id,label,min,max)=>{fields[key]=field(form,label,id,{type:'number',min,max,step:1,value:a[key]});};
    const grid=doc.city.grid;
    if('label' in a)fields.label=field(form,'Display name','scene-label',{value:a.label});
    if('x' in a){numeric('x','scene-x','X cell',0,grid.width-1);numeric('z','scene-z','Z cell',0,grid.height-1);}
    if('w' in a){numeric('w','scene-width','Width (cells)',1,grid.width);numeric('h','scene-depth','Depth (cells)',1,grid.height);}
    if('height' in a)numeric('height','scene-height','Height (m)',2,40);
    if('material' in a)fields.material=field(form,'Material','scene-material',{options:FINISHES,value:a.material});
    if(s.collection==='sites'){
      fields.kind=field(form,'Site role','scene-site-kind',{options:SITE_KINDS,value:a.kind});
      numeric('altitude','scene-altitude','Altitude (m)',0,30);fields.altitude.disabled=a.kind!=='waypoint';
      fields.kind.onchange=()=>{fields.altitude.disabled=fields.kind.value!=='waypoint';fields.altitude.value=fields.kind.value==='waypoint'?(a.altitude||8):0;};
    }
    if('asset' in a){fields.asset=field(form,'Prefab','scene-instance-asset',{options:doc.assets.map(v=>[v.id,v.label+' · '+v.id]),value:a.asset});
      fields.turn=field(form,'Rotation','scene-turn',{options:[['0','0°'],['1','90°'],['2','180°'],['3','270°']],value:String(a.turn)});}
    const actions=element('div');actions.className='scene-actions';box.append(actions);
    button(actions,'Apply properties','scene-apply',()=>change('Edit '+a.id,d=>{
      const delta={};
      for(const [name,input] of Object.entries(fields)){
        if(input.type==='number'){
          if(!input.checkValidity()||!Number.isInteger(input.valueAsNumber))throw Error('Invalid '+name);
          delta[name]=input.valueAsNumber;
        }else delta[name]=name==='turn'?Number(input.value):name==='label'?caption(input.value):input.value;
      }
      if(s.collection==='sites'&&delta.kind==='waypoint'&&delta.altitude<3)throw Error('Air waypoint requires altitude 3–30 m.');
      if('x' in a)applyPosition(d,s,delta);else Object.assign(selected(d,s),delta);
    }));
    if('turn' in a||'w' in a)button(actions,'Rotate 90°','scene-rotate',()=>change('Rotate '+a.id,d=>{
      applyPosition(d,s,'turn' in a?{turn:(a.turn+1)%4}:{w:a.h,h:a.w});
    }));
    button(actions,'Duplicate','scene-duplicate',()=>{
      const id=distinctId(doc,a.id);
      change('Duplicate '+a.id,d=>{const copy=structuredClone(a);copy.id=id;add(d,s.collection,copy);},{collection:s.collection,id});
    });
    button(actions,'Delete','scene-delete',()=>change('Delete '+a.id,d=>{
      const group=rows(d,s.collection),index=group.findIndex(o=>o.id===s.id);if(index<0)throw Error('Object no longer in scene');
      group.splice(index,1);
    },null)&&select(null));
    if(s.collection==='placements')button(actions,'Edit source prefab','scene-inspect-asset',()=>select({collection:'assets',id:a.asset}));
    if(s.collection==='assets')button(actions,'Open prefab controls','scene-focus-asset',()=>{
      const library=$('scene-library-body').parentElement;library.open=true;library.scrollIntoView({block:'nearest'});$('scene-assets').focus();
    });
  }
  let renderedDoc=null,renderedSelection='';
  function refresh(){
    if(disposed)return;
    const doc=getChapter(),s=getSelection(),key=s?s.collection+'/'+s.id:'';
    if(doc!==renderedDoc||key!==renderedSelection){
      const options=[];for(const collection of listKeys){
        const group=element('optgroup');group.label=collectionTitles[collection];
        for(const o of rows(doc,collection)){const id=collection+'/'+o.id;group.append(new Option(o.label?o.label+' · '+o.id:o.id,id));}
        if(group.children.length)options.push(group);
      }
      objects.replaceChildren(new Option('Choose a scene object',''),...options);objects.value=key;
      cursorX.max=doc.city.grid.width-1;cursorZ.max=doc.city.grid.height-1;
      setCursor({x:Math.min(cursor.x,doc.city.grid.width-1),z:Math.min(cursor.z,doc.city.grid.height-1)});
      $('scene-readout').textContent=doc.city.title+' · '+doc.city.grid.width+' × '+doc.city.grid.height+' cells · 2 m grid';
      const focused=host.contains(document.activeElement)?document.activeElement:null;
      renderedDoc=doc;renderedSelection=key;inspect();assets.refresh();
      if(focused?.id&&!focused.isConnected)$(focused.id)?.focus({preventScroll:true});
    }
    districtPanel.refresh();viewport.refresh();
  }
  setCursor(cursor);instructions();refresh();
  return {refresh,dispose(){disposed=true;abort.abort();viewport.dispose();assets.dispose();host.replaceChildren();}};
}
