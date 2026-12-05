// SPDX-License-Identifier: Apache-2.0
// Verify exported Chromium gameplay with the exact served package's authority.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

assert.equal(Bun.version,'1.4.5');
const [site,evidence,output,...extra]=process.argv.slice(2);
assert(site&&evidence&&output&&!extra.length,'Expected package directory, browser evidence directory and new receipt path');
const sha=value=>createHash('sha256').update(value).digest('hex');
const modulePath=resolve(site,'src/city/state.js');
const {restoreRun}=await import(modulePath);
const report={format:'seclusion.playability-peer.v1',runtime:'Bun '+Bun.version,revision:Bun.revision,
 package:resolve(site),browserEvidence:resolve(evidence),stateModuleSha256:sha(readFileSync(modulePath)),
 packageManifestSha256:sha(readFileSync(resolve(site,'PACKAGE-MANIFEST.json'))),
 browserReceiptSha256:sha(readFileSync(resolve(evidence,'manifest.json'))),checks:[]};
for(const name of ['before-save-replay.json','after-load-replay.json','detour-setup-replay.json','detour-observed-replay.json']){
 const text=readFileSync(resolve(evidence,name),'utf8');
 try{assert.equal(restoreRun(text).exportRun(),text);report.checks.push({name,sha256:sha(text),bytes:Buffer.byteLength(text),status:'pass'});}
 catch(error){report.checks.push({name,sha256:sha(text),status:'failed',error:String(error)});}
}
report.status=report.checks.every(check=>check.status==='pass')?'pass':'failed';
writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report));
if(report.status!=='pass')process.exitCode=1;
