// SPDX-License-Identifier: Apache-2.0
import {chapterBoard,chapterDismount,finishChapter} from './chapter-fixtures.js';

// A real public-input checkpoint. Interrupt the test controller at the event
// boundary; the authoritative courier and recording continue to belong to run.
export function reachNightCheckpoint(run,faction) {
  const reached={};
  try{finishChapter(run,faction,node=>{if(node.op==='checkpoint')throw reached;});}
  catch(error){if(error!==reached)throw error;}
  if(!run.state.checkpoint||run.state.phase!=='running')throw Error('No live authored checkpoint reached.');
  return run.state;
}
export function wreckAircraft(run) {
  const node=run.compiled.nodes[run.state.node];
  if(node.op==='enter'&&node.mode==='road'){chapterBoard(run,'road');chapterDismount(run);}
  chapterBoard(run,'air');
  const input=[0,1,0,0,0,0,0,0,1,0];
  for(let i=0;i<3000&&run.state.phase==='running';i++)run.step(input);
  if(run.state.phase!=='failed'||run.state.air.hull!==0)throw Error('Expected an actual flight collision failure.');
  return run.state;
}
