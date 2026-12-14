// SPDX-License-Identifier: Apache-2.0
import * as T from '../../vendor/three/build/three.module.min.js';
import {buildStreets, paint} from './streetscape.js';
import {makeCar} from './vehicles.js';
import {effects} from './destruction.js';
import {waitingRiders} from './riders.js';
import {KITS} from './fares.js';
import {sightLine} from './aim.js';

function halo() {
  return paint(128,128,g=>{
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#ffffff');grad.addColorStop(.38,'#ffffff80');grad.addColorStop(1,'#ffffff00');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
}
function light(map,color,width,depth,x,z,opacity) {
  const material=new T.MeshBasicMaterial({map,color,opacity,transparent:true,depthWrite:false,
    blending:color?T.AdditiveBlending:T.NormalBlending});
  const spot=new T.Mesh(new T.PlaneGeometry(width,depth),material);
  spot.rotation.x=-Math.PI/2;spot.position.set(x,.058,z);
  return spot;
}

function vehicle(kind,variant,glow) {
  const car=makeCar(kind,variant);
  car.add(light(glow,0,4.5,7,0,0,1));
  if(kind==='cab'){
    car.add(light(glow,0x92deff,7,15,0,-4.9,.29));
    for(const x of [-.64,.64]) car.add(light(glow,0xff2348,1.45,5,x,1.93,.65));
    car.add(light(glow,0x42d8ff,4.6,4.9,0,.2,.22));
  } else if(kind!=='traffic'){
    car.add(light(glow,0xff2444,6,7,0,0,.5));
    const marker=new T.Mesh(new T.ConeGeometry(.7,.9,4),new T.MeshBasicMaterial({color:0xff234e}));
    marker.rotation.x=Math.PI;marker.position.y=3;car.add(marker);
  }
  return car;
}

function destination() {
  const group=new T.Group(), material=new T.MeshBasicMaterial({side:T.DoubleSide});
  const ring=new T.Mesh(new T.RingGeometry(14.55,15,64),material);
  ring.rotation.x=-Math.PI/2; ring.position.y=.08;
  const haze=new T.Mesh(new T.CylinderGeometry(15,15,2,64,1,true),
    new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.14,depthWrite:false}));
  haze.position.y=1;
  const arrow=new T.Group();
  for(const side of [-1,1]) {
    const arm=new T.Mesh(new T.BoxGeometry(3.45,1,.6),material);
    arm.position.x=side*1.3;arm.rotation.z=side*.65;arrow.add(arm);
  }
  arrow.position.y=6;
  group.add(ring,haze,arrow);
  return {group, update(stop,state){
    const [x,z]=stop.position;
    group.position.set(x,0,z);
    material.color.setHex(state.carrying?0x5effe0:0xffdf38);
    haze.material.color.copy(material.color);
    arrow.rotation.y=state.vehicle.yaw;
    arrow.position.y=6+.42*Math.cos(state.tick*.09);
  }};
}

// An open-sided interior replaces the opaque exterior shell from the
// driver's eye. Keep the cowl at cab scale so it shares the street lighting.
function bonnet(){
  const group=new T.Group();
  const light=new T.MeshBasicMaterial({color:0x65ffeb});
  const paint=new T.MeshPhongMaterial({color:0xffb815,shininess:24});
  const trim=new T.MeshPhongMaterial({color:0x1e2033});
  const steel=new T.MeshPhongMaterial({color:0x535474});
  function panel(mat,x,y,z,w,h,d){
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    part.position.set(x,y,z);
    group.add(part);
  }
  panel(paint,0,.855,-1.29,1.86,.15,1.04);
  panel(trim,0,.946,-1.28,.42,.04,.9);
  for(const side of [-1,1]){
    panel(trim,side*.25,.94,-1.28,.035,.03,1);
    panel(paint,side*.84,.95,-1.31,.16,.08,1);
    panel(steel,side*.62,.973,-1.31,.255,.1,.81);
    panel(trim,side*.62,1.03,-1.31,.218,.05,.72);
    panel(light,side*.62,1.06,-1.52,.135,.015,.21);
    for(let i=0;i<6;i++)panel(steel,side*.62,1.064,-1.31+.052*i,.18,.024,.024);
  }
  return {group,light};
}

export function openView(canvas,world,initial,options={}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.08,1080);
  function dispose(){
    const owned=new Set();
    scene.traverse(node=>{
      if (node.isInstancedMesh) owned.add(node);
      if(node.material) {
        if(node.material.map)owned.add(node.material.map);
        owned.add(node.material);owned.add(node.geometry);
      }
    });
    for(const item of owned)item.dispose();
    renderer.dispose();
  }
  try {
    const sky=buildStreets(scene,world),sun=new T.DirectionalLight(0xffdbb0,2.2);
    sun.position.set(-6,10,4);
    scene.add(sun,new T.HemisphereLight(0xcde6ff,0x9979ea,2));
    const glow=halo(),cab=vehicle('cab',0,glow),goal=destination();
    const nose=bonnet(), anchor=new T.Vector3();
    scene.add(cab,nose.group,goal.group);
    // Slots retain their role on respawn. A prototype owns the shared
    // geometry and materials for each exact body and paint combination.
    const models=new Map();
    const fleet=initial.actors.map(({kind},i)=>{
      const variant=kind==='traffic'?i%4:0, key=kind+variant;
      if(!models.has(key))models.set(key,vehicle(kind,variant,glow));
      return models.get(key).clone();
    });
    scene.add(...fleet);
    const updateFX=effects(scene), riders=waitingRiders(scene,world);
    function resize(){
      const {clientWidth:w,clientHeight:h}=canvas;
      if(!w||!h)return;
      const scale=options.detail==='retro'?Math.min(1,960/w,600/h):Math.min(devicePixelRatio,1920/w,1080/h);
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    function draw(state,mode,aftermath=0){
      const wreck=!!state.offers && !state.vehicle.hull;
      const inside=mode==='cockpit' && !wreck;
      const {position:[x,z],yaw,speed}=state.vehicle;
      cab.position.set(x,0,z);cab.rotation.y=yaw;
      cab.visible=!inside && !wreck;
      nose.group.visible=inside;
      if(inside){
        nose.group.position.copy(cab.position);
        nose.group.rotation.y=yaw;
        const kit=KITS[state.weapon??'pulse'];
        nose.light.color.set(state.nextPulse-state.tick>kit.delay-4?'#ffffff':kit.color);
      }
      state.actors.forEach(({position,yaw},i)=>{
        fleet[i].position.set(position[0],0,position[1]);
        fleet[i].rotation.y=yaw;
      });
      goal.group.visible=!state.roaming && !wreck;
      goal.update(world.stops[state.target],state);
      riders(state);
      updateFX(aftermath?{...state,tick:state.tick+aftermath}:state);
      const rear=[x+Math.sin(yaw)*7,z+Math.cos(yaw)*7];
      const hood=!wreck && (mode==='hood'||!inside&&!world.clearGround([x,z],rear,.45));
      const fov=inside?sightLine(camera.aspect).fov:(camera.aspect<1?75:59)+Math.max(0,speed)*.14;
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
      if(wreck){
        const clear=world.clearGround([x,z],rear,.45);
        camera.position.set(clear?rear[0]:x,clear?4.8:9,clear?rear[1]:z);
        camera.lookAt(x,1,z);
      }else if(inside)camera.position.set(x,1.405,z);
      else if(hood)camera.position.set(x-.45*Math.sin(yaw),1.54,z-.45*Math.cos(yaw));
      else camera.position.set(rear[0],3.5,rear[1]);
      if(!wreck)camera.rotation.set(inside||hood?-.065:-.17,yaw,0,'YXZ');
      sky(camera,state.tick,options.detail==='retro');
      renderer.render(scene,camera);
      return inside?'cockpit':hood?'hood':'chase';
    }
    resize();
    function project(x,y,z){
      anchor.set(x,y,z).project(camera);
      return [(1+anchor.x)/2,(1-anchor.y)/2];
    }
    return {draw,resize,dispose,project};
  } catch(error){dispose();throw error;}
}
