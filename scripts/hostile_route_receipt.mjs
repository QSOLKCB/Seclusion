// SPDX-License-Identifier: Apache-2.0
// Public-command direct route with admitted aiming, combat and physical supplies.
import {mkdirSync,writeFileSync} from 'node:fs';
import {Seclusion,HOSTILE_RULES,restoreRun} from '../src/city/state.js';
import {encodeSave} from '../src/city/save.js';
import {actorBodies,selectHostile} from '../src/playability/actors.js';
import {hostileWeaponStats,mountedProfile} from '../src/hostile/equipment.js';
import {hostileDrops} from '../src/hostile/combat.js';
import {HOSTILE_ACTION_FORMAT} from '../src/hostile/actions.js';
import {genesisDriveRoute,genesisRoadPath,genesisWalk,genesisRoom,genesisFly,genesisUntil,boardCar} from '../src/lab/genesis-route.js';
const branch=process.env.SECLUSION_HOSTILE_BRANCH??'guild',out=process.env.SECLUSION_HOSTILE_ROUTE_OUT??'.evidence/hostile-route-'+branch,start=performance.now();mkdirSync(out,{recursive:true});
let run=new Seclusion(2096,HOSTILE_RULES),travel={ground:0,street:0,air:0},continuations=0,combatTicks=0,fighting=false;
const zero=()=>Array(10).fill(0),command=p=>Object.assign(zero(),p),use=command({4:1}),rows=[],wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
function advance(c){
 if(run.state.phase==='checkpoint'){run=Seclusion.continueHostile(run);continuations++;}
 const before=run.state,s=run.step(c);if(before.mode===s.mode)travel[s.mode]+=Math.hypot(s.position[0]-before.position[0],s.position[1]-before.position[1]);return s;
}
function fight(){
 if(fighting)return;fighting=true;
 try{for(let guard=0;guard<5000;guard++){
  const s=run.state;if(s.phase==='dead'||s.phase==='crashed')throw Error('Combat defeat at '+s.tick+' '+s.notice);
  const kind=s.mode==='air'?'air':'road',spec=s.mode==='ground'?hostileWeaponStats(s.gear.equipped):mountedProfile(s,kind),origin=[s.position[0],s.mode==='air'?s.aircraft.altitude:s.genesis.elevation+1.59,s.position[1]],w=s.mode==='ground'?s.weapon:s.playability.mounted[kind];
  const targets=actorBodies(s).filter(a=>a.group!=='neutral'&&(s.mode==='air'||a.group!=='hostile'||s.hostile.actors[a.index].classId!=='air-interceptor')).map(a=>{
   const delta=a.position.map((n,i)=>n-origin[i]),distance=Math.hypot(...delta),yaw=Math.atan2(-delta[0],-delta[2]),pitch=Math.asin(delta[1]/distance);return {a,distance,yaw,pitch};
  }).filter(t=>t.distance<spec.range-1&&Math.abs(t.pitch)<=1.3&&selectHostile(s,run.world,origin,t.yaw,t.pitch,spec.range)?.id===t.a.id).sort((a,b)=>a.distance-b.distance);
  if(!targets.length)return;
  if(!w.mag&&!w.reserve)throw Error('No '+s.mode+' ammunition at '+s.tick);
  const t=targets[0],dy=wrap(t.yaw-s.yaw),dp=t.pitch-s.pitch,aimed=Math.abs(dy)<.015&&Math.abs(dp)<.015;
  advance(command({2:Math.max(-127,Math.min(127,Math.round(dy/.004))),3:Math.max(-127,Math.min(127,Math.round(dp/.004))),5:s.mode==='ground'?0:1,6:aimed&&w.mag?1:0,7:w.mag?0:1}));combatTicks++;
 }throw Error('Combat controller budget');}finally{fighting=false;}
}
const live={get state(){return run.state;},get world(){return run.world;},get generatedWorld(){return run.generatedWorld;},get genesisObjectives(){return run.genesisObjectives;},step(c){fight();return advance(c);}};
const objective=()=>run.hostileObjectives[run.state.hostile.mission.stage],site=t=>run.generatedWorld.sites.find(s=>s.id===t.siteId);
function snapshot(name){writeFileSync(out+'/'+name+'.json',encodeSave(run));console.log(name,run.state.tick,run.state.hostile.mission.stage,run.state.health,run.state.vehicle.hull,run.state.aircraft.hull);}
function activity(label,fn){const tick=run.state.tick,path={...travel};fn();rows.push({label,ticks:run.state.tick-tick,simulatedSeconds:(run.state.tick-tick)/60,distance:Object.fromEntries(Object.keys(path).map(k=>[k,travel[k]-path[k]]))});snapshot(label);}
const drive=p=>genesisDriveRoute(live,p),walk=p=>genesisWalk(live,p);
function walkRoad(target){const plan={state:{vehicle:{position:run.state.position}},world:run.world,generatedWorld:run.generatedWorld};for(const p of genesisRoadPath(plan,target))walk(p);}
function approachRoom(goal){const room=run.generatedWorld.interiors.find(i=>i.id===goal.building||i.rooms.some(r=>Math.hypot(r.position[0]-goal.position[0],r.position[2]-goal.position[1])<.01));walkRoad([room.approach[0],room.approach[2]]);return genesisRoom(live,goal);}
function leaveRoom(room,goal){const target=room.rooms.find(r=>Math.hypot(r.position[0]-goal.position[0],r.position[2]-goal.position[1])<.01);for(const p of [...target.route].reverse())walk([p[0],p[2]]);walk([room.approach[0],room.approach[2]]);}
function boardAir(){const p=run.state.aircraft.position;for(const d of [[-2.6,0],[2.6,0],[0,2.6],[0,-2.6]]){const at=[p[0]+d[0],p[1]+d[1]];if(!run.world.queries.clearGround(at,at,.3))continue;if(Math.hypot(run.state.position[0]-at[0],run.state.position[1]-at[1])>80)walkRoad(at);else walk(at);live.step(use);if(run.state.mode==='air')return;}throw Error('Air boarding failed');}
function land(){genesisUntil(live,s=>s.aircraft.altitude<=1.3,command({8:-1}),600,'landing');live.step(use);if(run.state.mode!=='ground')throw Error('Landing rejected '+run.state.notice);}
try{
 snapshot('start');walk([3.2,24]);const action={format:HOSTILE_ACTION_FORMAT,seq:run.state.hostile.nextSequence,op:'choose',kind:'faction',item:branch,expectedTotal:0};if(!run.hostileAction(action).ok)throw Error('Faction choice failed');
 activity('road-facility',()=>{boardCar(live);drive(objective().position);live.step(use);const goal=site(objective()),room=genesisRoom(live,goal);live.step(use);if(run.state.hostile.mission.stage!==3)throw Error('Facility not complete');const drop=hostileDrops(run.state,run.hostileCatalogue).find(d=>d.id==='breaker-guardian');walk([drop.position[0],drop.position[2]]);live.step(use);if(!run.state.hostile.collected.includes('breaker-guardian'))throw Error('Physical guardian supply collection failed');leaveRoom(room,goal);boardCar(live);if(run.state.hostile.mission.stage===3)drive(objective().position);if(run.state.hostile.mission.stage!==4)throw Error('Road interception not complete');drive([0,24]);live.step(use);walk([3.2,24]);live.step(use);});
 if(run.state.hostile.mission.stage!==5)throw Error('Road extraction not complete');
 activity('aerial-interception',()=>{for(const p of [[2.6,17],[1.5,13],[0,8]])walk(p);boardAir();const target=objective();genesisFly(live,target.position,target.elevation);fight();if(run.state.hostile.mission.stage===5)live.step(zero());if(run.state.hostile.mission.stage!==6)throw Error('Air interception not complete');const pad=site(objective());genesisFly(live,pad.position,48);land();});
 activity('remote-recovery',()=>{const goal=site(objective()),room=approachRoom(goal);live.step(use);if(run.state.hostile.mission.stage!==8)throw Error('Remote record not complete');leaveRoom(room,goal);
  const target=site(objective()),lift=run.generatedWorld.lifts.find(l=>l.district===target.district),liftSite=run.generatedWorld.sites.find(s=>s.lift===lift.id&&s.kind==='underground-access'),entrance=approachRoom(liftSite);live.step(use);if(run.state.genesis.elevation!==-4.8)throw Error('Lift entry failed');for(const p of lift.rooms[0].route)walk([p[0],p[2]]);live.step(use);if(run.state.hostile.mission.stage!==9)throw Error('Cipher recovery failed');for(const p of [...lift.rooms[0].route].reverse())walk([p[0],p[2]]);live.step(use);leaveRoom(entrance,liftSite);});
 activity('extraction',()=>{boardAir();genesisFly(live,[5,-23.4],48);land();for(const p of [[0,8],[1.5,13],[2.6,17],[3.2,24]])walk(p);live.step(use);});
 if(!run.state.hostile.mission.completed)throw Error('Mission did not complete');
 const replay=run.exportRun(),restoreStart=performance.now();if(restoreRun(replay).exportRun()!==replay)throw Error('Final replay mismatch');
 const report={rules:HOSTILE_RULES,branch,runtime:'Bun '+Bun.version,ticks:run.state.tick,simulatedSeconds:run.state.tick/60,wallMs:performance.now()-start,replayMs:performance.now()-restoreStart,replayBytes:new TextEncoder().encode(replay).length,combatTicks,continuations,travel,rows,state:run.state};
 writeFileSync(out+'/replay.json',replay);writeFileSync(out+'/route.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,state:undefined},null,2));
}catch(error){writeFileSync(out+'/failure.json',JSON.stringify({error:String(error),fault:run.fault?String(run.fault):null,tick:run.state.tick,state:run.state},null,2));writeFileSync(out+'/before-failure.json',encodeSave(run));throw error;}
