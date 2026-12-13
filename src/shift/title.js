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
