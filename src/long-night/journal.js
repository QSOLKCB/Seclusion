// SPDX-License-Identifier: Apache-2.0
import {readDocument} from '../foundry/chapter-data.js';
import {FREE_CITY_SAVE_LIMIT} from '../city/save.js';
import {byteLength} from './source.js';

// Locate the fixed envelope and its bounded event slices. The existing
// duplicate-aware standard JSON reader validates each value before use.
// A maximum history therefore needs only one parsed 18,000-tick segment.
export function readJournal(text,limits) {
  if(typeof text!=='string'||text.length>limits.bytes||byteLength(text)>limits.bytes)throw new RangeError('Document byte budget');
  const sizes={format:128,content:128,anchor:FREE_CITY_SAVE_LIMIT,tip:128,pending:limits.segmentBytes,result:128};
  const result=Object.create(null),events=[];let pos=0;
  function space(){while(pos<text.length&&' \t\r\n'.includes(text[pos]))pos++;}
  function required(c){space();if(text[pos++]!==c)throw Error('Invalid Long Night progress envelope.');}
  function stringEnd() {
    const start=pos++;
    while(pos<text.length){
      const c=text[pos++];if(c==='"')return pos;if(c==='\\')pos++;
    }
    throw Error('Unterminated JSON string at '+start);
  }
  function slice(max) {
    space();const start=pos,c=text[pos];
    if(c==='"')stringEnd();
    else if(c==='{'||c==='['){
      let depth=0;
      do {
        if(pos>=text.length||pos-start>max)throw new RangeError('Journal member exceeds its bound.');
        const token=text[pos];
        if(token==='"'){stringEnd();continue;}
        pos++;if(token==='{'||token==='[')depth++;
        else if(token==='}'||token===']')depth--;
        if(depth>32)throw new RangeError('Document nesting budget');
      }while(depth);
    }else{
      while(pos<text.length&&!(',}] \t\r\n'.includes(text[pos])))pos++;
    }
    if(pos===start||pos-start>max)throw new RangeError('Journal member exceeds its bound.');
    return [start,pos];
  }
  required('{');
  for(let count=0;;count++){
    if(count>=7)throw Error('Unknown progress envelope member.');
    space();if(text[pos]!=='"')throw Error('Missing progress field.');
    const start=pos;stringEnd();if(pos-start>64)throw Error('Invalid progress field.');
    const key=JSON.parse(text.slice(start,pos));required(':');
    if(Object.hasOwn(result,key))throw Error('Duplicate progress field.');
    if(key==='events'){
      required('[');space();
      if(text[pos]!==']'){
        while(true){
          if(events.length>=limits.events)throw new RangeError('Campaign events count');
          events.push(slice(limits.segmentBytes));space();
          if(text[pos]!==',')break;
          required(',');
        }
      }
      required(']');result.events=events;
    }else{
      if(!Object.hasOwn(sizes,key))throw Error('Unknown progress envelope member.');
      const [lo,hi]=slice(sizes[key]);result[key]=readDocument(text.slice(lo,hi),sizes[key]);
    }
    space();if(text[pos]!==',')break;required(',');
  }
  required('}');space();
  if(pos!==text.length||Object.keys(result).length!==7)throw Error('Incomplete Long Night progress envelope.');
  return {header:result,event:([lo,hi])=>readDocument(text.slice(lo,hi),limits.segmentBytes)};
}
