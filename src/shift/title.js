// SPDX-License-Identifier: Apache-2.0
const params=new URL(location.href).searchParams;
if(params.has('genesis')||params.has('nightReturn')){
  document.querySelector('.opening').hidden=true;
}
window.addEventListener('pageshow',()=>{
  try{
    document.getElementById('resume-shift').hidden=localStorage.getItem('seclusion.shift.v1')===null;
  }catch{ /* Local storage is optional. The pause menu reports save failures. */ }
});

// Keep the original edition available for archived drives.
if(params.has('classic')){
  document.getElementById('drive').href='./shift/?classic';
  document.getElementById('cockpit-shift').href='./shift/?view=cockpit&classic';
}
