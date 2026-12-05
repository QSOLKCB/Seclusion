// SPDX-License-Identifier: Apache-2.0
// Shared presentation input only: admitted commands still belong to Input.
export function bindPointerInput({canvas,input,active,pause,report,document:doc=globalThis.document,window:win=globalThis.window}){
 const abort=new AbortController(),on=(target,name,fn,options={})=>target.addEventListener(name,fn,{...options,signal:abort.signal});
 let locked=false,epoch=0,request=null;
 function acquire(){
  if(!active()||locked||request)return;
  if(!canvas.requestPointerLock){report('Mouse look unavailable. Use keyboard, controller or touch.');return;}
  const ticket={epoch};request=ticket;
  try{
   const result=canvas.requestPointerLock();
   // Older browsers signal completion exclusively through pointerlock events.
   result?.catch(()=>{if(request===ticket){request=null;if(epoch===ticket.epoch)report('Mouse look denied. Click the view to retry.');}});
  }catch(error){request=null;report('Mouse look unavailable: '+error.message);}
 }
 on(doc,'pointerlockchange',()=>{
  const now=doc.pointerLockElement===canvas;
  if(now){
   if(!active()||request?.epoch!==epoch){request=null;doc.exitPointerLock();return;}
   request=null;locked=true;canvas.dataset.captured='true';
  }else if(locked){locked=false;canvas.dataset.captured='false';if(active())pause();}
 });
 on(doc,'pointerlockerror',()=>{const current=request?.epoch===epoch;request=null;if(current)report('Mouse look denied. Click the view to retry.');});
 on(doc,'mousemove',e=>{if(active()&&locked&&doc.pointerLockElement===canvas)input.mouse(e.movementX,e.movementY);});
 on(canvas,'contextmenu',e=>e.preventDefault());
 // Individual mouse edges preserve chorded buttons and quick clicks. The
 // uncaptured acquisition click deliberately never enters the fire queue.
 on(win,'mousedown',e=>{
  if(!active()||e.sourceCapabilities?.firesTouchEvents)return;
  if(!locked||doc.pointerLockElement!==canvas){
   if(e.target===canvas&&e.button===0&&!input.profile.touch)acquire();return;
  }
  if(e.button===0||e.button===2){input.mouseButton(e.button,true);e.preventDefault();}
 },{capture:true});
 on(win,'mouseup',e=>input.mouseButton(e.button,false),{capture:true});
 on(win,'pointercancel',e=>{if(e.pointerType==='mouse')input.cancelMouse();});
 function reset(){
  epoch++;locked=false;canvas.dataset.captured='false';input.cancelMouse();
  if(doc.pointerLockElement===canvas)doc.exitPointerLock?.();
 }
 return {acquire,reset,dispose(){reset();abort.abort();}};
}
