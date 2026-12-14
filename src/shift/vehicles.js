// SPDX-License-Identifier: Apache-2.0
// Original metre-scale meshes. The contact patch is y=0, the nose faces -Z.
import * as THREE from '../../vendor/three/build/three.module.min.js';

const black = 0x101221, steel = 0x465369, chrome = 0xa7b6c6, tyre = 0x161725;
const gold = 0xffbe18, red = 0xff2949, frost = 0xafffff;
const sides = [-1, 1];

// Batch the opaque panels and self-lit elements separately. Winding provides
// faceted normals, including on the sloping glass and the tyre sidewalls.
function panels() {
  const positions = [], colors = [], color = new THREE.Color();
  function face(rgb, a, b, c, d) {
    color.setHex(rgb);
    for (const p of d ? [a,b,c,a,c,d] : [a,b,c]) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  }
  function box(rgb, x, y, z, w, h, depth) {
    const ring = dz => [[x-w/2,y-h/2,dz],[x+w/2,y-h/2,dz],[x+w/2,y+h/2,dz],[x-w/2,y+h/2,dz]];
    loft([ring(z-depth/2), ring(z+depth/2)], [rgb], rgb);
  }
  // Stacks of counter-clockwise sections viewed from behind.
  function loft(rings, paint, ends) {
    const n = rings[0].length;
    const front = rings[0], back = rings.at(-1);
    for (let i=1; i<n-1; ++i) {
      face(ends, front[0], front[i+1], front[i]);
      face(ends, back[0], back[i], back[i+1]);
    }
    for (let k=1; k<rings.length; ++k) {
      const a = rings[k-1], b = rings[k];
      for (let i=0; i<n; ++i) {
        const j = (i+1)%n;
        face(paint[i%paint.length], a[i], a[j], b[j], b[i]);
      }
    }
  }
  function mesh(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  return {face, box, loft, mesh};
}

function wheel(body, side, z, rim, heavy) {
  const radius = heavy ? .41 : .36;
  const segments = 12;
  const point = (x,r,i) => {
    const a = i * side * 2 * Math.PI / segments;
    return [side*x, radius + r*Math.cos(a), z + r*Math.sin(a)];
  };
  for (let i=0; i<segments; ++i) {
    const a = point(1,radius,i), b = point(1,radius,i+1);
    const c = point(1,.22,i), d = point(1,.22,i+1);
    body.face(tyre, a,point(.74,radius,i),point(.74,radius,i+1),b);
    body.face(tyre, a,b,d,c);
    const e = point(1,.108,i), f = point(1,.108,i+1);
    body.face(i%2 ? rim : black, c,d,f,e);
    body.face(steel, e,f,point(1.01,0,0));
    body.face(black, point(.74,0,0),point(.74,radius,i+1),point(.74,radius,i));
  }
}

function cabin(body, paint, top, rear, van) {
  const glass = 0x203e53;
  const roofEnd = van ? 1.54 : Math.min(.46, rear-.12);
  const glazing = [[-.84,.95,.78],[-.19,top,.64],[roofEnd,top,.64],[rear,.95,.78]];
  body.loft(glazing.map(([z,y,w]) => [[-w,.9,z],[w,.9,z],[w,y,z],[-w,y,z]]),
    [black,glass,0x305169,glass], black);
  body.box(paint, 0,top+.02,(roofEnd-.19)/2,1.36,.06,roofEnd+.23);
  // A strip of reflected skyline in the windshield.
  const glint = (x,t) => [x,.958+(top-.95)*t,-.84+.65*t];
  body.face(0x456b80,glint(-.68,.32),glint(-.60,.88),glint(.59,.88),glint(.63,.70));
  for (const s of sides) {
    // Pillar and window trims sit just proud of the glass.
    body.box(black, s*.648,(top+.95)/2,.03,.04,top-.95,.075);
    body.box(steel, s*.95,.816,-.12,.025,.034,.16);
    for (const [i,j] of [[0,1],[2,3]]) {
      const strip = (k,x) => {
        const [z,y,w] = glazing[k];
        return [s*(w+x),y+.014,z];
      };
      body.face(paint,strip(i,-.05*s),strip(j,-.05*s),strip(j,.05*s),strip(i,.05*s));
    }
    body.box(black, s*.94,1.01,-.63,.16,.085,.16);
  }
}

function stencil(lights, letters, z, y, w, h, s=1) {
  letters.forEach((line,row) => {
    for (let i=0; i<line.length; i++) if (line[i]==='1') {
      const x = s*(i-line.length/2)*w, top = y+(letters.length/2-row)*h;
      lights.face(black,[x,top-h,z],[x+w*s,top-h,z],[x+w*s,top,z],[x,top,z]);
    }
  });
}

function taxi(body, lights) {
  // Readable roof sign at chase-camera distance, drawn as block lettering.
  body.box(black,0,1.50,.13,.88,.07,.29);
  lights.box(0xffdc51,0,1.62,.13,.78,.18,.23);
  lights.box(0xf4be52,0,.61,1.836,.34,.145,.012);
  stencil(lights,['111 111','101 101','101 111','101 001','111 111'],1.846,.61,.029,.023);
  for (const s of sides) {
    stencil(lights,['111 010 101 111','010 101 101 010','010 111 010 010','010 101 101 010','010 101 101 111'],
      .13+s*.117,1.62,.042,.029,s);
    for (let i=0; i<12; ++i) {
      const z = (i-5.5-.5*s)*.11, x = s*.953, y = .63 + (i%2)*.103;
      body.face(black,[x,y,z],[x,y+.103,z],[x,y+.103,z+.11*s],[x,y,z+.11*s]);
    }
    body.box(black,s*.59,.998,1.52,.07,.15,.13);
    body.box(steel,s*.67,1,-1.18,.24,.18,.83);
    lights.box(frost,s*.67,1,-1.602,.165,.08,.02);
    for (let i=0; i<5; i++) body.box(black,s*.67,1.097,-1.14-i*.073,.18,.015,.028);
    body.box(black,s*.44,.35,1.84,.28,.17,.125);
    lights.box(0xff8424,s*.44,.35,1.91,.19,.05,.012);
    body.box(steel,s*.943,.5,0,.065,.045,1.51);
    body.box(black,s*.64,.4,-1.807,.19,.12,.082);
    lights.box(0xffbe38,s*.64,.4,-1.852,.134,.074,.014);
  }
  for (let i=1; i<=5; ++i) {
    const t = i/6;
    body.box(black,0,1.43-.48*t,.49+.81*t,1.15+.215*t,.035,.076);
  }
  body.box(black,0,1.065,1.55,1.8,.065,.21);
  body.box(gold,0,1.102,1.55,1.81,.022,.2);
  lights.box(red,0,1.065,1.659,.66,.028,.012);
  function decal(rgb,x,y,w,h,z){
    body.face(rgb,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  // Louver highlights, enamel pinstripes, recessed rear vents and
  // a checker belt. All stay in the original two draw streams.
  for(const s of sides){
    for(let j=0;j<5;j++){
      decal(steel,s*(.28+j*.086),.867,.042,.054,1.801);
      for(let k=0;k<2;k++){
        const x=s*(.295+j*.091+k*.045);
        decal(black,x,.465+.046*k,.045,.045,1.813);
      }
    }
    lights.box(0xffef89,s*.422,1.119,1.62,.78,.006,.014);
    body.box(steel,s*.65,.302,1.774,.18,.066,.11);
    lights.box(0x59e3ff,s*.58,.356,1.853,.18,.018,.01);
    body.box(black,s*.406,.28,1.77,.055,.20,.12);
    body.box(steel,s*.702,1.36,.59,.04,.04,.10);
  }
  for(let j=1;j<=5;j++){
    const t=j/6;
    body.box(0x638197,0,1.452-.48*t,.52+.81*t,1.11+.215*t,.014,.016);
  }
  body.box(black,0,.415,-1.81,.98,.14,.07);
  for (let i=-3; i<=3; i++) body.box(steel,i*.124,.415,-1.846,.054,.135,.011);
}

const trafficPaint = [0x6671de, 0x2cbaa4, 0xe6e4cd, 0x72949c];

export function makeCar(kind, variant = 0) {
  const cab = kind==='cab', ram = kind==='ram', gunner = kind==='gunner';
  const traffic = kind==='traffic';
  const paint = cab ? gold : ram ? 0xe32733 : gunner ? 0xb91042 : trafficPaint[variant];
  if (!(cab || ram || gunner || traffic) || (traffic && (!Number.isInteger(variant) || paint===undefined))) {
    throw TypeError('Unknown car model');
  }
  const van = traffic && variant===2, pickup = traffic && variant===3;
  const body = panels(), lights = panels();
  const stations = [[-1.8,.79,.80],[-1.5,.95,.91],[-.85,.95,.96],[1.27,.95,.96],[1.55,.90,.92],[1.78,.79,.86]];
  body.loft(stations.map(([z,w,h]) => [
    [.1-w,.23,z],[w-.1,.23,z],[w,.43,z],[w,h-.10,z],[w-.10,h,z],
    [.10-w,h,z],[-w,h-.10,z],[-w,.43,z]
  ]),[black,steel,paint,paint,paint,paint,paint,steel],paint);
  const top = van ? 1.76 : ram || pickup ? 1.57 : cab ? 1.43 : 1.38;
  const rear = van ? 1.62 : pickup ? .32 : traffic && variant===1 ? 1.53 : 1.27;
  cabin(body,paint,top,rear,van);
  body.box(black,0,.62,-1.807,1.48,.22,.04);
  body.box(black,0,.655,1.796,1.49,.28,.05);
  body.box(steel,0,.36,1.802,1.47,.15,.084);
  if (!cab) {
    body.box(chrome,0,.58,1.825,.34,.12,.015);
    body.box(black,0,.58,1.837,.23,.05,.012);
  }
  for (const s of sides) {
    for (const z of [-1.18,1.16]) wheel(body,s,z,cab ? gold : chrome,ram);
    body.box(steel,s*.934,.69,.37,.045,.055,.29);
    lights.box(traffic?0x83dfff:cab?0xffce61:red,s*.99,.39,0,.015,.031,1.31);
    body.box(black,s*.95,.375,0,.07,.14,1.57);
    lights.box(frost,s*.51,.65,-1.838,.39,.08,.024);
    for (let j=0; j<3; j++) {
      const x = s*(.315+.152*j);
      lights.box(red,x,.665,1.83,.124,.14,.027);
      lights.box(0xffb28d,x,.69,1.848,.124,.029,.01);
    }
    if (van) {
      body.box(paint,s*.36,1.32,1.63,.7,.86,.09);
      body.box(0x344a6e,s*.365,1.49,1.68,.57,.32,.02);
      body.box(0x358acc,s*.71,1.23,1.055,.052,.11,1.235);
    }
    if (pickup) body.box(paint,s*.76,1.04,.95,.07,.27,1.18);
    if (ram || gunner) {
      lights.box(red,s*.71,top+.14,.22,.18,.14,.73);
      body.box(black,s*.71,top+.14,.22,.21,.17,.57);
      body.box(steel,s*.92,.75,0,.16,.54,1.36);
      lights.box(red,s*1.006,.79,0,.01,.075,1.16);
    }
    if (ram) {
      body.box(steel,s*.45,.49,-1.83,.31,.64,.134);
      body.box(black,s*.79,1,-1.21,.27,.36,.86);
      lights.box(red,s*.79,1.05,-1.646,.21,.065,.015);
      body.box(black,s*.51,.39,1.835,.18,.31,.11);
    }
    if (gunner) {
      body.box(black,s*.51,top+.23,.09,.29,.27,1.44);
      body.box(steel,s*.51,top+.103,.09,.2,.17,.48);
      body.box(steel,s*.51,top+.23,.79,.33,.292,.17);
      lights.box(red,s*.51,top+.23,.88,.22,.081,.02);
      lights.box(red,s*.51,top+.23,-.65,.24,.18,.045);
    }
  }
  if (pickup) body.box(black,0,.97,.92,1.48,.04,1.17);
  if (van) body.box(paint,0,1.35,.98,1.435,.9,1.26);
  if (ram || gunner) body.box(steel,0,top+.09,.22,1.43,.11,.35);
  if (ram) {
    body.box(steel,0,.37,-1.846,1.23,.17,.11);
    for (let j=-2;j<=2;j++) lights.box(red,j*.117,.74,-1.836,.068,.33,.045);
  }
  if (cab) taxi(body,lights);
  const group = new THREE.Group();
  group.add(body.mesh(new THREE.MeshPhongMaterial({vertexColors:true,shininess:20})),
    lights.mesh(new THREE.MeshBasicMaterial({vertexColors:true})));
  return group;
}
