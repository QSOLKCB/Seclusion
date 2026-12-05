// SPDX-License-Identifier: Apache-2.0
// Read-only route planning for the native Hostile City browser driver.
import {sweepClear} from '../playability/actors.js';

export function hostileFootPath(world,from,target,e,obstacles){
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const clear=(a,b,r)=>world.queries.clearGround(a,b,r,e)&&
  sweepClear([a[0],e+.9,a[1]],[b[0],e+.9,b[1]],[r,.9,r],obstacles);
 const radius=clear(from,from,.35)?.35:.3;
 const legal=(a,b)=>clear(a,b,radius);
 const fail=()=>{throw Error('No bounded read-only foot route to '+target);};
 if(!legal(from,from)||!legal(target,target))fail();
 if(legal(from,target))return [target];
 const open=[],known=new Map(),key=p=>p.join(',');
 for(let x=Math.floor(from[0])-1;x<=Math.ceil(from[0])+1;x++)for(let z=Math.floor(from[1])-1;z<=Math.ceil(from[1])+1;z++){
  const p=[x,z];if(distance(from,p)>1.5||!legal(from,p))continue;
  const n={p,g:distance(from,p),f:distance(from,p)+distance(p,target),previous:null};open.push(n);known.set(key(p),n);
 }
 let end=null;
 for(let count=0;open.length&&count<20000;count++){
  let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;
  const n=open.splice(best,1)[0];if(n.done)continue;n.done=true;
  if(distance(n.p,target)<=1.5&&legal(n.p,target)){end=n;break;}
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const p=[n.p[0]+dx,n.p[1]+dz],old=known.get(key(p)),g=n.g+Math.hypot(dx,dz);
   if(old?.done||old&&old.g<=g||!legal(n.p,p))continue;
   const next={p,g,f:g+distance(p,target),previous:n};known.set(key(p),next);open.push(next);
  }
 }
 if(!end)fail();
 const path=[target];for(let n=end;n;n=n.previous)path.unshift(n.p);
 const compact=[];let at=from,index=0;
 while(index<path.length){let last=index;for(let i=index;i<path.length&&legal(at,path[i]);i++)last=i;compact.push(path[last]);at=path[last];index=last+1;}
 return compact;
}
