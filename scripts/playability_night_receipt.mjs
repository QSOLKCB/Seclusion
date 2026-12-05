// SPDX-License-Identifier: Apache-2.0
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(typeof Bun==='undefined'||Bun.version!=='1.4.5')throw Error('Pinned Bun 1.4.5 required');
const arg=Bun.argv.indexOf('--out');
if(arg<0||!Bun.argv[arg+1])throw Error('Use --out NEW_DIRECTORY');
const packageArg=Bun.argv.indexOf('--package'),root=packageArg<0?new URL('../',import.meta.url):pathToFileURL(resolve(Bun.argv[packageArg+1])+'/');
const {Seclusion}=await import(new URL('src/city/state.js',root));
const {encodeSave}=await import(new URL('src/city/save.js',root));
const {endingSources}=await import(new URL('src/lab/long-night-sources.js',root));
const {openLongNight,restoreLongNight}=await import(new URL('src/long-night/campaign.js',root));
const {finishPlayableNightOperation}=await import(new URL('src/lab/playable-night-route.js',root));
const out=resolve(Bun.argv[arg+1]);mkdirSync(out,{recursive:false});
const sha=text=>new Bun.CryptoHasher('sha256').update(text).digest('hex');
const report={format:'seclusion.playable-night-route.v1',status:'running',runtime:{bun:Bun.version,engine:'JavaScriptCore'},routes:[]};
const write=()=>writeFileSync(resolve(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');
write();
try{
 for(const faction of ['guild','circuit']){
  const source=encodeSave(Seclusion.continuePlayability(endingSources(faction)[4])),night=await openLongNight(source),operations=[];
  while(night.available.length){
   const op=night.available[0];
   while(!night.quoteStart(op.id).ok){
    if(night.quote('provision',op.id).ok)await night.service('provision',op.id);
    else if(night.quote('ammo').ok)await night.service('ammo');
    else throw Error(night.quoteStart(op.id).reason);
   }
   if(night.state.health<75&&night.quote('medical').ok)await night.service('medical');
   const run=await night.start(op.id);finishPlayableNightOperation(run,faction);
   operations.push({id:op.id,ticks:run.state.tick,simulatedSeconds:run.state.tick/60});await night.advance();
  }
  const text=await night.export();if(await (await restoreLongNight(text)).export()!==text)throw Error('Replay mismatch');
  writeFileSync(resolve(out,faction+'.json'),text);
  report.routes.push({faction,operations,ticks:operations.reduce((n,o)=>n+o.ticks,0),sha256:sha(text)});write();
 }
 report.status='passed';
}catch(e){report.status='failed';report.error=e.message;throw e;}finally{write();}
console.log(JSON.stringify(report));
