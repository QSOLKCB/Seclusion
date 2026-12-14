// SPDX-License-Identifier: Apache-2.0
// Presentation only. Reconstruct the newest eight wrecks from accepted
// events on every draw. A seek, pause or view replacement needs no FX clock.
import * as T from '../../vendor/three/build/three.module.min.js';
import {makeCar} from './vehicles.js';

const WRECKS=8, gravity=9.81;
const unit=x=>Math.max(0,Math.min(1,x));

// Break the same original body triangles seen on the street into rigid
// islands. The tyre volumes follow the wheel centres in vehicles.js.
function island(p,i,radius) {
  const x=(p[i]+p[i+3]+p[i+6])/3;
  const y=(p[i+1]+p[i+4]+p[i+7])/3;
  const z=(p[i+2]+p[i+5]+p[i+8])/3;
  const side=Math.sign(x), axle=z<0?-1.18:1.16;
  const tyre=j=>p[j]*side>.73 && Math.hypot(p[j+1]-radius,p[j+2]-axle)<radius+1e-6;
  if (tyre(i) && tyre(i+3) && tyre(i+6))return 6+Number(x>0)+2*Number(z>0);
  if (y>1) return 1;             // roof, glass, roof furniture
  if (Math.abs(z)>.86) return z<0?2:3;
  if (Math.abs(x)>.54) return x<0?4:5;
  return 0;                       // floor pan
}
function fracture(model,variant,pool,metal) {
  const car=makeCar(model,variant);
  const sections=Array.from({length:10},()=>({positions:[],colors:[]}));
  for (const {geometry,material} of car.children) {
    const p=geometry.attributes.position.array, c=geometry.attributes.color.array;
    for (let i=0;i<p.length;i+=9) {
      const part=sections[island(p,i,model==='ram'?.41:.36)];
      for (let j=i;j<i+9;j++) {
        part.positions.push(p[j]);
        part.colors.push(c[j]);
      }
    }
    geometry.dispose();
    material.dispose();
  }
  return sections.map(({positions,colors},index)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeBoundingBox();
    const centre=g.boundingBox.getCenter(new T.Vector3());
    const half=g.boundingBox.getSize(new T.Vector3()).multiplyScalar(.5);
    g.translate(-centre.x,-centre.y,-centre.z);
    g.computeVertexNormals();
    return {centre,half,mesh:pool('wreck-'+model+'-'+variant+'-'+index,g,WRECKS,metal)};
  });
}

// Vertical travel relative to the resting contact patch, with damped
// rebounds. Horizontal drag and rotation are sampled at the same age.
function height(t,up,start) {
  const down=Math.sqrt(up*up+2*gravity*start);
  const first=(up+down)/gravity;
  if(t<=first)return start+t*(up-gravity*t/2);
  t-=first;
  for(let v=down*.38;v>.3;v*=.38) {
    if(t<=2*v/gravity)return t*(v-gravity*t/2);
    t-=2*v/gravity;
  }
  return 0;
}

export function effects(scene) {
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const pose=new T.Object3D(), color=new T.Color(), direction=new T.Vector3();
  const up=new T.Vector3(0,1,0), meshes=[];
  const light=new T.MeshBasicMaterial();
  const metal=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.23});
  function pool(name,geometry,capacity,material=light) {
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,color);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    mesh.visible=false;
    scene.add(mesh);
    meshes.push(mesh);
    return mesh;
  }
  const shells=new Map();
  for (const model of ['cab','traffic','ram','gunner']) {
    const count=model==='traffic'?4:1;
    shells.set(model,Array.from({length:count},(_,i)=>fracture(model,i,pool,metal)));
  }
  const beam=new T.CylinderGeometry(1,1,1,6);
  const rays=pool('rays',beam,64), halos=pool('halos',beam,64,glow);
  const ringShape=new T.TorusGeometry(1,.045,4,24);
  const rings=pool('rings',ringShape,24);
  const wake=pool('wake',ringShape,WRECKS,glow);
  const sparks=pool('sparks',new T.OctahedronGeometry(),512);
  const flame=pool('flame',new T.IcosahedronGeometry(),WRECKS*14,
    new T.MeshLambertMaterial({emissive:0xaa2903}));
  const bloom=pool('bloom',new T.IcosahedronGeometry(1,1),WRECKS*2,glow);
  const smoke=pool('smoke',new T.DodecahedronGeometry(),WRECKS*9,
    new T.MeshLambertMaterial({transparent:true,opacity:.58,depthWrite:false}));
  const soot=pool('soot',new T.CircleGeometry(1,13),WRECKS*4,
    new T.MeshBasicMaterial({transparent:true,opacity:.54,depthWrite:false}));

  function put(mesh,x,y,z,w,h,d,tint) {
    if (mesh.count>=mesh.instanceMatrix.count) return;
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count,pose.matrix);
    mesh.setColorAt(mesh.count++,color.setHex(tint));
  }
  function wreck(event,t,quiet,eye) {
    const {position:[x,z],model,yaw=0,speed=0,variant=0}=event;
    const parts=shells.get(model)?.[variant];
    if (!parts) return; // Earlier recordings do not identify a body.
    const co=Math.cos(yaw),si=Math.sin(yaw),drag=quiet?0:1-Math.exp(-1.6*t);
    const shrink=unit((2-t)*2);
    for(const [i,{centre:p,half,mesh}] of parts.entries()) {
      const tyre=i>=6;
      const spin=quiet?0:Math.min(t,1.25);
      const lift=quiet?0:i===0?1.5:i===1?6.6:3.4+(i*7%5)*.66;
      const dx=p.x*(1+drag*(tyre?4:2.2)), dz=p.z*(1+drag*1.6)-speed*.15*drag;
      const px=x+co*dx+si*dz, pz=z+co*dz-si*dx;
      if (eye && Math.hypot(px-eye[0],pz-eye[1])<1.8) continue;
      pose.rotation.set(tyre?-spin*12:spin*(i%3-1)*2.6,yaw+(i%2?1:-1)*drag*(tyre?.4:1.4),
        tyre?0:spin*(i%2?3:-2.8),'YXZ');
      // The support of each rotated local box along world up prevents
      // tumbling panels from sinking into the road when they land.
      pose.scale.set(1,1,1);
      pose.updateMatrix();
      const m=pose.matrix.elements;
      const base=tyre?half.y:Math.abs(m[1])*half.x+Math.abs(m[5])*half.y+Math.abs(m[9])*half.z;
      const y=.05+shrink*(base+height(quiet?0:t,lift,Math.max(0,p.y-half.y)));
      const shade=t<.25?0xffffff:t<.85?0xca9b89:0x76647b;
      put(mesh,px,y,pz,shrink,shrink,shrink,shade);
    }
  }

  function bolt(event,age,quiet) {
    const {position:[x,z],from:[a,b],weapon='pulse',kind}=event;
    const hostile=kind==='incoming', heavy=!hostile&&weapon==='nova', arc=!hostile&&weapon==='arc';
    const tint=hostile?0xff234f:heavy?0xff9820:arc?0xbf6fff:0x6afffb;
    const length=Math.hypot(x-a,z-b);
    if (length<.01) return;
    const dx=(x-a)/length,dz=(z-b)/length;
    if(weapon==='comet'){
      // A brief head and a fading exhaust ribbon trace each resolved lock.
      const t=quiet?1:Math.min(1,(age+1)/6), fade=1-age/18;
      pose.rotation.set(0,0,0);
      for(let i=0;i<=12;i++){
        const f=t*(1-i/14), r=(.28-i*.014)*fade;
        const y=1.2+(quiet?0:2.6*f*(1-f));
        put(sparks,a+dx*length*f,y,b+dz*length*f,r,r,r,i?0xafff54:0xffffff);
        if(!quiet && !(i%3))put(bloom,a+dx*length*f,y,b+dz*length*f,r*3,r*3,r*3,0xbcff40);
      }
      return;
    }
    const strength=unit(1-age/(heavy?9:5));
    const radius=(heavy?.116:arc?.041:.054)*strength;
    const start=Math.min(length*.24,1.64),end=hostile?length-start:length;
    const steps=arc&&!quiet?7:1;
    // Alternate between the cab's two emitters. End at the accepted hit
    // point, so the embellishment has no bearing on targeting.
    const side=hostile?0:(event.tick%2?1:-1)*Math.min(.6,.16*length);
    let u=a+start*dx-side*dz, v=b+start*dz+side*dx, y=1.08;
    for (let i=1;i<=steps;i++) {
      const f=i/steps,range=start+(end-start)*f;
      const kink=i<steps ? Math.min(.72,length*.05)*(i%2?1:-1) : 0;
      const offset=kink-side*(1-f);
      const px=a+range*dx+offset*dz,pz=b+range*dz-offset*dx,py=1.2+kink*.38;
      direction.set(px-u,py-y,pz-v);
      const len=direction.length();
      pose.quaternion.setFromUnitVectors(up,direction.divideScalar(len));
      put(rays,(u+px)/2,(y+py)/2,(v+pz)/2,radius,len,radius,tint);
      if(!quiet)put(halos,(u+px)/2,(y+py)/2,(v+pz)/2,radius*2.6,len,radius*2.6,tint);
      u=px;v=pz;y=py;
    }
    if (heavy && !quiet) for(let i=0;i<3;i++) {
      const f=.14+i*.28+age*.03;
      const dist=start+(length-start)*f;
      const size=(.24+i*.13)*strength;
      pose.rotation.set(0,Math.atan2(dx,dz),0);
      put(rings,a+dx*dist-side*dz*(1-f),1.08+.12*f,b+dz*dist+side*dx*(1-f),size,size,size,0xffdf74);
    }
  }

  function burst(event,age,quiet,eye) {
    const {kind,position:[x,z],tick}=event, blast=kind==='blast';
    const life=blast&&event.model?120:30;
    const t=age/60, fade=unit((life-age)/24);
    const near=eye?unit((Math.hypot(x-eye[0],z-eye[1])-1)/5):1;
    if(blast) {
      wreck(event,t,quiet,eye);
      pose.rotation.set(-Math.PI/2,0,0);
      for(let i=0;i<4;i++)
        put(soot,x+.7*Math.cos(i*4),.054,z+.7*Math.sin(i*4),(2-i*.2)*fade,1.55*fade,1,0x0d0812);
      if(quiet || !near)return;
      const radius=near*(1.4+Math.sin(Math.min(1,t*2)*Math.PI))*unit(1.2-t*1.8)*fade;
      if(radius>0) {
        put(bloom,x,1.1+t,z,radius*1.34,radius*1.46,radius*1.34,0xff6712);
        for(let i=0;i<14;i++) {
          const a=i*2.4, r=(.38+.065*(i%6))*radius, size=radius*(.52-(i%4)*.06);
          pose.rotation.set(a*.27,t*3,a-t);
          put(flame,x+r*Math.sin(a),.71+.21*(i%3)+t*(1+i%5),z+r*Math.cos(a),
            size,size*(1+t),size,i%3===0?0xfff294:i%3===1?0xff991b:0xff400c);
        }
        pose.rotation.set(-Math.PI/2,0,0);
        if(t<.33) {
          const ring=near*(1+10*t);
          put(wake,x,.11,z,ring,ring,.31,0xff9838);
        }
      }
      for(let i=0;i<9;i++) {
        const a=i*2.4, elapsed=t-.065*i;
        if(elapsed<=0) continue;
        const r=(.5+elapsed)*near, size=r*fade*(.71+i%3*.21)*unit(elapsed*7);
        pose.rotation.set(a,elapsed,a);
        put(smoke,x+r*Math.cos(a)+elapsed,.84+elapsed*(2.5+i%4),z+r*Math.sin(a),
          size,size*1.16,size,i%2?0x332c44:0x6a4c53);
      }
    }
    if (quiet) return;
    // Radial sparks followed by a slower plume of embers. The event tick
    // varies the fan without introducing render-order or wall-time state.
    for (let i=0;i<(blast?40:10);i++) {
      const a=i*2.4+tick*.41, ember=blast && i>=28;
      const life=ember?1.9:blast?.49+i%5*.086:.28+i%3*.08;
      if(t>=life)continue;
      const distance=(ember?1:blast?6:2)*(.14+t)*(1+i%3*.38);
      const vy=ember?3+(i%4):2+i%7;
      const y=.76+.14*(i%5)+t*vy-(ember?0:gravity*t*t/2);
      const size=(1-t/life)*(blast?.099:.059);
      const px=x+distance*Math.sin(a),pz=z+distance*Math.cos(a);
      if(eye && Math.hypot(px-eye[0],pz-eye[1])<.95)continue;
      pose.rotation.set(Math.atan2(distance,.14+t*(vy-gravity*t)),a,0,'YXZ');
      put(sparks,px,y,pz,size,
        size*(ember?1.6:5),size,i%3?0xffb431:0xfff7b7);
    }
  }

  return state=>{
    const quiet=reduced?.matches;
    const eye=state.vehicle?.hull===0?null:state.vehicle?.position;
    for(const mesh of meshes) mesh.count=0;
    let wrecks=0;
    for(let i=state.effects.length-1;i>=0;i--) {
      const event=state.effects[i],age=state.tick-event.tick;
      if(age<0)continue;
      if(event.kind==='shot'||event.kind==='incoming'||event.kind==='trail') {
        if(event.from && age<(event.weapon==='comet'?18:event.weapon==='nova'?9:5))bolt(event,age,quiet);
      } else if(event.kind==='blast') {
        if(age<(event.model?120:30) && wrecks++<WRECKS)burst(event,age,quiet,eye);
      } else if(age<30 && (event.kind==='hit'||event.kind==='impact'))burst(event,age,quiet,eye);
    }
    for(const mesh of meshes) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  };
}
