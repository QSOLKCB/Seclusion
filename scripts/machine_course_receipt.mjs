// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {MachinePractice,COURSES,verifyPractice} from '../src/machines/practice.js';
import {FRAMES,defaultBuild} from '../src/machines/domain.js';
import {completeCourse} from '../src/lab/machine-course-fixtures.js';

const out=process.env.SECLUSION_MACHINE_COURSES_OUT||'.evidence/sec-206/handling';
mkdirSync(dirname(out),{recursive:true});mkdirSync(out);
const git=(...args)=>{const r=Bun.spawnSync(['git',...args]);assert.equal(r.exitCode,0);return r.stdout.toString().trim();};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function source(){
  const paths=git('ls-files','--cached','--others','--exclude-standard','src','vendor','scripts/machine_course_receipt.mjs').split('\n');
  return {head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),worktree:git('status','--porcelain'),
    inputsSha256:digest(JSON.stringify(paths.sort().map(path=>[path,digest(readFileSync(path))])))};
}
const report={format:'seclusion.machine-course-receipt.v1',source:source(),runtime:{bun:Bun.version,revision:Bun.revision,engine:'JavaScriptCore'},
  seed:2096,status:'running',trials:[],trace:'60 forward ticks, 12 forward-right ticks, brake until stopped; dt=1/60 s',comparison:'Use identical policy and initial layout for each course. Separate handling trace uses the same commands until braking, then counts ticks to rest.'};
const persist=()=>writeFileSync(join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');
persist();
function handling(build,kind) {
  const run=new MachinePractice(build,kind==='road'?'sprint':'air-gates',report.seed);
  const command=Array(10).fill(0);command[1]=1;
  for(let i=0;i<60;i++)run.step(command);
  const speedAt60=run.state.machine.speed;
  command[0]=1;
  for(let i=0;i<12;i++)run.step(command);
  const m=run.state.machine;command[0]=0;command[1]=0;command[5]=1;
  while(run.state.machine.speed!==0){assert.ok(run.state.tick<160);run.step(command);}
  return {speedAt60,yawAfterTurn:m.yaw,speedBeforeBrake:m.speed,brakeTicks:run.state.tick-72,
    brakeDistance:Math.hypot(m.position[0]-run.state.machine.position[0],m.position[1]-run.state.machine.position[1])};
}
try {
  assert.equal(Bun.version,'1.4.5');
  const reference=new Map();
  for (const reverse of [false,true]){
    for(const f of reverse?[...FRAMES].reverse():FRAMES){
      const build=defaultBuild(f.id);
      for(const c of COURSES.filter(c=>c.kind===f.kind)){
        const run=completeCourse(build,c.id,report.seed),tape=run.exportRun();
        assert.equal(run.state.phase,'clear');assert.deepEqual(run.scorecard,verifyPractice(tape));
        const key=f.id+'-'+c.id,observation={frame:f.id,course:c.id,scorecard:run.scorecard,replaySha256:digest(tape),trace:handling(build,f.kind)};
        if(reverse)assert.deepEqual(observation,reference.get(key));
        else{reference.set(key,observation);writeFileSync(join(out,key+'.json'),tape,{flag:'wx'});}
        report.trials.push({order:reverse?'reverse':'forward',...observation});persist();
      }
    }
  }
  assert.deepEqual(source(),report.source);
  report.status='pass';
} catch(error){report.status='failed';report.error=String(error.stack||error);throw error;}
finally{persist();console.log(JSON.stringify({status:report.status,trials:report.trials.length,out}));}
