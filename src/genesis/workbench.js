// SPDX-License-Identifier: Apache-2.0
import {generateCity,admitCitySpec,GENERATOR} from './generator.js';
import {Seclusion,GENESIS_RULES} from '../city/state.js';
import {StreetView} from '../city/view.js';
import {drawGenesisMap} from './presentation.js';
const $=id=>document.getElementById(id);
let run,view,spec,preview=[0,128],generationMs=0,importToken=0;
const status=text=>{$('status').textContent=text;};
function settings(){return admitCitySpec(Object.fromEntries(['seed','size','roadDensity','interiorDensity','theme','resourceDensity','encounterDensity','budget'].map(k=>[k,k==='theme'?$(k).value:Number($(k).value)]).concat([['districts',Number($('size').value)===1024?4:1],['edits',spec?.edits??[]]])));}
function fields(next){for(const [k,v] of Object.entries(next))if($(k))$(k).value=String(v);$('districts').value=next.districts;}
function draw(){
 if(!run)return;
 drawGenesisMap($('map'),run,{full:true,collision:$('collision').checked,routes:$('roads').checked});
 if($('roads').checked){const c=$('map').getContext('2d'),w=run.generatedWorld,scale=640/w.spec.size,x=p=>(p-w.bounds[0])*scale,z=p=>(w.bounds[3]-p)*scale;c.strokeStyle='#8ce5c1';c.lineWidth=1;for(const i of w.interiors)for(const room of i.rooms){c.beginPath();room.route.forEach((p,n)=>n?c.lineTo(x(p[0]),z(p[2])):c.moveTo(x(p[0]),z(p[2])));c.stroke();}}
 const s=run.state,altitude=Number($('altitude').value),yaw=Number($('heading').value)*Math.PI/180,pitch=-Number($('pitch').value)*Math.PI/180;
 // This camera record is presentation-only; the campaign is never stepped or edited.
 const camera={...s,position:preview,mode:'air',yaw,pitch,aircraft:{...s.aircraft,altitude},genesis:{...s.genesis,layer:'surface',elevation:0}};
 view?.draw(camera);
 $('preview-info').textContent='Preview at '+preview.map(x=>x.toFixed(1)).join(', ')+' · '+(view?.genesis?.metrics.visibleChunks??0)+' visible chunks';
}
function populateBox(){
 const box=run.generatedWorld.boxes.find(b=>b.id===$('box').value);if(!box)return;
 ['bx','by','bz'].forEach((id,i)=>$(id).value=box.center[i]);['bw','bh','bd'].forEach((id,i)=>$(id).value=box.size[i]);
 $('color').value='#'+box.color.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
}
function admit(next){
 const start=performance.now();generateCity(next);const candidate=new Seclusion(next.seed,GENESIS_RULES,undefined,next);generationMs=performance.now()-start;
 run=candidate;spec=next;fields(spec);view?.dispose();view=new StreetView($('perspective'),{geometry:run.world,generatedWorld:run.generatedWorld,freeCity:true});
 const a=run.generatedWorld.admission;
 $('report').textContent='ACCEPTED\n'+a.districtCount+' districts · '+a.interiorCount+' interiors · '+a.roomCount+' rooms\n'+a.boxCount+' boxes · '+a.siteCount+' sites\n'+a.physicalRoadEdges+' road, '+a.physicalFootEdges+' foot, '+a.physicalAirEdges+' air clearance witnesses\n'+(a.roadLength/1000).toFixed(2)+' km admitted road edges\n'+generationMs.toFixed(1)+' ms generation + campaign admission (this browser)';
 $('identity').textContent=run.generatedWorld.contentId;
 const selected=$('box').value;$('box').replaceChildren(...run.generatedWorld.boxes.map(b=>new Option(b.id,b.id)));if([...$('box').options].some(o=>o.value===selected))$('box').value=selected;
 populateBox();draw();status('World accepted. Play this city to explore it with the normal controls.');
}
function attempt(fn){try{fn();}catch(e){status('Rejected: '+e.message);}}
function mutate(fn){importToken++;attempt(fn);}
$('settings').onsubmit=e=>{e.preventDefault();mutate(()=>admit(settings()));};
$('size').onchange=()=>{$('districts').value=Number($('size').value)===1024?4:1;};
for(const id of ['heading','altitude','pitch','roads','collision'])$(id).oninput=()=>attempt(draw);
$('map').onclick=e=>{const r=$('map').getBoundingClientRect(),w=run.generatedWorld;preview=[w.bounds[0]+(e.clientX-r.left)/r.width*w.spec.size,w.bounds[3]-(e.clientY-r.top)/r.height*w.spec.size];attempt(draw);};
$('box').onchange=populateBox;
$('edit').onclick=()=>mutate(()=>{const c=$('color').value,color=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255),id=$('box').value;admit(admitCitySpec({...spec,edits:[...(spec.edits??[]).filter(e=>e.id!==id),{id,center:['bx','by','bz'].map(k=>Number($(k).value)),size:['bw','bh','bd'].map(k=>Number($(k).value)),color}]}));});
$('revert').onclick=()=>mutate(()=>admit(admitCitySpec({...spec,edits:(spec.edits??[]).filter(e=>e.id!==$('box').value)})));
$('export').onclick=()=>attempt(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'seclusion.genesis.spec.v1',generator:GENERATOR,spec},null,2)+'\n'],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='seclusion-city-'+spec.seed+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('import').onchange=async e=>{const token=++importToken,f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>32768)throw Error('World settings exceed 32 KiB');const text=await f.text();if(token!==importToken)return;const pack=JSON.parse(text);if(pack.format!=='seclusion.genesis.spec.v1'||pack.generator!==GENERATOR||Object.keys(pack).sort().join(',')!=='format,generator,spec')throw Error('Unsupported world settings');admit(admitCitySpec(pack.spec));}catch(error){if(token===importToken)status('Rejected: '+error.message);}};
$('playtest').onclick=()=>mutate(()=>{sessionStorage.setItem('seclusion.genesis.preview.v1',JSON.stringify(spec));location.assign('../?genesis=preview');});
new ResizeObserver(()=>attempt(draw)).observe($('perspective'));
window.addEventListener('pagehide',()=>view?.dispose());
$('perspective').addEventListener('webglcontextlost',e=>{e.preventDefault();view?.dispose();view=null;status('Graphics lost. Accepted world is retained.');});
$('perspective').addEventListener('webglcontextrestored',()=>attempt(()=>admit(spec)));
attempt(()=>admit(settings()));
