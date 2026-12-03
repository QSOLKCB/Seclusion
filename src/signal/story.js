// SPDX-License-Identifier: Apache-2.0
// Authored narrative data; no external scripts or executable terminal payloads.
export const STORY_ACTION=Object.freeze({connect:8,amber:9,cyan:10,violet:11,disconnect:12,guild:13,circuit:14});
export const SEQUENCE=Object.freeze([11,9,10]);
export const LOGS=Object.freeze([
 Object.freeze({bit:1,title:'09:17 / Dispatch intercept',speaker:'Mara Vale · Free Haulers',text:'The city sealed itself before the evacuation sirens. Someone replaced the emergency order. The first carrier is VIOLET.'}),
 Object.freeze({bit:2,title:'09:42 / Annex maintenance',speaker:'Engineer I. Rook',text:'Containment was never meant to be permanent. The override archive is intact. The second carrier is AMBER.'}),
 Object.freeze({bit:4,title:'10:06 / Exterior survey',speaker:'VTOL-09 · Signal recorder',text:'The exterior transmitters are still responding. The silence is imposed from inside the wall. The third carrier is CYAN.'})
]);
export const DECODED='PROJECT STILLWATER: the municipal containment system received a forged indefinite-lockdown order. The original evacuation route was suppressed. The signature points to a missing authorization record; the identity of its author remains unknown.';
export const ENDINGS=Object.freeze({guild:'Mara Vale: We will distribute the evidence to the districts. Find the missing authorization record.',circuit:'Black Circuit: The archive is valuable. We will trace its origin, but the districts will have to wait.'});
export const initialStory=()=>({logs:0,connected:false,progress:0,failures:0,decoded:false,ending:null});
export function discover(story,{mission,annex,aircraft}){
 let logs=story.logs;
 if(mission.status!=='available')logs|=1;
 if(['recovered','returned'].includes(annex.status))logs|=2;
 if(aircraft.mission==='complete')logs|=4;
 return logs===story.logs?story:{...story,logs};
}
export function leaveTerminal(story){return story.connected?{...story,connected:false,progress:0}:story;}
const cap=n=>Math.max(-10,Math.min(10,n));
export function storyAction(s,action,nearTerminal){
 let {story,economy,credits}=s;
 const result=notice=>({story,economy,credits,notice});
 if(action===STORY_ACTION.disconnect){
  story=leaveTerminal(story);return result('deck-disconnected');
 }
 if(s.mode!=='ground'||!nearTerminal)return result('terminal-required');
 if(story.ending!==null)return result('story-complete');
 if(story.logs!==7||s.annex.status!=='returned'||s.aircraft.mission!=='complete'||!s.inventory.includes('relay-core'))return result('signal-incomplete');
 if(action===STORY_ACTION.connect){
  if(!story.connected)story={...story,connected:true,progress:0};
  return result(story.decoded?'archive-decoded':'deck-connected');
 }
 if(!story.connected)return result('deck-required');
 if(action>=9&&action<=11){
  if(story.decoded)return result('archive-decoded');
  if(action!==SEQUENCE[story.progress]){
   story={...story,progress:0,failures:story.failures+1};return result('carrier-mismatch');
  }
  const progress=story.progress+1;
  story={...story,progress,decoded:progress===SEQUENCE.length};
  return result(story.decoded?'archive-decoded':'carrier-accepted');
 }
 if(action===STORY_ACTION.guild||action===STORY_ACTION.circuit){
  if(!story.decoded)return result('decode-required');
  const buyer=action===STORY_ACTION.guild?'guild':'syndicate',rival=buyer==='guild'?'syndicate':'guild',reward=buyer==='guild'?60:100;
  story={...story,ending:buyer==='guild'?'guild':'circuit',connected:false,progress:0};
  credits+=reward;economy={...economy,earned:economy.earned+reward,xp:economy.xp+40,factions:{...economy.factions,[buyer]:cap(economy.factions[buyer]+2),[rival]:cap(economy.factions[rival]-1)}};
  return result('story-complete');
 }
 return result('unknown-story-action');
}
