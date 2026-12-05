// SPDX-License-Identifier: Apache-2.0
import {parseCampaign,serializeCampaign,CAMPAIGN_BYTES} from '../foundry/campaign.js';
import {parseEncounterBindings,serializeEncounterBindings,ENCOUNTER_BYTES} from '../foundry/encounter-bindings.js';
import {byteLength,digest,frozen} from './source.js';

// These identities are fixed from the actual, independently replayed public editor exports.
export const OFFICIAL_PACK_SHA256='f3801122d7a7061e1ba72d9e69a9ba22d7b11c6be5f7f69e739f8dc0598b7bcd';
export const OFFICIAL_ENCOUNTERS_SHA256='db047079cfea317a1d4b729ff72b3cc3996626b79e3826fe098f4194874f81da';

let pending;
async function readOfficial(file,expected,limit) {
  const response=await fetch(new URL('../../long-night/'+file,import.meta.url));
  if(!response.ok)throw Error('Packaged Long Night content could not be read.');
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  const chunks=[];let length=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      length+=value.byteLength;if(length>limit)throw new RangeError('Official content byte budget.');
      chunks.push(decoder.decode(value,{stream:true}));
    }
    chunks.push(decoder.decode());
  }catch(error){await reader.cancel();throw error;}
  finally{reader.releaseLock();}
  const text=chunks.join('');
  if(byteLength(text)!==length||await digest(text)!==expected)throw Error('Official Long Night content identity mismatch.');
  return text;
}
async function loadOfficial() {
  const [text,actors]=await Promise.all([readOfficial('campaign.json',OFFICIAL_PACK_SHA256,CAMPAIGN_BYTES),readOfficial('encounters.json',OFFICIAL_ENCOUNTERS_SHA256,ENCOUNTER_BYTES)]);
  const pack=parseCampaign(text),encounters=parseEncounterBindings(actors,pack);
  if(serializeCampaign(pack)!==text||serializeEncounterBindings(encounters,pack)!==actors)throw Error('Official authoring exports must be canonical.');
  const descriptors=Object.fromEntries(encounters.operations.map(o=>[o.id,o.encounters]));
  return frozen({id:await digest(JSON.stringify([OFFICIAL_PACK_SHA256,OFFICIAL_ENCOUNTERS_SHA256])),pack,descriptors});
}
export function officialContent() {
  if(!pending)pending=loadOfficial().catch(error=>{pending=null;throw error;});
  return pending;
}
