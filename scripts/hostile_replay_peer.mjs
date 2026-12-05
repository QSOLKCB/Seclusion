// SPDX-License-Identifier: Apache-2.0
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [siteArg,browserArg,outArg]=process.argv.slice(2);
if(!siteArg||!browserArg||!outArg)throw Error('Usage: bun scripts/hostile_replay_peer.mjs PACKAGE BROWSER NEW_RECEIPT.json');
assert.equal(Bun.version,'1.4.5');const site=resolve(siteArg),browser=resolve(browserArg),out=resolve(outArg);
if(existsSync(out))throw Error('Peer receipt already exists');
const hash=bytes=>new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
const files=JSON.parse(readFileSync(join(site,'PACKAGE-MANIFEST.json'),'utf8')).files;
for(const f of files)assert.equal(hash(readFileSync(join(site,f.path))),f.sha256,'Package byte mismatch '+f.path);
const {restoreRun}=await import(pathToFileURL(join(site,'src/city/state.js')).href),records=[];
for(const name of ['before-save.json','after-load.json']){
 const bytes=readFileSync(join(browser,name)),wire=bytes.toString(),start=performance.now(),run=restoreRun(wire),restoreMs=performance.now()-start;
 assert.equal(run.exportRun(),wire,name+' differs between Chromium and Bun');
 assert.equal(run.edition,'seclusion.hostile-city.v1');assert.equal(run.state.hostile.mission.completed,true);
 assert.equal(run.state.hostile.mission.stage,10);
 records.push({name,bytes:bytes.length,sha256:hash(bytes),rules:run.edition,tick:run.state.tick,world:run.state.genesis.contentId,mission:run.state.hostile.mission,kills:run.state.hostile.kills,restoreMs});
}
assert.equal(records[0].sha256,records[1].sha256,'Save/Continue changed the history');
const report={format:'seclusion.hostile-peer.v1',status:'pass',runtime:'Bun '+Bun.version,
 driverSha256:hash(readFileSync(import.meta.path)),
 packageManifestSha256:hash(readFileSync(join(site,'PACKAGE-MANIFEST.json'))),browserReceiptSha256:hash(readFileSync(join(browser,'manifest.json'))),records};
await Bun.write(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
