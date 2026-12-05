// SPDX-License-Identifier: Apache-2.0
export function element(tag,text){
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;
}
export function choices(select,items,current){
  select.replaceChildren(...items.map(item=>{
    const [value,label]=Array.isArray(item)?item:[item,item];return new Option(label,value);
  }));
  if(current!=null)select.value=current;
  if(select.selectedIndex<0&&select.options.length)select.selectedIndex=0;
}
export function field(host,label,id,{options,value,min,max,step,type='text'}={}){
  const wrap=element('label',label),node=element(options?'select':'input');
  node.id=id;wrap.htmlFor=id;
  if(options)choices(node,options,value);
  else {node.type=type;node.value=value??'';if(min!==undefined)node.min=min;if(max!==undefined)node.max=max;if(step!==undefined)node.step=step;}
  wrap.append(node);host.append(wrap);return node;
}
export function button(host,title,id,action){
  const node=element('button',title);node.type='button';node.id=id;node.addEventListener('click',action);host.append(node);return node;
}
export function sceneIds(chapter){
  return new Set(['city','city-instance',chapter.id,chapter.city.id,...[chapter.city.districts,chapter.city.buildings,chapter.city.roads,chapter.city.markers,
    chapter.sites,chapter.assets,chapter.placements,chapter.nodes].flat().map(row=>row.id)]);
}
export function distinctId(chapter,stem){
  const used=sceneIds(chapter);
  for(let i=1;i<=1000;i++){const candidate=stem.slice(0,34)+'-'+i;if(!used.has(candidate))return candidate;}
  throw Error('No available scene identifier');
}
