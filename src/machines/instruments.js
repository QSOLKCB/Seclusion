// SPDX-License-Identifier: Apache-2.0
import {SORTIE_TARGETS} from './sorties.js';
import {FRAMES} from './domain.js';
import {FREE_CITY_SITES} from '../free-city/world.js';
import {CONTRACTS} from '../free-city/domain.js';
import {patrolPose} from '../playability/actors.js';

export function machineNavigation(state) {
  const job=state.freeCity.contracts.find(c=>c.status==='ACTIVE'||c.status==='ACCEPTED');
  if(job){
    const definition=CONTRACTS.find(d=>d.template===job.template);
    const objective=job.status==='ACTIVE'?definition.objectives[job.stage]:null;
    const actor=objective?.actor&&state.encounters.find(a=>a.id===objective.actor&&a.status==='active');
    if(actor)return {title:actor.id,position:actor.position};
    if(objective?.kind==='escort'){
      const hauler=state.encounters.find(a=>a.id==='escort-hauler'&&a.status==='active');
      if(hauler)return {title:'Escort hauler',position:hauler.position};
    }
    return FREE_CITY_SITES[objective?.site??definition.issuer];
  }
  const kind=state.mode==='air'?'air':'road';
  if(state.sorties?.[kind].hp){
    const target=SORTIE_TARGETS[kind];
    return {title:target.title,position:[target.position[0],target.position[2]]};
  }
  return FREE_CITY_SITES[kind==='air'?'vtol-market':'garage09'];
}

// Positions in metres relative to the vehicle. A marker above the centre
// represents a contact ahead of the pilot; off-scale navigation stays on the rim.
function scopePoint(position,s,radius) {
  const dx=position[0]-s.position[0],dz=position[1]-s.position[1];
  const heading=s.playability?(s.mode==='air'?s.aircraft.yaw:s.vehicle.yaw):s.yaw;
  const cos=Math.cos(heading),sin=Math.sin(heading);
  const x=dx*cos-dz*sin,y=dz*cos+dx*sin;
  const distance=Math.hypot(x,y),scale=34/Math.max(distance,radius);
  return {x:898+x*scale,y:497+y*scale,distance};
}

export function drawMachineInstruments(g,state,build,mission=null) {
  const scope=build.instruments==='scope',radius=scope?72:30;
  const hull=state.mode==='air'?state.aircraft.hull:state.vehicle.hull;
  const nav=mission?.destination??machineNavigation(state),destination=scopePoint(nav.position,state,radius);
  g.fillStyle='#11262c';g.beginPath();g.arc(898,497,39,0,Math.PI*2);g.fill();
  g.strokeStyle=hull<35?'#f18165':'#75aa9d';g.lineWidth=2;g.stroke();
  g.beginPath();g.moveTo(898,493);g.lineTo(895,501);g.lineTo(901,501);g.closePath();g.fillStyle='#e7ece7';g.fill();
  g.fillStyle='#ffd285';g.fillRect(destination.x-3,destination.y-3,6,6);
  if(scope){
    g.fillStyle='#ee8268';
    const blip=position=>{const p=scopePoint(position,state,radius);if(p.distance<=radius)g.fillRect(p.x-2,p.y-2,4,4);};
    if(mission){
      for(const contact of mission.contacts)blip(contact);
    }else{
      for(const kind of ['road','air']){
        if(state.sorties?.[kind].hp){const p=SORTIE_TARGETS[kind].position;blip([p[0],p[2]]);}
      }
      state.patrols.forEach((p,i)=>{if(p.hp){const pose=patrolPose(state,i);blip([pose[0],pose[2]]);}});
      state.encounters.forEach(n=>{if(n.hp&&n.status==='active'&&n.id!=='escort-hauler')blip(n.position);});
    }
  }
  g.fillStyle='#ffdb9c';g.font='12px monospace';g.textAlign='right';
  g.fillText((nav.title??nav.label)+' · '+Math.round(destination.distance)+' m',855,488);
  g.fillStyle=hull<35?'#ff886e':'#ace3d0';g.fillText('HULL '+hull+'% · '+(scope?'SCOPE':'BEACON')+' '+radius+' m',855,506);
  g.textAlign='left';
}

export const machineTitle = id => FRAMES.find(f=>f.id===id)?.title??id;
