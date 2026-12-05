// SPDX-License-Identifier: Apache-2.0
// Bun-only generator qualification; measurements are not browser/GPU evidence.
import {mkdirSync,existsSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {generateCity,GENERATOR} from '../src/genesis/generator.js';
import {createWorldQueries} from '../src/genesis/world-admission.js';
import {compileDistrict} from '../src/genesis/scene-adapter.js';
const args=process.argv.slice(2),outIndex=args.indexOf('--out');
if(outIndex<0||!args[outIndex+1]||args.length!==2)throw Error('Usage: bun scripts/genesis_generation_receipt.mjs --out NEW_DIRECTORY');
const out=resolve(args[outIndex+1]);if(existsSync(out))throw Error('Evidence directory already exists: '+out);mkdirSync(out,{recursive:true});
const hash=value=>new Bun.CryptoHasher('sha256').update(typeof value==='string'||ArrayBuffer.isView(value)?value:JSON.stringify(value)).digest('hex');
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor((v.length-1)*p))];
const git=(...args)=>{const r=Bun.spawnSync(['git',...args]);return r.exitCode===0?r.stdout.toString().trim():null;};
const started=new Date().toISOString(),beforeMemory=process.memoryUsage(),accepted=[],rejected=[],failures=[],times=[],queryTimes=[],samples=[];
const producerFiles=['src/genesis/generator.js','src/genesis/world-admission.js','src/genesis/scene-adapter.js','scripts/genesis_generation_receipt.mjs','tests/genesis-generator.test.js','vendor/LOCK.json'];
const producer={commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),status:git('status','--porcelain'),files:Object.fromEntries(producerFiles.map(p=>[p,hash(readFileSync(p))]))};
const themes=['mixed','industrial','residential','trading','research'];
for(let seed=0;seed<1064;seed++){
 const single=seed>=1000,spec={seed,size:single?512:1024,districts:single?1:4,roadDensity:seed%3+1,interiorDensity:Math.floor(seed/3)%3+1,resourceDensity:Math.floor(seed/9)%3+1,encounterDensity:seed%4,theme:themes[Math.floor(seed/27)%themes.length]};
 const start=performance.now();
 try{
  const world=generateCity(spec),elapsed=performance.now()-start,serialized=JSON.stringify(world),fingerprint=hash(serialized);
  const replay=generateCity(spec);if(JSON.stringify(replay)!==serialized)throw Error('Regeneration differs');
  // Sample optional pinned SDK admission separately from all-seed physical
  // route admission, which generateCity always executes.
  if(seed%16===0)for(const district of world.districts)compileDistrict(world,district.id);
  const q=createWorldQueries(world),queryStart=performance.now();let maximumCandidates=0;
  for(let i=0;i<128;i++){
   const x=world.bounds[0]+16+(i*73+seed*17)%(world.spec.size-32),z=world.bounds[1]+16+(i*53+seed*13)%(world.spec.size-32);
   maximumCandidates=Math.max(maximumCandidates,q.query([x-16,-5.2,z-16],[x+16,48,z+16]).length);
   q.clearGround([x,z],[x+4,z+4],.3);
  }
  const queryMs=performance.now()-queryStart;queryTimes.push(queryMs/128);times.push(elapsed);
  accepted.push({seed,spec:world.spec,contentId:world.contentId,sha256:fingerprint,geometrySha256:hash(world.boxes),bytes:new TextEncoder().encode(serialized).length,ms:elapsed,queryMsPerPair:queryMs/128,maximumCandidates,...world.admission});
 }catch(error){failures.push({seed,spec,message:error.message});}
 if(seed%100===0){samples.push({seed,memory:process.memoryUsage()});console.log(JSON.stringify({seed,accepted:accepted.length,unexpectedRejections:failures.length}));}
}
// Deliberate budget pressure is recorded separately from candidate seed failure.
for(let seed=0;seed<32;seed++){
 const spec={seed,interiorDensity:3,budget:256};
 try{generateCity(spec);failures.push({seed,spec,message:'Expected budget rejection was accepted'});}
 catch(error){rejected.push({seed,spec,reason:error.message,expected:true});}
}
await Bun.write(join(out,'accepted-seeds.json'),JSON.stringify(accepted,null,2)+'\n');
await Bun.write(join(out,'rejected-seeds.json'),JSON.stringify(rejected,null,2)+'\n');
await Bun.write(join(out,'unexpected-rejections.json'),JSON.stringify(failures,null,2)+'\n');
const values=k=>accepted.map(a=>a[k]),range=v=>({min:Math.min(...v),max:Math.max(...v)});
const report={format:'seclusion.genesis-generation-receipt.v1',generator:GENERATOR,started,completed:new Date().toISOString(),producer,
 environment:{bun:Bun.version,platform:process.platform,arch:process.arch},accepted:accepted.length,acceptedCities:accepted.filter(a=>a.spec.size===1024).length,acceptedSingleDistricts:accepted.filter(a=>a.spec.size===512).length,rejected:rejected.length,unexpectedRejections:failures,
 deterministicRegenerations:accepted.length,uniqueGeometryFingerprints:new Set(values('geometrySha256')).size,pinnedSdkWorldSamples:accepted.filter(a=>a.seed%16===0).length,
 generationMs:{min:Math.min(...times),median:percentile(times,.5),p95:percentile(times,.95),max:Math.max(...times)},queryPairMs:{median:percentile(queryTimes,.5),p95:percentile(queryTimes,.95),max:Math.max(...queryTimes)},
 bounds:{boxes:range(values('boxCount')),rooms:range(values('roomCount')),sites:range(values('siteCount')),worldJsonBytes:range(values('bytes')),maximumCandidates:Math.max(...values('maximumCandidates')),maxBucket:Math.max(...values('maxBucket'))},
 memory:{before:beforeMemory,samples,after:process.memoryUsage(),note:'Bun process observations, including sequential regeneration, serializers and retained receipt entries; not browser or native GPU memory.'},
 evidence:{accepted:{file:'accepted-seeds.json',sha256:hash(readFileSync(join(out,'accepted-seeds.json')))},rejected:{file:'rejected-seeds.json',sha256:hash(readFileSync(join(out,'rejected-seeds.json')))},unexpected:{file:'unexpected-rejections.json',sha256:hash(readFileSync(join(out,'unexpected-rejections.json')))}},
 limitations:['Generator-only physical witnesses; host core merge, live movement, mission rules, browser rendering, travel and owner enjoyment require separate integration qualification.','No historical browser evidence was reused.','Generation/query timings describe this Bun environment, not target hardware frame performance.']};
await Bun.write(join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));if(failures.length)process.exitCode=1;
