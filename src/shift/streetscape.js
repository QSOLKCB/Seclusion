// SPDX-License-Identifier: Apache-2.0
import * as T from '../../vendor/three/build/three.module.min.js';
import {pavement,shopfronts,transit} from './afterglow.js';
import {width, BELT, BELT_WIDTH} from './world.js';

const neon = [0xff694a,0x75dfff,0xfc5682,0xb59aff,0xff9753,0x85ceff,0x56ffe8,0x80ecff,
  0xff9c56,0xfb5388,0xffc35e,0x67f3d7,0xf59c87,0xff535d,0x87baff,0x64f5dc];

// One native canvas per original material, no image loads or per-frame uploads.
export function paint(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
function asphalt(road) {
  return paint(1024,1024,(g,w,h)=>{
    let seed=31;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const rect=(x,y,a,b,fill)=>{g.fillStyle=fill;g.fillRect(x,y,a,b);};
    rect(0,0,w,h,road?'#222039':'#383144');
    for(let i=0;i<5000;i++){
      rect(random()*w,random()*h,random()*30+1,random()*2,
        random()<.5?'#13122844':'#a1a0bf1b');
    }
    if (road) {
      for(const side of [-1,1]){
        const x=d=>w/2+side*d;
        const gloss=g.createLinearGradient(x(0),0,x(512),0);
        gloss.addColorStop(0,'#ff906020');
        gloss.addColorStop(.38,'#de508922');
        gloss.addColorStop(.81,'#28213733');
        gloss.addColorStop(.92,side===1?'#ff427737':'#00bbaa49');
        gloss.addColorStop(1,'#00000036');
        rect(x(0),0,side*w/2,h,gloss);
        rect(x(7)-3,0,6,h,'#ffb052');
        rect(x(484)-3,0,6,h,'#c9b7c0');
        for(let i=0;i<4;i++) {
          rect(x(234)-3,256*i,6,108,'#dcd2cb');
          rect(x(387)-2,256*i,4,108,'#dcd2cb');
          rect(x(503)-6,256*i,12,182,side===1?'#ff6d85':'#62e8f1');
        }
        for(let i=0;i<500;i++) {
          const lane=80+Math.floor(random()*4)*84;
          rect(x(lane+random()*42),random()*h,random()*5,random()*h,'#0c071813');
        }
        for(let i=0;i<1000;i++)rect(x(390+random()*120),random()*h,random()*3,random()*140,'#fff1e01a');
      }
    } else {
      for (let i=0;i<w;i+=256) {
        rect(0,i,w,3,'#232137');rect(i,0,3,h,'#232137');
        rect(0,i+4,w,2,'#473e57');rect(i+4,0,2,h,'#473e57');
      }
    }
    const pixels=g.getImageData(0,0,w,h), data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      const v=(random()-.5)*18;
      for(let c=0;c<3;c++)data[i+c]+=v;
    }
    g.putImageData(pixels,0,0);
  });
}

function sky(detail) {
  return new T.Mesh(new T.SphereGeometry(940,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{detail},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      uniform float detail;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(dir);
        float t=max(0.,n.y);
        vec3 c=mix(vec3(1.,.54,.38),vec3(.73,.29,.49),smoothstep(.0,.19,t));
        c=mix(c,vec3(.19,.13,.36),smoothstep(.13,.48,t));
        c=mix(c,vec3(.034,.052,.16),smoothstep(.32,.74,t));
        float d=length(n-normalize(vec3(-.065,.165,-1.)));
        c+=vec3(.34,.24,.02)*exp(-d*6.);
        if(d<.096 && (t>.15||fract(t*63.)>.23))c=vec3(1.,.68+t, .15+2.*t);
        if(detail>.5){
          vec2 p=vec2(atan(n.x,n.z)*3.,t*33.);
          float cloud=.55*noise(p)+.3*noise(p*2.7)+.15*noise(p*6.);
          c+=vec3(.28,.11,.055)*exp(-d*4.);
          c=mix(c,mix(vec3(.91,.32,.32),vec3(.14,.065,.27),smoothstep(.12,.54,t)),
            .74*smoothstep(.48,.71,cloud)*smoothstep(.03,.21,t));
          c+=vec3(.24,.13,.05)*smoothstep(.53,.68,cloud)*(1.-smoothstep(.65,.72,cloud));
          c+=vec3(.09,.08,.015)*(1.-smoothstep(.08,.19,d));
          c+=.022*(hash(gl_FragCoord.xy)-.5);
        }
        float stars=fract(sin(dot(floor(n*510.),vec3(56.2,94.4,30.1)))*251.2);
        if(stars>.997)c+=smoothstep(.26,.65,t)*.42;
        gl_FragColor=vec4(c,1.);
      }`
  }));
}

// World-space windows remain the same size on a four-storey depot and a tower.
// Colours below are authored in display space, like the painted skyline.
function facades(detail){
  const shops=shopfronts(paint);
  const material=new T.ShaderMaterial({
    uniforms:{shops:{value:shops},detail},
    vertexShader:`varying vec3 point,face,tint; varying float frontage;
      void main(){
        point=(instanceMatrix*vec4(position,1.)).xyz;
        face=normal;tint=instanceColor;
        float span=abs(face.x)>.5?instanceMatrix[2].z:instanceMatrix[0].x;
        frontage=(uv.x*max(1.,floor(span/10.))+
          floor(mod(abs(instanceMatrix[3].x+instanceMatrix[3].z),8.)))/8.;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`varying vec3 point,face,tint; varying float frontage;
      uniform sampler2D shops;
      uniform float detail;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        float range=distance(cameraPosition,point);
        vec2 uv=vec2(point.x+point.z,point.y)/vec2(2.3,3.75);
        vec2 p=fract(uv);
        float light=hash(floor(uv));
        float band=hash(vec2(floor(uv.y),floor(uv.x*.1)));
        vec3 c=mix(vec3(.059,.065,.15),vec3(.23,.19,.29),.5+.5*face.x);
        c+=vec3(.1,.043,.05)*smoothstep(2.,55.,point.y);
        vec3 accent=sqrt(tint);
        if(p.y<.13 || p.x<.052)c*=.5;
        if(p.y>.25 && p.y<.81 && p.x>.11){
          c*=.60;
          if(light>.77||band>.84)c+=mix(vec3(.95,.57,.32),accent,band)*(.26+light*.59);
          if(p.y>.76)c+=.14;
        }
        if(point.y<4.5){
          c=vec3(.08,.08,.145)+accent*(.035+.28*p.y);
          if(p.x<.13)c*=.2;
        }
        if(detail>.5 && range<380.){
          float side=point.x+point.z;
          float rib=fract(side/11.5);
          vec3 lit=c;
          if(p.y>.25 && p.y<.81){
            if(p.x<.22 || abs(p.x-.61)<.018)lit*=.43;
            lit+=vec3(.18,.08,.04)*smoothstep(.42,.85,p.y);
            if(fract(point.y*3.)<.19)lit*=.79;
          }
          if(p.y<.055)lit+=.09*accent;
          if(rib<.041)lit=vec3(.07,.06,.14);
          if(rib<.013 && band>.57)lit=accent*.94;
          if(point.y<4.5){
            vec2 shop=vec2(frontage,point.y/4.5);
            lit=sqrt(texture2D(shops,shop).rgb)+accent*.065;
          }else if(point.y<8.){
            lit+=accent*exp(-(point.y-4.5)*1.45)*.72;
          }
          c=mix(lit,c,smoothstep(190.,380.,range));
        }
        if(abs(face.y)>.5)c=vec3(.23,.18,.29);
        c=mix(c,vec3(.78,.395,.48),smoothstep(35.,680.,range));
        gl_FragColor=vec4(c,1.);
      }`
  });
  material.map=shops;
  return material;
}

// Bake fixed transforms by material. Bounding spheres are derived by Three
// from the complete instance set. Simulation never reads these meshes.
function batch(scene, geometry, material, tiled=true) {
  const groups=new Map();
  return {
    add(x,y,z,w,h,d,color=0xffffff,yaw=0,pitch=0){
      const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
      m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
      // Partition by centre for submission, never for visibility. Three
      // computes each batch sphere from all its transformed vertices, so a
      // facade, rail or road crossing a tile boundary still gets drawn.
      const key=tiled ? Math.floor(x/384)+','+Math.floor(z/384) : 'all';
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push([m,color]);
    },
    finish(){
      for (const records of groups.values()){
        const mesh=new T.InstancedMesh(geometry,material,records.length);
        records.forEach(([m,color],i)=>{
          mesh.setMatrixAt(i,m);
          mesh.setColorAt(i,new T.Color(color));
        });
        scene.add(mesh);
      }
    }
  };
}
function billboard(label) {
  return paint(512,96,(g,w,h)=>{
    g.fillStyle='#140e26';g.fillRect(0,0,w,h);
    g.strokeStyle='#fff';g.lineWidth=4;g.strokeRect(6,6,w-12,h-12);
    g.fillStyle='#fff';g.font='italic 900 66px sans-serif';
    g.textAlign='center';g.fillText(label,256,72,415);
    for(const x of [17,470])for(let i=0;i<6;i++)g.fillRect(x,18+i*11,25,6);
  });
}

export function buildStreets(scene,world) {
  scene.fog=new T.Fog(0xc7657a,38,680);
  const detail={value:1},clock={value:0},dome=sky(detail);
  scene.add(dome);
  const floor=asphalt(false);
  floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(128,128);
  const ground=new T.Mesh(new T.PlaneGeometry(4096,4096,64,64),new T.MeshBasicMaterial({map:floor}));
  ground.rotation.x=-Math.PI/2;
  scene.add(ground);
  const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry();
  const wall=batch(scene,cube,facades(detail));
  const stacks=batch(scene,new T.CylinderGeometry(.38,.5,1,10),new T.MeshBasicMaterial());
  const trim=batch(scene,cube,new T.MeshBasicMaterial());
  const street=batch(scene,plane,pavement(asphalt(true),detail));
  const junction=batch(scene,plane,pavement(paint(512,512,(g,w,h)=>{
    g.fillStyle='#25233b';g.fillRect(0,0,w,h);
    g.strokeStyle='#bc7e56';g.lineWidth=3;g.strokeRect(42,42,428,428);
    g.clip(new Path2D('M42 42 H470 V470 H42 Z'));
    for(let i=-512;i<512;i+=84){
      g.beginPath();g.moveTo(i,0);g.lineTo(i+512,512);
      g.moveTo(i,512);g.lineTo(i+512,0);g.stroke();
    }
  }),detail));
  const markings=batch(scene,plane,new T.MeshBasicMaterial());
  const signs=['ARCADE','TURBINE','MOTEL','TRANSIT','NOVA','DRIVE','RADIO 09','BAZAAR']
    .map(s=>batch(scene,plane,new T.MeshBasicMaterial({map:billboard(s)}),false));
  // Backlit blade signs above the pavement, over the cab clearance.
  const blades=['CLUB','WAVE','BEDS','TAPE'].map(word=>{
    const art=paint(96,384,(g,w,h)=>{
      g.fillStyle='#110d25';g.fillRect(0,0,w,h);
      g.strokeStyle='white';g.lineWidth=4;g.strokeRect(4,4,w-8,h-8);
      g.fillStyle='white';g.textAlign='center';g.font='900 68px monospace';
      g.shadowColor='white';g.shadowBlur=9;
      for(let j=0;j<4;j++)g.fillText(word[j],48,86+68*j);
      for(let i=0;i<3;i++)g.fillRect(21,318+i*13,54,5);
    });
    return batch(scene,plane,new T.MeshBasicMaterial({map:art}),false);
  });
  const flat=(b,x,z,w,d,yaw=0,tint=0xffffff,y=.025)=>b.add(x,y,z,w,d,1,tint,yaw,-Math.PI/2);
  for (const [i,x] of world.axes.entries()) {
    const w=width(i);
    for (const [j,z] of world.axes.entries()) {
      const d=width(j);
      flat(junction,x,z,w,d,0,0xffffff,.018);
      if (j===16) continue;
      const end=world.axes[j+1]-width(j+1)/2,start=z+d/2;
      const n=Math.ceil((end-start)/40), len=(end-start)/n;
      for (let k=0;k<n;k++) {
        const p=start+(k+.5)*len;
        flat(street,x,p,w,len);
        flat(street,p,x,w,len,Math.PI/2);
      }
      for(const p of [start+2,end-2]){
        for(let k=-4;k<=4;k++){
          flat(markings,x+k*w/10,p,w/18,2.5,0,0xc6b2b5,.041);
          flat(markings,p,x+k*w/10,2.5,w/18,0,0xc6b2b5,.041);
        }
      }
    }
  }

  for (const [i,[x,z]] of BELT.entries()){
    const [u,v]=BELT[(i+1)%4], dx=u-x,dz=v-z;
    const n=60, length=Math.hypot(dx,dz)/n;
    for (let k=0;k<n;k++) {
      const t=(k+.5)/n;
      flat(street,x+t*dx,z+t*dz,BELT_WIDTH,length,Math.atan2(dx,dz),0xffc898,.049);
    }
  }
  for (const {center:[x,y,z],size:[w,h,d],style,id} of world.boxes) {
    if (style<0) {
      trim.add(x,y,z,w,h,d,0x231d36);
      trim.add(x,h-.6,z,w+.02,.5,d+.02,0xff774e);
      continue;
    }
    const color=neon[style], side=id%2?1:-1;
    wall.add(x,y,z,w,h,d,color);
    trim.add(x,5,z,w+.6,.85,d+.6,0x15142a);
    trim.add(x,4.52,z,w+.5,.16,d+.5,color);
    trim.add(x,h,z,w+.12,.38,d+.12,id%3===0?color:0x302c45);
    trim.add(x,h+1,z,w*.75,2,d*.73,0x211c39);
    if (style%4===0 && id%3===0) {
      // Distinctive silhouettes along the industrial western shore.
      for(const end of [-1,1]) {
        const px=x+end*w*.22;
        stacks.add(px,h+16,z,6,32,6,0x34263d);
        for(const level of [19,25,31])stacks.add(px,h+level,z,5.3,1.8,5.3,color);
      }
    } else if ((style===7 || style===11 || style===15) && id%4===0){
      trim.add(x,h+13,z,2,26,3,0x302943);
      trim.add(x+7,h+25,z,32,2,3,color);
      trim.add(x+20,h+19,z,.3,12,.3,0x17132d);
      trim.add(x+20,h+13,z,3,2,3,color);
    } else if (h>=48) {
      trim.add(x,h+6,z,w*.58,12,d*.54,0x332b49);
      trim.add(x,h+20,z,.6,18,.6,0x222039);
      trim.add(x,h+29,z,1.5,1,1.5,0xff4252);
      for (const s of [-1,1]) trim.add(x+s*(w/2-.35),y+3,z+side*d/2,.7,h-6,.7,color);
    }
    if(h>=12 && id%3!==1){
      const label=blades[id%4],tint=[0xff518c,0xffb144,0x44efff,0xcb89ff][id%4];
      const px=x-side*(w/2+1.7);
      trim.add(px,10,z,3.5,10,.44,0x1b142d);
      for(const s of [-1,1])label.add(px,10,z+s*.24,3.4,9.9,1,tint,s<0?Math.PI:0);
    }
    const sign=signs[(style+id)%signs.length];
    const level=Math.min(8.4,h-2);
    sign.add(x,level,z+side*(d/2+.12),21,4,1,color,side<0?Math.PI:0);
    sign.add(x+side*(w/2+.12),level,z,21,4,1,color,side*Math.PI/2);
    // Cantilevered lamps attach to buildings, leaving the pavement open.
    for (const s of [-1,1]) {
      trim.add(x+s*w/2,7,z+d*.39,8,.22,.36,0x16142a);
      trim.add(x+s*(w/2+3),6.82,z+d*.39,2.3,.16,.34,0xffdda8);
    }
  }
  // Elevated light rail over the central junctions. All beams clear the cab.
  const lines=[-1690,-840,-134,650,1600];
  const updateTransit=transit(scene,lines,clock,detail);
  for(const z of lines){
    trim.add(0,14,z,4096,2,6,0x231831);
    for (const side of [-1,1]) {
      trim.add(0,14.4,z+side*3,4096,.26,.2,0xff6479);
      trim.add(0,13.1,z+side*3,4096,.13,.2,0x6cfaf3);
      for (let x=-1900;x<2000;x+=200)
        signs[3].add(x+100,12,z+side*3.1,20,3.6,1,0x91f6ff,side<0?Math.PI:0);
    }
  }
  for(const b of [wall,stacks,trim,street,junction,markings,...signs,...blades]) b.finish();
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  return (camera,tick,retro)=>{
    dome.position.copy(camera.position);
    detail.value=retro?0:1;
    clock.value=reduced?.matches?0:tick/60;
    updateTransit();
  };
}
