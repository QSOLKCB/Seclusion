// SPDX-License-Identifier: Apache-2.0
import {FRAMES,machineStats} from '../machines/domain.js';
import {PAD_HEIGHT} from '../city/flight.js';
import {CELL} from './pack.js';

export const CHAPTER_TICK_LIMIT=18000;
export class ChapterDurationError extends RangeError {}
const FOOT_PER_TICK=4.5/60+.000002;
const steps=['neutral','guild','circuit'];
const planar=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const diskDistance=(a,b)=>Math.max(0,planar(a,b)-a.radius-b.radius);
const anchor=(s,mode,radius=0)=>({id:s.id+'/'+mode+'/'+radius,mode,x:s.position[0],z:s.position[1],y:mode==='air'?(s.altitude||PAD_HEIGHT):0,radius});

function constraint(node,sites) {
  if(node.op==='branch'||node.op==='defeat')return null;
  const mode=node.op==='air-waypoint'?'air':node.mode??'ground';
  const r=node.op==='enter'?(mode==='air'?0:3.5):node.op==='reach'&&mode==='ground'?1.5:mode==='road'?2.5:2;
  return anchor(sites[node.site],mode,r);
}
function successors(node,faction) {
  if(node.op==='complete')return [];
  if(node.op==='choice')return [[node.guild,'guild'],[node.circuit,'circuit']];
  if(node.op==='branch')return [[node.faction===faction?node.yes:node.no,faction]];
  return [[node.next,faction]];
}
function topological(nodes,start) {
  const order=[],seen=new Set();
  function visit(id) {
    if(seen.has(id))return;
    seen.add(id);
    for(const f of steps)for(const [next] of successors(nodes[id],f))visit(next);
    order.push(id);
  }
  visit(start);
  return order.reverse();
}
// Ignore acceleration, turns, obstacles, weapon delays and docking time. This
// can prove an impossible clock, never promise a human completion time.
export function checkChapterDuration(chapter,sites,nodes,assets) {
  const rates={};
  for(const p of chapter.placements) {
    const a=assets[p.asset];
    if(a.kind==='machine') {
      const stats=machineStats(a.build),kind=FRAMES.find(f=>f.id===a.build.frame).kind;
      // Candidate poses use micrometre quantisation along each planar axis.
      rates[kind]=stats.maxSpeed/60+.000002;
      if(kind==='air')rates.lift=stats.lift/60+.000002;
    }
  }
  const locate=kind=>Object.values(sites).find(s=>s.kind===kind);
  const pad=locate('pad'),initial={road:anchor(locate('garage'),'road'),air:anchor(pad,'air'),ordered:anchor(locate('spawn'),'ground')};
  const points=Object.fromEntries(chapter.nodes.map(n=>[n.id,constraint(n,sites)]));
  function transitDistance(p) {
    let nearest=Math.hypot(p.x-pad.position[0],p.z-pad.position[1]);
    for(const r of chapter.city.roads) {
      const dx=Math.max(r.x*CELL-p.x,0,p.x-(r.x+r.w)*CELL),dz=Math.max(r.z*CELL-p.z,0,p.z-(r.z+r.h)*CELL);
      nearest=Math.min(nearest,Math.hypot(dx,dz));
    }
    // A legal boarding or dismount can reach at most 3.5 m from an actor.
    return Math.max(0,nearest-p.radius-3.5);
  }
  for(const p of [...Object.values(initial),...Object.values(points)])if(p?.mode==='ground')p.toTransit=transitDistance(p);
  function ticks(a,b) {
    const d=diskDistance(a,b);
    if(a.mode===b.mode&&a.mode==='road')return d/rates.road;
    if(a.mode===b.mode&&a.mode==='air') {
      // A landing can snap at most 1 m in XZ and .4 m vertically to the one
      // fixed pad. Multiple visits between two goals return to that same pad.
      return Math.max(0,(d-1)/rates.air,(Math.abs(a.y-b.y)-a.radius-b.radius-.4)/rates.lift);
    }
    const walk=(a.toTransit??0)+(b.toTransit??0);
    const bothGround=a.mode==='ground'&&b.mode==='ground';
    const surface=a.mode!=='air'&&b.mode!=='air';
    // If the actor uses vehicles, follow each vehicle from its first boarding
    // to its last dismount. Intermediate visits to the same vehicle cannot
    // increase this lower bound. At most two distinct vehicles contribute a
    // 3.5 m boarding jump and a <=3.05 m dismount/landing jump each; allow 16 m.
    // Surface-to-surface flight can only return to the very same landing pad.
    const speed=surface?Math.max(FOOT_PER_TICK,rates.road):Math.max(FOOT_PER_TICK,rates.road,rates.air);
    const withTransit=Math.max(0,(d-16)/speed,walk/FOOT_PER_TICK);
    return bothGround?Math.min(d/FOOT_PER_TICK,withTransit):withTransit;
  }
  const order=topological(nodes,chapter.start);
  // Longest realized lower bound by previous observed location and faction.
  // Three finite passes retain persistent vehicle poses even across unrelated
  // on-foot objectives. Mutually exclusive branch distances never add together.
  for(const track of ['ordered','road','air']) {
    const states=new Map();
    function put(id,faction,last,time) {
      let map=states.get(id);
      if(!map){map=new Map();states.set(id,map);}
      const key=faction+'/'+last.id,old=map.get(key);
      if(!old||time>old.time)map.set(key,{faction,last,time});
    }
    for(const f of steps)put(chapter.start,f,initial[track],0);
    for(const id of order)for(const state of states.get(id)?.values()??[]) {
      const node=nodes[id],p=points[id],witness=p&&(track==='ordered'||p.mode===track);
      const nextTime=state.time+(witness?Math.max(1,Math.floor(ticks(state.last,p))):0);
      if(nextTime>CHAPTER_TICK_LIMIT)throw new ChapterDurationError('Objective route exceeds the 18000 tick chapter budget at '+id);
      for(const [next,f] of successors(node,state.faction))put(next,f,witness?p:state.last,nextTime);
    }
  }
}
