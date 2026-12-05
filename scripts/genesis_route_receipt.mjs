// SPDX-License-Identifier: Apache-2.0
// Direct public-command operation route. No position/state injection or waits.
import {mkdirSync,writeFileSync} from 'node:fs';
import {Seclusion,GENESIS_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave} from '../src/city/save.js';
import {genesisDriveRoute,genesisWalk,genesisRoom,genesisFly,genesisUntil,boardCar} from '../src/lab/genesis-route.js';
const out=process.env.SECLUSION_GENESIS_ROUTE_OUT??'.evidence/genesis-route',start=performance.now();mkdirSync(out,{recursive:true});
let run=new Seclusion(2096,GENESIS_RULES),travel={ground:0,street:0,air:0},continuations=0;
const use=[0,0,0,0,1,0,0,0,0,0],down=[0,0,0,0,0,0,0,0,-1,0],rows=[];
const live={get state(){return run.state;},get world(){return run.world;},get generatedWorld(){return run.generatedWorld;},get genesisObjectives(){return run.genesisObjectives;},
 step(command){if(run.state.phase==='checkpoint'){run=Seclusion.continueGenesis(run);continuations++;}const before=run.state,s=run.step(command);if(before.mode===s.mode)travel[s.mode]+=Math.hypot(s.position[0]-before.position[0],s.position[1]-before.position[1]);return s;}};
const current=()=>live.genesisObjectives[live.state.genesis.operation]?.stages[live.state.genesis.stage];
const site=t=>live.generatedWorld.sites.find(s=>s.id===t.siteId);
function snapshot(name){writeFileSync(out+'/'+name+'.json',encodeSave(run));console.log(name,live.state.tick,live.state.genesis.operation,live.state.genesis.stage);}
function activity(label,fn){const tick=live.state.tick,path={...travel},time=performance.now();fn();rows.push({label,ticks:live.state.tick-tick,simulatedSeconds:(live.state.tick-tick)/60,distance:Object.fromEntries(Object.keys(path).map(k=>[k,travel[k]-path[k]])),wallMs:performance.now()-time});}
const drive=p=>genesisDriveRoute(live,p,leg=>rows.push({...leg,label:'road leg',simulatedSeconds:leg.ticks/60}));
function useAt(p){genesisWalk(live,p);live.step(use);}
function leaveRoom(room,goal){
 const target=room.rooms.find(r=>Math.hypot(r.position[0]-goal.position[0],r.position[2]-goal.position[1])<.01);
 for(const p of [...target.route].reverse())genesisWalk(live,[p[0],p[2]]);
 genesisWalk(live,[room.approach[0],room.approach[2]]);
}
function land(){genesisUntil(live,s=>s.aircraft.altitude<=1.3,down,600,'landing descent');live.step(use);if(live.state.mode!=='ground')throw Error('Landing failed '+live.state.notice);}
function boardAir(){
 const p=live.state.aircraft.position;
 for(const delta of [[-2.6,0],[2.6,0],[0,2.6],[0,-2.6]]){
  const at=[p[0]+delta[0],p[1]+delta[1]];
  if(!live.world.queries.clearGround(at,at,.3))continue;
  genesisWalk(live,at);live.step(use);if(live.state.mode==='air')return;
 }throw Error('Air boarding failed');
}
snapshot('start');
activity('road supply recovery and return',()=>{
 boardCar(live);snapshot('starter-car');drive(current().position);live.step(use);
 const goal=site(current()),room=genesisRoom(live,goal);snapshot('first-interior');live.step(use);leaveRoom(room,goal);
 boardCar(live);drive([0,24]);live.step(use);useAt([3.2,24]);
});
if(live.state.genesis.operation!==1)throw Error('First operation did not conclude');snapshot('air-ready');
activity('district flight, remote recovery and return',()=>{
 for(const p of [[2.6,17],[1.5,13],[0,8]])genesisWalk(live,p);boardAir();
 for(let n=0;current()?.mode==='air';n++){if(n>8)throw Error('Air objective controller bound');const target=current();genesisFly(live,target.position,target.elevation);if(current()?.id===target.id)throw Error('Air objective did not admit actual arrival '+target.id);}
 const pad=site(current());genesisFly(live,pad.position,48);land();snapshot('remote-pad');
 const goal=site(current()),room=genesisRoom(live,goal);live.step(use);leaveRoom(room,goal);
 boardAir();genesisFly(live,[5,-23.4],48);land();
 for(const p of [[0,8],[1.5,13],[2.6,17],[3.2,24]])genesisWalk(live,p);live.step(use);
});
if(live.state.genesis.operation!==2)throw Error('Aircraft operation did not conclude');snapshot('air-extraction');
activity('underground regulator recovery and return',()=>{
 const liftSite=site(current()),lift=live.generatedWorld.lifts.find(l=>l.id===liftSite.lift),depot=live.generatedWorld.sites.find(s=>s.kind==='garage'&&s.district===liftSite.district);
 boardCar(live);drive(depot.position);live.step(use);const room=genesisRoom(live,liftSite);live.step(use);
 if(live.state.genesis.elevation!==-4.8)throw Error('Lift did not enter maintenance level');snapshot('underground');
 for(const p of lift.rooms[0].route)genesisWalk(live,[p[0],p[2]]);live.step(use);
 for(const p of [...lift.rooms[0].route].reverse())genesisWalk(live,[p[0],p[2]]);live.step(use);leaveRoom(room,liftSite);
 boardCar(live);drive([0,24]);live.step(use);useAt([3.2,24]);
});
if(live.state.genesis.operation!==3)throw Error('Underground operation did not conclude');
activity('multi-district road depot circuit',()=>{
 boardCar(live);for(let n=0;current()?.mode==='street';n++){if(n>8)throw Error('Road objective controller bound');const target=current();drive(target.position);if(current()?.id===target.id)throw Error('Road objective did not admit arrival '+target.id);}
 drive([0,24]);live.step(use);useAt([3.2,24]);
});
if(live.state.genesis.operation!==4||live.state.genesis.completed.length!==4)throw Error('All operations must conclude');
snapshot('complete');const replay=run.exportRun(),replayStart=performance.now();
if(restoreRun(replay).exportRun()!==replay)throw Error('Final replay diverged');
const report={rules:GENESIS_RULES,runtime:'Bun '+Bun.version,world:live.generatedWorld.contentId,ticks:live.state.tick,simulatedSeconds:live.state.tick/60,wallMs:performance.now()-start,replayMs:performance.now()-replayStart,replayBytes:new TextEncoder().encode(replay).length,continuations,travel,rows,state:live.state};
writeFileSync(out+'/route.json',JSON.stringify(report,null,2));writeFileSync(out+'/replay.json',replay);console.log(JSON.stringify({...report,state:undefined,rows:undefined},null,2));
