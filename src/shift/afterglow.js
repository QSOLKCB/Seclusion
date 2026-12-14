// SPDX-License-Identifier: Apache-2.0
// Street lighting is painted in display space. No reflection camera,
// shadow maps, post-processing chain or additional simulation actors.
import * as T from '../../vendor/three/build/three.module.min.js';

export function pavement(map,detail){
  const material=new T.ShaderMaterial({
    uniforms:{paving:{value:map},detail},
    vertexShader:`
      varying vec3 point;
      varying vec2 st;
      varying vec3 shade;
      void main(){
        point=(instanceMatrix*vec4(position,1.)).xyz;
        st=uv;
        shade=sqrt(instanceColor);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      uniform sampler2D paving;
      uniform float detail;
      varying vec3 point;
      varying vec2 st;
      varying vec3 shade;
      float grain(vec2 p){
        vec3 q=fract(p.xyx*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 ray=point-cameraPosition;
        float d=length(ray);
        vec3 c=sqrt(texture2D(paving,st).rgb)*shade;
        if(detail>.5 && d<125.){
          // Broken streaks in the direction of the setting sun and
          // the shop lights. The noise stays attached to the asphalt.
          vec3 v=normalize(ray);
          float line=grain(floor(point.xz*vec2(1.6,16.)));
          float fleck=grain(floor(point.zx*vec2(2.3,18.)));
          float grit=mix(line,fleck,abs(v.x));
          float pool=grain(floor(point.xz*vec2(.55,2.)));
          float wet=(.24+grit*.75+pool*.25)*(1.-smoothstep(45.,125.,d));
          float glint=abs(v.x+.065+(grit-.5)*.18);
          float sun=(1.-smoothstep(.0,.18,glint)) * max(0.,-v.z);
          float span=abs(sin(13.*atan(v.x,v.z)+grit*.57));
          float strip=pow(span,16.);
          vec3 neon=mix(vec3(.02,.61,.87),vec3(1.,.035,.32),smoothstep(-.2,.2,sin(8.*atan(v.x,v.z))));
          c*=.84+.16*grit;
          c+=wet*(sun*vec3(.83,.39,.14)+(.08+.44*strip)*neon)*smoothstep(2.,14.,d)*.86;
        }
        gl_FragColor=vec4(mix(c,vec3(.78,.395,.48),smoothstep(38.,680.,d)),1.);
      }`
  });
  material.map=map; // shared view texture ownership
  return material;
}

// One repeating strip, eight different businesses. Figures behind glass
// are drawn once, like the crowd painted into a 90s arcade backdrop.
export function shopfronts(paint){
  const atlas=paint(2048,128,(g,w,h)=>{
    const rect=(c,x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
    const names=['RAMEN','VINYL','24  HR','PIXEL','TURBO','KARAOKE','VHS','SOBA'];
    const dyes=['#ff4a62','#37ffcd','#ffbf56','#cb79ff','#66aaff','#ff5894','#55edff','#fc9235'];
    for(let i=0;i<8;i++){
      g.save();g.translate(i*256,0);
      const dye=dyes[i];
      rect('#100e22',0,0,256,h);
      rect(dye,8,9,240,3);
      rect(dye,13,39,230,68);
      const fade=g.createLinearGradient(0,39,0,107);
      fade.addColorStop(0,'#201435ee');fade.addColorStop(.65,'#100e2633');fade.addColorStop(1,'#0c0926bd');
      rect(fade,13,39,230,68);
      rect('#fffadb',22,43,82,2);rect('#fffadb',151,43,76,2);
      for(let j=0;j<18;j++){
        const x=19+j*12;
        rect('#100d27ab',x,69-(i*j%13),8,14+i*j%13);
        rect('#ffe8a7',x,71,6,2);
      }
      rect('#17132d',12,83,234,3);
      for(let j=0;j<4;j++){
        const x=27+(i*73+47*j)%195,y=51+(j*5+i*3)%12;
        rect('#16142e',x,y,10,12);rect('#16142e',x+2,y+11,6,5);
        rect('#16142e',x-5,y+15,20,32);rect('#16142e',x-8,y+19,26,20);
        rect('#ffd8a888',x,y,8,1);
      }
      for(let x=12;x<246;x+=46)rect('#100e22',x,39,5,72);
      rect('#211933',104,37,48,77);
      rect(dye,110,46,36,43);rect('#252039',112,48,32,39);
      rect('#fff4ce',138,73,3,11);
      rect(dye,0,117,256,2);
      for(const x of [16,202])for(let k=0;k<4;k++)rect(dye,x,17+k*5,38-k*4,2);
      g.fillStyle='#fff4e4';g.font='900 italic 25px monospace';g.textAlign='center';
      g.shadowBlur=7;g.shadowColor=dye;g.fillText(names[i],128,34);
      g.restore();
    }
  });
  atlas.wrapS=T.RepeatWrapping;
  return atlas;
}

// Each elevated line shares one instanced carriage mesh. Only the time
// uniform moves. Cars wrap outside the playable boundary.
export function transit(scene,lines,clock,detail){
  const material=new T.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying vec2 st;
      varying float depth;
      varying vec3 tint;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float lane=instanceMatrix[3].z;
        float speed=lane<0.?24.:-28.;
        float x=instanceMatrix[3].x;
        p.x+=mod(x+clock*speed+2304.,4608.)-2304.-x;
        depth=distance(cameraPosition,p);
        st=uv;
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float depth;
      varying vec3 tint;
      void main(){
        vec3 c=vec3(.09,.09,.18);
        if(st.y>.32 && st.y<.78 && fract(st.x*10.)>.19)c=mix(tint,vec3(1.,.98,.8),st.y);
        if(abs(st.y-.21)<.03 || st.y>.93)c=tint;
        gl_FragColor=vec4(mix(c,vec3(.78,.395,.48),smoothstep(30.,610.,depth)),1.);
      }`
  });
  const train=new T.InstancedMesh(new T.BoxGeometry(13,3.2,3),material,lines.length*8*5);
  train.frustumCulled=false;
  let n=0;
  for(const z of lines)for(let i=-4;i<4;i++)for(let j=0;j<5;j++){
    train.setMatrixAt(n,new T.Matrix4().makeTranslation(576*i+14*j-74,16.65,z));
    train.setColorAt(n++,new T.Color(i%2?0xff8760:0x52f2ff));
  }
  scene.add(train);
  return ()=>{train.visible=!!detail.value;};
}
