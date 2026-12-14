// SPDX-License-Identifier: Apache-2.0
// Preferences belong to this browser, never to a verified drive.
const store='seclusion.driver.v1';
export function preferences(){
  const controls=document.querySelectorAll('#settings select,#music,#fx');
  const settings={};
  let saved;
  try{saved=JSON.parse(localStorage.getItem(store));}catch{ /* Use defaults. */ }
  for(const field of controls){
    const value=saved?.[field.id];
    if(typeof value==='string' && (field.options
      ?Array.from(field.options).some(o=>o.value===value)
      :/^(100|[1-9]?\d)$/.test(value)))field.value=value;
    settings[field.id]=field.value;
    field.addEventListener('input',()=>{
      settings[field.id]=field.value;
      try{localStorage.setItem(store,JSON.stringify(settings));}
      catch{document.getElementById('preference-status').textContent='Settings apply to this session only.';}
    });
  }
  return settings;
}

export function browse(button,back){
  const panel=document.querySelector('dialog[open]');
  if(!panel)return;
  if(button===1)return back();
  const all=Array.from(panel.querySelectorAll('button:enabled,summary,select,input[type=range],a'))
    .filter(el=>el.getClientRects().length);
  const index=all.indexOf(document.activeElement),field=all[index];
  if(button===0 && field && !field.options)return field.click();
  const direction=button===12 || button===14?-1:1;
  if(button===14 || button===15){
    if(field?.options)field.selectedIndex=(field.selectedIndex+direction+field.length)%field.length;
    else if(field?.type==='range')field.stepUp(direction*5);
    else return;
    field.dispatchEvent(new Event('input'));
    return;
  }
  if(![12,13].includes(button) || !all.length)return;
  const next=all[index<0?0:(index+direction+all.length)%all.length];
  field?.classList.remove('pad-focus');
  next.focus();next.classList.add('pad-focus');
  next.addEventListener('blur',()=>next.classList.remove('pad-focus'),{once:true});
  next.scrollIntoView({block:'nearest'});
}
