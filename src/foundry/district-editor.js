// SPDX-License-Identifier: Apache-2.0
import {admitPack,LIMITS} from './pack.js';
import {caption,identifier} from './chapter-data.js';
import {sceneIds,field,button,choices,element} from './scene-controls.js';

function requireNew(ids,id,existing){
  identifier(id);if(id!==existing&&ids.has(id))throw Error('Identifier already in use: '+id);
}
function unite(a,b){
  if(a.x===b.x&&a.w===b.w&&(a.z+a.h===b.z||b.z+b.h===a.z))return {x:a.x,z:Math.min(a.z,b.z),w:a.w,h:a.h+b.h};
  if(a.z===b.z&&a.h===b.h&&(a.x+a.w===b.x||b.x+b.w===a.x))return {x:Math.min(a.x,b.x),z:a.z,w:a.w+b.w,h:a.h};
  throw Error('The two districts must share one complete edge and form a rectangle.');
}
// Compute and validate the candidate city before publishing its new ownership
// or any operation access changes, including when called outside editor history.
export function editDistrict(chapter,operations,request){
  const city=structuredClone(chapter.city),ids=sceneIds(chapter),affected=operations.filter(op=>op.chapter===chapter.id);
  let rewrite=null;
  if(request.op==='city'){
    requireNew(ids,request.id,city.id);city.id=request.id;city.title=caption(request.name);
  }else{
    const d=city.districts.find(d=>d.id===request.district);if(!d)throw Error('Unknown district');
    switch(request.op){
      case 'rename':{
        requireNew(ids,request.id,d.id);d.name=caption(request.name);
        const old=d.id;d.id=request.id;rewrite=access=>access.map(id=>id===old?d.id:id);
        break;
      }
      case 'split':{
        if(city.districts.length>=LIMITS.districts)throw Error('District limit reached.');
        requireNew(ids,request.id);const name=caption(request.name),axis=request.axis,extent=axis==='x'?'w':'h',cut=request.cut;
        if(!['x','z'].includes(axis)||!Number.isInteger(cut)||cut<=d[axis]||cut>=d[axis]+d[extent])throw Error('Split line must fall inside the selected district.');
        const end=d[axis]+d[extent],next={...d,id:request.id,name,[axis]:cut,[extent]:end-cut};
        const crosses=e=>e.district===d.id&&e[axis]<cut&&e[axis]+e[extent]>cut;
        if(city.buildings.some(crosses))throw Error('Move or resize the building that crosses the split.');
        const crossed=city.roads.filter(crosses);
        if(city.roads.length+crossed.length>LIMITS.roads)throw Error('Split exceeds road segment limit.');
        ids.add(next.id);
        for(const road of crossed){
          let id,i=0;do{id=road.id.slice(0,28)+'-split-'+(++i);}while(ids.has(id));ids.add(id);
          const high={...road,id,[axis]:cut,[extent]:road[axis]+road[extent]-cut};
          road[extent]=cut-road[axis];city.roads.push(high);
        }
        d[extent]=cut-d[axis];city.districts.push(next);
        rewrite=access=>access.includes(d.id)?[...access,next.id]:access;break;
      }
      case 'join':{
        const other=city.districts.find(v=>v.id===request.other&&v!==d);if(!other)throw Error('Choose an adjacent district.');
        const merged=unite(d,other);
        if(affected.some(op=>op.access.includes(d.id)!==op.access.includes(other.id)))throw Error('District access differs between these partitions. Revise the assignment before joining.');
        Object.assign(d,merged);city.districts=city.districts.filter(v=>v!==other);
        rewrite=access=>access.filter(id=>id!==other.id);break;
      }
      default: throw Error('Unknown district edit.');
    }
    for(const key of ['buildings','roads','markers'])for(const e of city[key]){
      const owner=city.districts.find(r=>e.x>=r.x&&e.z>=r.z&&e.x+(e.w??1)<=r.x+r.w&&e.z+(e.h??1)<=r.z+r.h);
      if(!owner)throw Error('Entity crosses the new district boundary: '+e.id);
      e.district=owner.id;
    }
  }
  admitPack(city);
  chapter.city=city;
  if(rewrite)for(const op of affected)op.access=rewrite(op.access);
}
export function bindDistrictEditor(host,{getChapter,apply,notify}){
  const details=element('details'),summary=element('summary','District partitions');details.id='scene-district-editor';details.append(summary);host.append(details);
  const city=element('div');city.className='scene-fields';details.append(city);
  const cityId=field(city,'City ID','scene-city-id'),cityName=field(city,'City title','scene-city-title');
  button(city,'Apply city identity','scene-city-apply',()=>submit('Name city',{op:'city',id:cityId.value,name:cityName.value}));
  const owners=element('div');owners.className='scene-fields';details.append(owners);
  const list=field(owners,'District','scene-district',{options:[]}),id=field(owners,'District ID','scene-district-id'),name=field(owners,'District name','scene-district-name');
  button(owners,'Rename district','scene-district-rename',()=>submit('Rename district',{op:'rename',district:list.value,id:id.value,name:name.value},id.value));
  const split=element('fieldset');split.className='scene-fields';split.append(element('legend','Split district'));details.append(split);
  const axis=field(split,'Boundary axis','scene-split-axis',{options:[['x','X cell (vertical line)'],['z','Z cell (horizontal line)']]}),
    cut=field(split,'Boundary cell','scene-split-cell',{type:'number',step:1}),newId=field(split,'New district ID','scene-split-id'),newName=field(split,'New district name','scene-split-name');
  button(split,'Split at boundary','scene-split',()=>submit('Split district',{op:'split',district:list.value,axis:axis.value,cut:cut.valueAsNumber,id:newId.value,name:newName.value},newId.value));
  const join=element('div');join.className='scene-fields';details.append(join);
  const other=field(join,'Join district into selection','scene-join-other',{options:[]});
  const joinButton=button(join,'Join districts','scene-join',()=>submit('Join districts',{op:'join',district:list.value,other:other.value},list.value));
  const info=element('output');info.id='scene-district-bounds';details.append(info);
  let registered=null;
  function submit(label,req,selected){
    try{apply(label,(chapter,operations)=>editDistrict(chapter,operations,req));if(selected)list.value=selected;sync();notify(label);}
    catch(error){notify(error.message);}
  }
  function selection(){return getChapter().city.districts.find(d=>d.id===list.value);}
  function cutLimits(){const d=selection();if(!d)return;const k=axis.value,n=k==='x'?d.w:d.h;
    cut.min=d[k]+1;cut.max=d[k]+n-1;cut.value=d[k]+Math.floor(n/2);}
  function sync(){
    const d=selection();if(!d)return;id.value=d.id;name.value=d.name;
    info.textContent=d.name+' · X '+d.x+'–'+(d.x+d.w-1)+' · Z '+d.z+'–'+(d.z+d.h-1);
    choices(other,getChapter().city.districts.filter(s=>s.id!==d.id).map(s=>[s.id,s.name]));
    joinButton.disabled=!other.options.length;cutLimits();
  }
  list.onchange=sync;axis.onchange=cutLimits;
  return {refresh(){
    const current=getChapter().city;if(current===registered)return;registered=current;
    cityId.value=current.id;cityName.value=current.title;
    choices(list,current.districts.map(d=>[d.id,d.name+' · '+d.id]),list.value);sync();
  }};
}
