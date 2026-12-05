// SPDX-License-Identifier: Apache-2.0
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,normalize,join} from 'node:path';

export const sha256=data=>createHash('sha256').update(data).digest('hex');
export function git(...args) {
  const p=Bun.spawnSync(['git',...args],{stdout:'pipe',stderr:'pipe'});
  if(p.exitCode)throw Error('Git identity unavailable');return p.stdout.toString().trim();
}
// Source identity includes the actual relative ES-module closure and the
// two pack downloads verified by the official content resolver.
export function sourceFiles(entry) {
  const files=new Map();
  function visit(path){
    if(files.has(path))return;
    const text=readFileSync(path,'utf8');files.set(path,sha256(text));
    if(!/\.m?js$/.test(path))return;
    for(const m of text.matchAll(/\b(?:import|export)\s+(?:(?:[\w*{},\s]+?)\s+from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g))visit(normalize(join(dirname(path),m[1])));
  }
  for(const path of [entry,'long-night/campaign.json','long-night/encounters.json'])visit(path);
  return Object.fromEntries([...files].sort(([a],[b])=>a.localeCompare(b)));
}
