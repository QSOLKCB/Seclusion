// SPDX-License-Identifier: Apache-2.0
// Public command controllers for finite district traversal; never inject poses.
import {createGenesisSpatial} from '../genesis/integration.js';
import {actorBodies,sweepClear} from '../playability/actors.js';
const zero=()=>Array(10).fill(0),c=patch=>Object.assign(zero(),patch),brake=c({5:1});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
export function genesisUntil(run,predicate,controller,limit=10000,label='traversal'){
 for(let n=0;n<limit&&!predicate(run.state);n++){
  if(!['running','checkpoint'].includes(run.state.phase))throw Error(label+' ended: '+run.state.phase);
  run.step(typeof controller==='function'?controller(run.state):controller);
 }
 if(!predicate(run.state))throw Error(label+' exhausted at '+JSON.stringify({position:run.state.position,mode:run.state.mode,notice:run.state.notice,hull:run.state.vehicle.hull,genesis:run.state.genesis}));
}
export function genesisDrive(run,target,maximum=8){
 genesisUntil(run,s=>s.vehicle.speed===0,brake,100,'road stop');
 for(let part=0;part<12&&distance(run.state.position,target)>.5;part++){
  for(let n=0;n<700;n++){
   const s=run.state,delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw);
   if(Math.abs(delta)<.018)break;
   run.step(c({0:-Math.sign(delta),1:1}));run.step(brake);
  }
  genesisUntil(run,s=>distance(s.position,target)<.5||s.vehicle.speed===0&&distance(s.position,target)<1,s=>{
   const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.vehicle.yaw),n=distance(s.position,target);
   const stop=n<s.vehicle.speed*s.vehicle.speed/60+.3||Math.abs(delta)>.2;
   return c({0:Math.abs(delta)>.02?-Math.sign(delta):0,1:Number(!stop&&s.vehicle.speed<maximum),5:Number(stop)});
  },10000,'road '+target);
  genesisUntil(run,s=>s.vehicle.speed===0,brake,100,'road brake');
 }
 if(distance(run.state.position,target)>1)throw Error('Road arrival '+target);
}
export function genesisWalk(run,target){
 const s=run.state,e=s.genesis.elevation,space=createGenesisSpatial(run.world,()=>run.state),bodies=actorBodies(s);
 const legal=(a,b)=>space.clear(a,b,.4,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true,e)&&sweepClear([a[0],e+.9,a[1]],[b[0],e+.9,b[1]],[.4,.9,.4],bodies);
 let path=[target];
 if(!legal(s.position,target)){
  const open=[],known=new Map(),key=p=>p.join(',');
  for(let x=Math.floor(s.position[0])-1;x<=Math.ceil(s.position[0])+1;x++)for(let z=Math.floor(s.position[1])-1;z<=Math.ceil(s.position[1])+1;z++){
   const p=[x,z];if(distance(p,s.position)>1.5||!legal(s.position,p))continue;const n={p,g:distance(s.position,p),prev:null};n.f=n.g+distance(p,target);open.push(n);known.set(key(p),n);
  }
  let end=null;
  for(let count=0;open.length&&count<20000;count++){
   let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const n=open.splice(best,1)[0];if(n.done)continue;n.done=true;
   if(distance(n.p,target)<=1.5&&legal(n.p,target)){end=n;break;}
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const p=[n.p[0]+dx,n.p[1]+dz],old=known.get(key(p)),cost=n.g+Math.hypot(dx,dz);if(old?.done||old&&old.g<=cost||!legal(n.p,p))continue;
    const next={p,g:cost,f:cost+distance(p,target),prev:n};known.set(key(p),next);open.push(next);
   }
  }
  if(!end)throw Error('No bounded foot route to '+target);for(let n=end;n;n=n.prev)path.unshift(n.p);
  const compact=[];let at=s.position,index=0;
  while(index<path.length){let last=index;for(let i=index;i<path.length&&legal(at,path[i]);i++)last=i;compact.push(path[last]);at=path[last];index=last+1;}path=compact;
 }
 for(const point of path)genesisUntil(run,s=>distance(s.position,point)<.09,s=>{
  const delta=wrap(Math.atan2(s.position[0]-point[0],s.position[1]-point[1])-s.yaw);
  return c({1:Math.abs(delta)<.08?1:0,2:Math.max(-127,Math.min(127,Math.round(delta/.004)))});
 },6000,'foot '+point);
}
export function boardCar(run){
 const s=run.state,space=createGenesisSpatial(run.world,()=>run.state);
 const p=[[2.6,0],[-2.6,0],[0,2.6],[0,-2.6]].map(([x,z])=>[s.vehicle.position[0]+x,s.vehicle.position[1]+z]).find(p=>space.clear(p,p,.4,s.vehicle.position,s.annex.doorOpen,s.annex.guardHP>0,true,0));
 if(!p)throw Error('No clear car access');genesisWalk(run,p);run.step(c({4:1}));if(run.state.mode!=='street')run.step(c({4:1}));if(run.state.mode!=='street')throw Error('Road boarding failed '+run.state.notice);
}
export function genesisFly(run,target,altitude=48){
 genesisUntil(run,s=>Math.abs(s.aircraft.altitude-altitude)<.14,s=>c({8:Math.sign(altitude-s.aircraft.altitude)}),1000,'climb');
 genesisUntil(run,s=>distance(s.position,target)<.7&&s.aircraft.speed===0,s=>{
  const delta=wrap(Math.atan2(s.position[0]-target[0],s.position[1]-target[1])-s.aircraft.yaw),n=distance(s.position,target);
  const stop=n<s.aircraft.speed*s.aircraft.speed/120+.3||Math.abs(delta)>.15;
  return c({0:Math.abs(delta)>.018?-Math.sign(delta):0,1:Number(!stop&&s.aircraft.speed<17),5:Number(stop)});
 },15000,'air '+target);
}
export function genesisRoom(run,site){
 const room=run.generatedWorld.interiors.find(i=>i.id===site.building||i.rooms.some(r=>distance([r.position[0],r.position[2]],site.position)<.01));
 if(!room)throw Error('Missing interior route');
 for(const p of room.route)genesisWalk(run,[p[0],p[2]]);
 const target=room.rooms.find(r=>distance([r.position[0],r.position[2]],site.position)<.01);
 for(const p of target.route.slice(3))genesisWalk(run,[p[0],p[2]]);
 return room;
}
export function genesisRoadPath(run,target){
 const core=p=>p[0]>-48&&p[0]<48&&p[1]>-36&&p[1]<60;
 const initial=run.state.vehicle.position,prefix=core(initial)?[[0,54],[0,80]]:[],suffix=core(target)?[[0,54],target]:[];
 const start=prefix.at(-1)??initial,end=suffix.length?[0,80]:target,g=run.generatedWorld,query=run.world.queries;
 const nodes=[{id:'start',position:start},...g.network.nodes,{id:'end',position:end}],index=new Map(nodes.map((n,i)=>[n.id,i]));
 const adj=nodes.map(()=>[]),join=(a,b)=>{const cost=distance(nodes[a].position,nodes[b].position);adj[a].push([b,cost]);adj[b].push([a,cost]);};
 for(const edge of g.network.edges)join(index.get(edge.from),index.get(edge.to));
 const legal=(a,b)=>{
  if(!query.clearGround(a,b,2))return false;
  const steps=Math.ceil(distance(a,b)/4);
  for(let i=0;i<=steps;i++){const t=i/Math.max(1,steps);if(!query.onRoad([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]))return false;}
  return true;
 };
 for(const endpoint of [0,nodes.length-1])for(let i=1;i<nodes.length-1;i++)if(legal(nodes[endpoint].position,nodes[i].position))join(endpoint,i);
 if(legal(start,end))join(0,nodes.length-1);
 const costs=nodes.map(()=>Infinity),prior=nodes.map(()=>-1),closed=new Set();costs[0]=0;
 for(let count=0;count<nodes.length;count++){
  let best=-1;for(let i=0;i<nodes.length;i++)if(!closed.has(i)&&(best<0||costs[i]<costs[best]))best=i;
  if(best<0||costs[best]===Infinity)break;if(best===nodes.length-1)break;closed.add(best);
  for(const [next,cost] of adj[best])if(costs[best]+cost<costs[next]){costs[next]=costs[best]+cost;prior[next]=best;}
 }
 if(costs.at(-1)===Infinity)throw Error('No bounded road graph path to '+target);
 const route=[];for(let i=nodes.length-1;i>0;i=prior[i])route.unshift(nodes[i].position);
 return [...prefix,...route,...suffix];
}
export function genesisDriveRoute(run,target,observe=()=>{}){
 for(const p of genesisRoadPath(run,target)){
  const before=run.state,from=[...before.position];genesisDrive(run,p);
  observe({mode:'street',from,to:[...run.state.position],ticks:run.state.tick-before.tick,distance:distance(from,run.state.position)});
 }
}
