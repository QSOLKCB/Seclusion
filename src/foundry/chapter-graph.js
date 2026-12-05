// SPDX-License-Identifier: Apache-2.0
import {allowsSite,caption,CHAPTER_LIMITS,enumeration,identifier,integer,NODE_OPS,record} from './chapter-data.js';

const extra={interact:'dialogue',reach:'mode',enter:'mode',recover:'item',deliver:'item',defeat:'hits'};
export function admitNode(raw, sites) {
  const op=enumeration(Object.getOwnPropertyDescriptor(raw??{},'op')?.value,NODE_OPS,'objective type');
  const keys=['id','op','label'];
  if(op==='branch') keys.push('faction','yes','no');
  else if(op==='choice') keys.push('site','guild','circuit');
  else if(op==='complete') keys.push('site','reward');
  else {keys.push('site','next');if(extra[op]) keys.push(extra[op]);}
  record(raw,keys,'objective '+op);
  const node={id:identifier(raw.id),op,label:caption(raw.label)};
  if(op==='branch') {
    return Object.freeze({...node,faction:enumeration(raw.faction,['guild','circuit'],'faction'),yes:identifier(raw.yes),no:identifier(raw.no)});
  }
  node.site=identifier(raw.site);
  const site=sites[node.site];
  if(!site || !allowsSite(op,raw.mode,site.kind)) throw new Error('Invalid site for objective '+node.id);
  if(op==='choice') return Object.freeze({...node,guild:identifier(raw.guild),circuit:identifier(raw.circuit)});
  if(op==='complete') return Object.freeze({...node,reward:integer(raw.reward,0,CHAPTER_LIMITS.reward,'Local reward')});
  node.next=identifier(raw.next);
  if(op==='interact') node.dialogue=caption(raw.dialogue,256);
  if(op==='reach'||op==='enter') node.mode=enumeration(raw.mode,op==='enter'?['road','air']:['ground','road','air'],'control mode');
  if(op==='recover'||op==='deliver') node.item=identifier(raw.item);
  if(op==='defeat') node.hits=integer(raw.hits,1,3,'Encounter hits');
  return Object.freeze(node);
}
export function validateGraph(nodes, start) {
  const finished=new Set(), visiting=new Set();
  function validateEdges(id) {
    if(finished.has(id)) return;
    if(visiting.has(id)) throw new Error('Objective cycle at '+id);
    const n=nodes[id];
    if(!n) throw new Error('Unknown objective '+id);
    visiting.add(id);
    const edges=n.op==='choice'?[n.guild,n.circuit]:n.op==='branch'?[n.yes,n.no]:n.op==='complete'?[]:[n.next];
    for(const target of edges) validateEdges(target);
    visiting.delete(id);
    finished.add(id);
  }
  validateEdges(start);
  if(finished.size!==Object.keys(nodes).length) throw new Error('Unreachable objective');
  // The actor can carry one mission parcel. Memoizing (node, faction, parcel)
  // preserves branch-specific proof without enumerating every path in a DAG.
  const spentAt=new Map(), entered=new Set();
  function follow(id,faction,item,spent) {
    const key=[id,faction,item].join('/');
    // Retain the most expensive path to each identical abstract state. Every
    // allowed kit includes a one-damage profile and the courier has 18 rounds.
    if((spentAt.get(key)??-1)>=spent)return;
    spentAt.set(key,spent);
    entered.add(id);
    const n=nodes[id];
    switch(n.op) {
      case 'choice': follow(n.guild,'guild',item,spent); follow(n.circuit,'circuit',item,spent); return;
      case 'branch': follow(n.faction===faction?n.yes:n.no,faction,item,spent); return;
      case 'recover':
        if(item) throw new Error('Cargo is already occupied at '+id);
        follow(n.next,faction,n.item,spent); return;
      case 'deliver':
        if(item!==n.item) throw new Error('Missing required cargo at '+id);
        follow(n.next,faction,'',spent); return;
      case 'defeat':
        if(spent+n.hits>18)throw new Error('Encounter exceeds available chapter ammunition at '+id);
        follow(n.next,faction,item,spent+n.hits); return;
      case 'complete':
        if(item) throw new Error('Undelivered cargo at '+id);
        return;
      default: follow(n.next,faction,item,spent);
    }
  }
  for(const faction of ['neutral','guild','circuit'])follow(start,faction,'',0);
  if(entered.size!==finished.size) throw new Error('Objective unreachable under admitted conditions');
}
