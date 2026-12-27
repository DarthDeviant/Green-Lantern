import { loadVessel, projectVessel } from './blood.js?v=27';
import * as T from './assets/three.js?v=5';
const pi = Math.PI,
  tau = 2 * pi;
const V = (x, y, z) => new T.Vector3(x, y, z);
const vertexShader = `
uniform float quilt,flexion,inside,variant,clock;
varying vec3 pos, eye, n;
void main(){
  pos=position;
  vec3 p=position;
  if(variant==4.) {
    p+=normal*.014*sin(29.*p.y+clock*16.+sin(17.*p.x-clock*11.));
    p.x+=.012*sin(23.*p.y-clock*13.);
  }
  vec3 normalDir=normal;
  if(quilt>0. && flexion>.001){
    if(quilt<1.5){
      // Roll the finger pocket around the knuckle line. Rotate the surface
      // normals with the fabric so the highlights follow the moving fold.
      float t=max(0.,p.y-.055);
      float k=inside*flexion*3.72;
      float theta=k*t;
      float c=cos(theta),s=sin(theta);
      p.y+=s/k-t-s*p.z;
      p.z=(1.-c)/k+c*p.z;
      normalDir.yz=mat2(c,s,-s,c)*normalDir.yz;
      p.x*=1.+.074*flexion*smoothstep(-.3,.15,p.y);
    }else{
      // Wrap the thumb across the folded fingers, leaving its base fixed.
      float u=clamp((p.y+.27)/.617,0.,1.);
      float mid=mix(-.118,-.237,min(u/.217,1.));
      mid=mix(mid,-.396,clamp((u-.217)/.407,0.,1.));
      mid=mix(mid,-.433,clamp((u-.624)/.22,0.,1.));
      float a=-flexion*1.52*smoothstep(.22,.62,u);
      float r=p.x-mid;
      float arc=sin(u*3.14159);
      p.x=mix(mid,-.18-.305*arc+.38*u,flexion)+r*cos(a);
      p.y=mix(p.y,-.27+.17*u+.055*arc,flexion)+r*sin(a);
      p.z+=inside*.55*flexion*smoothstep(.08,.72,u);
      normalDir.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*normalDir.xy;
    }
  }
  eye=(modelViewMatrix*vec4(p,1.)).xyz;
  n=normalMatrix*normalDir;
  gl_Position=projectionMatrix*vec4(eye,1.);
}`;
const fragmentShader = `
uniform sampler2D grain;
uniform vec2 origin;
uniform float clock,fill,release,variant,shell,pane,quilt,corruption,heat;
varying vec3 pos, eye, n;
float noise(vec2 p){return texture2D(grain,p/128.).r;}
float cloud(vec2 p){
 return noise(p)*.49+noise(p*2.15)*.29+noise(p*4.4)*.14+noise(p*9.2)*.08;
}
void main(){
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec2 uv=eye.xy;
 vec2 drift=vec2(.29,-.41)*clock;
 float wave=cloud(uv*4.+drift);
 float ch=cloud(uv*7.+wave*3.6-drift);
 float edge=cloud(uv*13.+ch*3.+clock*.12);
 float detail=cloud(uv*23.+wave*3.+drift);
 float h=variant==1.? length(uv)*.74 : length(uv-origin)*.584;
 float spread=fill*1.48-h-.22*edge-.12*detail+.06;
 float tear=length(uv)-release*1.58+(edge-.4)*.31+detail*.082;
 float mask=release>0.?min(spread,tear):spread;
 if(mask<0.)discard;
 float front=1.-smoothstep(0.,.072,mask);
 float fresnel=pow(1.-abs(N.z),1.8);
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 vec3 sun=normalize(vec3(-.55,.64,.62));
 float key=max(0.,dot(N,sun));
 float back=max(0.,dot(N,normalize(vec3(.85,.36,-.14))));
 float strip=exp(-pow(abs(R.y-.34+.18*R.x)*12.,2.));
 float seam=1.;
 if(quilt>0.){
   vec2 m=abs(sin(vec2(pos.x+pos.y,pos.x-pos.y)*15.));
   seam=.67+.33*smoothstep(.0,.29,min(m.x,m.y));
 }
 float t=wave*.21+ch*.37+edge*.27+detail*.15;
 float glass=smoothstep(.27,.79,t+.16*N.x+.085*R.y);
 vec3 color=mix(vec3(.003,.18,.19),vec3(.01,.89,.45),glass);
 color=mix(color,vec3(.06,1.,.82),smoothstep(.48,.76,t)*.73);
 color*=.57+.57*key+.37*back;
 color+=vec3(.08,.38,.26)*fresnel;
 color+=vec3(.66,1.,.92)*(pow(key,38.)*.91+.58*pow(back,18.)+strip*.35*glass);
 color+=vec3(.31,.84,.56)*pow(max(0.,1.-abs(ch-.61)*14.),3.)*(.17+.18*wave);
 color*=seam;
 float a=.90+fresnel*.08;
 if(pane>0.){
    color=mix(vec3(.0,.64,.44),vec3(.67,1.,.87),glass*.77);
    color+=.37*strip+pow(key,15.)*.55;
    a=.135+fresnel*.27+glass*.08+.21*pow(key,20.);
    if(variant>.5 && abs(N.z)<.995){
     float ripple=sin(30.*length(uv)-3.*clock+15.*wave+6.*ch);
     color+=vec3(.01,.05,.035)*ripple+.1*edge;
     a+=.32*fresnel;
    }
 }
 if(shell>0.)color=color*.76+vec3(.0,.23,.09);
 if(fill<.999||release>0.){
    color+=vec3(.59,1.,.76)*front;
    a=mix(a,.96,front);
 }
 // A bright filament grows through the translucent 2011 projections.
 if(variant==2.){
    float current=sin(27.*(uv.y+.38*uv.x)+8.*wave+3.*ch-clock*2.4);
    float filament=pow(max(current,0.),14.)*smoothstep(.38,.71,t);
    float lum=color.g;
    color=vec3(.014*lum,lum*.96,lum*.21)+vec3(.23,.28,.025)*filament
          +vec3(.34,.26,.21)*pow(max(lum-.54,0.),2.)
          +vec3(.15,.39,.01)*(shell*.56+fresnel*.66+front);
    a*=.86+.13*fresnel;
 }
 // A moving boundary in the existing volume brings out gold filaments
 // first. Remap the radiance so the panes and bright edges keep their depth.
 if(variant==6. || corruption < -2.5) {
    float l=max(color.g,color.b);
    color=vec3(1.38*l,l*(.35+.24*shell),.016*l)+vec3(.23,.36,.4)*smoothstep(.74,1.18,l);
 }else if(variant==5. || corruption < -1.5) {
    float l=max(color.g,color.b);
    color=vec3(.24*l,.731*l,1.13*l)+vec3(.69,.33,.17)*smoothstep(.7,1.2,l);
 }else if(corruption<0. || variant==4.){
    float l=max(color.g,color.b);
    float hot=smoothstep(.77,1.28,l);
    float seam=1.-smoothstep(.007,.06,abs(cloud(pos.xy*8.+vec2(0.,-clock*2.5)+edge)-.53));
    color=vec3(l*1.58,l*.014,l*.031)+vec3(.35,.43,.13)*hot+vec3(.49,.21,.054)*seam;
    a=max(a,.69*seam);
 }else if(variant==3.){
    // Solid fear energy. Fissures belong only to Guy's transition.
    float l=max(color.g,color.b);
    color=vec3(1.25*l,l*(.72+.17*glass+.08*shell),.033*l)
          + vec3(.11,.24,.67)*smoothstep(.73,1.23,l);
 }else if(corruption>0.){
    float field=clamp(.57*ch+.43*wave+.11*(edge-.5),.0,1.);
    float vein=smoothstep(.82,1.12,corruption+field*.62);
    float amount=mix(corruption,vein,.58);
    float value=max(color.g,color.b);
    float white=smoothstep(.55,1.18,color.r);
    vec3 gold=vec3(value*1.18,value*(.78+.16*glass),value*(.038+.086*glass));
    gold+=white*vec3(.12,.21,.63);
    color=mix(color,gold,amount);
    // Narrow fissures locked to object space run through each moving volume.
    vec2 p=pos.xy+pos.z*vec2(.51,-.65);
    float ridge=cloud(p*5.+cloud(p*13.)*.46);
    float line=1.-smoothstep(.006,.035,abs(ridge-.48));
    float filament=line*smoothstep(.02,.6,corruption)*smoothstep(.1,.85,corruption+field*.29);
    color=mix(color,vec3(1.5,.96,.07),filament);
    a=max(a,.88*filament);
 }
 // Short scarlet threads run along a few seams, leaving the glass green.
 if(heat>0.){
    vec2 local=pos.xy+pos.z*vec2(.63,-.37);
    float ridge=noise(local*8.+.36*noise(local*18.));
    float line=1.-smoothstep(.003,.025,abs(ridge-.51));
    float hot=line*smoothstep(.49,.72,ch+.09*heat)*heat;
    color=mix(color,vec3(1.55,.085,.042),hot);
    a=max(a,hot*.84);
 }
 gl_FragColor=vec4(color,a);
}`;
function makeGrain() {
  const a = new Uint8Array(128 * 128 * 4);
  let seed = 37;
  for (let i = 0; i < a.length; i++) a[i] = (seed = (seed * 16807) % 2147483647) % 256;
  const tex = new T.DataTexture(a, 128, 128, T.RGBAFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
const shared = {
  corruption: { value: 0 },
  heat: { value: 0 },
  flexion: { value: 0 },
  inside: { value: 1 },
  origin: { value: new T.Vector2() },
  clock: { value: 0 },
  grain: { value: makeGrain() },
  fill: { value: 1 },
  release: { value: 0 },
  variant: { value: 0 },
};
function jade(shell = 0, pane = 0, quilt = 0) {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: !pane,
    side: T.DoubleSide,
    uniforms: {
      ...shared,
      shell: { value: shell },
      pane: { value: pane },
      quilt: { value: quilt },
    },
  });
}
const green = jade(),
  rim = jade(1),
  glass = jade(0, 1),
  stitched = jade(0, 0, 1),
  thumbFabric = jade(0, 0, 2);
function add(parent, g, m = green, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function box(parent, x, y, z, w, h, d, r = 0.02, m = green) {
  return add(parent, new T.RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
}
function oval(parent, x, y, z, w, h, d, m = green) {
  const o = add(parent, new T.SphereGeometry(1, 24, 16), m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function circle(parent, y, r, w, m = rim) {
  const o = add(parent, new T.TorusGeometry(r, w, 8, 64), m, 0, y, 0);
  o.rotation.x = pi / 2;
  return o;
}
function spun(parent, pts, m = green) {
  return add(
    parent,
    new T.LatheGeometry(
      pts.map((a) => new T.Vector2(...a)),
      72,
    ),
    m,
  );
}
function tube(parent, path, r, m = green) {
  return add(
    parent,
    new T.TubeGeometry(new T.CatmullRomCurve3(path.map((a) => V(...a))), 28, r, 9, false),
    m,
  );
}
function horn(root) {
  const g = group(root);
  g.rotation.set(0.72, 0, -0.75, 'ZXY');
  spun(g, [
    [0.02, -0.7],
    [0.137, -0.71],
    [0.18, -0.62],
    [0.15, -0.52],
    [0.182, -0.38],
    [0.253, -0.1],
    [0.35, 0.121],
    [0.484, 0.302],
    [0.66, 0.433],
    [0.756, 0.465],
    [0.754, 0.512],
    [0.65, 0.498],
    [0.465, 0.38],
    [0.316, 0.22],
    [0.191, 0.033],
    [0.13, -0.12],
    [0.02, -0.14],
  ]);
  circle(g, 0.49, 0.75, 0.032);
  circle(g, -0.54, 0.164, 0.029);
  spun(
    g,
    [
      [0.01, -0.21],
      [0.14, -0.2],
      [0.162, 0.056],
      [0.098, 0.35],
      [0.099, 0.489],
      [0.08, 0.515],
      [0, 0.517],
    ],
    rim,
  );
  circle(g, 0.07, 0.158, 0.018);
  circle(g, 0.465, 0.099, 0.013);
  box(g, 0, -0.47, -0.26, 0.123, 0.19, 0.36, 0.05).rotation.x = 0.35;
  g.position.set(-0.071, -0.084, 0);
}
function cube(g) {
  const r = 0.567;
  box(g, 0, 0, 0, 2 * r, 2 * r, 2 * r, 0.018, glass).renderOrder = 4;
  for (let a of [-r, r])
    for (let b of [-r, r]) {
      box(g, 0, a, b, 2 * r + 0.014, 0.016, 0.016, 0.006, rim);
      box(g, a, 0, b, 0.016, 2 * r + 0.014, 0.016, 0.006, rim);
      box(g, a, b, 0, 0.016, 0.016, 2 * r + 0.014, 0.006, rim);
    }
  g.rotation.set(0.37, -0.52, 0.02);
}
function claw(root) {
  const g = group(root);
  g.rotation.set(0.41, 0, -0.77, 'ZXY');
  spun(g, [
    [0, -0.926],
    [0.16, -0.922],
    [0.165, -0.872],
    [0.086, -0.835],
    [0.078, -0.37],
    [0.24, -0.34],
    [0.261, -0.298],
    [0.25, -0.21],
    [0.155, -0.154],
    [0, -0.15],
  ]);
  circle(g, -0.29, 0.26, 0.03);
  for (let i = 0; i < 4; i++) {
    const leg = group(g);
    leg.rotation.y = (i * pi) / 2 + 0.3;
    const hinge = group(leg, 0, -0.212, 0.144);
    hinge.userData.jaw = true;
    box(hinge, 0, 0.29, 0.174, 0.117, 0.727, 0.084, 0.016).rotation.x = 0.548;
    box(hinge, 0, 0.79, 0.303, 0.106, 0.413, 0.066, 0.014).rotation.x = -0.259;
    box(hinge, 0, 0.996, 0.182, 0.117, 0.052, 0.174, 0.016).rotation.x = 0.21;
    for (const [y, z] of [
      [0, 0],
      [0.6, 0.352],
    ]) {
      add(hinge, new T.CylinderGeometry(0.07, 0.07, 0.165, 24), rim, 0, y, z).rotation.z = pi / 2;
    }
    box(hinge, 0, 0.24, 0.053, 0.042, 0.53, 0.046).rotation.x = 0.22;
  }
}
function muzzle(g) {
  g.rotation.set(0.18, -0.35, 0.03);
  const path = (height, r, arc = 1.79) =>
    Array.from({ length: 20 }, (_, i) => {
      const u = (i / 19 - 0.5) * arc * 2;
      return [r * Math.sin(u), height + 0.055 * Math.cos(u), r * Math.cos(u)];
    });
  for (let y of [-0.24, 0.19]) tube(g, path(y, 0.674), 0.052, rim);
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.28;
    const bar = box(
      g,
      0.674 * Math.sin(a),
      0.055 * Math.cos(a),
      0.674 * Math.cos(a),
      0.053,
      0.452,
      0.06,
      0.015,
    );
    bar.rotation.y = a;
  }
  spun(g, [
    [0.0, -0.58],
    [0.29, -0.55],
    [0.518, -0.439],
    [0.674, -0.244],
    [0.665, -0.21],
    [0.57, -0.29],
    [0.33, -0.434],
    [0, -0.455],
  ]);
  for (let s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.67, -0.25, -0.12],
        [s * 0.72, 0.1, -0.18],
        [s * 0.63, 0.41, -0.24],
        [s * 0.42, 0.63, -0.27],
        [0, 0.68, -0.27],
      ],
      0.042,
    );
    tube(
      g,
      [
        [s * 0.66, 0.02, -0.16],
        [s * 0.59, 0.06, -0.49],
        [s * 0.28, 0.08, -0.68],
        [0, 0.085, -0.69],
      ],
      0.031,
    );
    oval(g, s * 0.686, 0.039, -0.16, 0.086, 0.095, 0.091, rim);
  }
}
// Reinforce the floating cage with cheek guards, a brow and a translucent
// crown. The open band between the brow and the muzzle keeps the eyes clear.
function helmet(root) {
  const guard = group(root, 0, -0.283, 0.015);
  muzzle(guard);
  guard.rotation.set(0, 0, 0);
  guard.scale.set(0.96, 0.85, 0.95);
  // The loose straps of the floating muzzle are replaced by a fitted headband.
  for (const o of guard.children.slice(16)) o.visible = false;
  const arc = (y, r, z, dy = 0) =>
    Array.from({ length: 23 }, (_, i) => {
      const a = (i / 22 - 0.5) * 3.35;
      return [r * Math.sin(a), y + dy * Math.cos(a), z * Math.cos(a)];
    });
  tube(root, arc(0.34, 0.69, 0.62, 0.056), 0.046, rim);
  tube(root, arc(0.445, 0.672, 0.58, 0.055), 0.022, green);
  const hood = new T.SphereGeometry(1, 48, 22, 0, tau, 0, 1.52);
  const dome = add(root, hood, glass, 0, 0.365, -0.035);
  dome.scale.set(0.688, 0.549, 0.674);
  for (const s of [-1, 1]) {
    const hinge = group(root, s * 0.677, 0.024, -0.06);
    hinge.rotation.y = (s * pi) / 2;
    for (const [r, z, m] of [
      [0.174, 0, green],
      [0.126, 0.049, rim],
      [0.076, 0.092, green],
    ]) {
      const disc = add(hinge, new T.CylinderGeometry(r, r, 0.06, 48), m, 0, 0, z);
      disc.rotation.x = pi / 2;
    }
    tube(
      root,
      [
        [s * 0.59, -0.47, 0.27],
        [s * 0.66, -0.24, 0.13],
        [s * 0.68, 0.01, 0],
        [s * 0.68, 0.33, 0.09],
        [s * 0.55, 0.55, 0.234],
      ],
      0.073,
    );
    tube(
      root,
      [
        [s * 0.57, -0.25, 0.39],
        [s * 0.62, -0.12, 0.34],
        [s * 0.664, 0.11, 0.2],
        [s * 0.63, 0.34, 0.25],
      ],
      0.036,
      rim,
    );
    tube(
      root,
      [
        [s * 0.61, 0.362, 0.28],
        [s * 0.52, 0.64, 0.24],
        [s * 0.295, 0.843, 0.14],
        [0, 0.91, 0],
      ],
      0.032,
      rim,
    );
    tube(
      root,
      [
        [s * 0.108, 0.41, 0.63],
        [s * 0.144, 0.592, 0.58],
        [s * 0.128, 0.797, 0.374],
        [s * 0.109, 0.916, -0.02],
      ],
      0.025,
      green,
    );
  }
  const badge = group(root, 0, 0.52, 0.62);
  badge.rotation.x = -0.2;
  add(badge, new T.TorusGeometry(0.088, 0.02, 12, 56), rim);
  for (const s of [-1, 1]) box(badge, 0, s * 0.09, 0, 0.222, 0.033, 0.04, 0.01, rim);
}

// Cross sections follow the cuff, palm, finger pads and tips. Stitch channels
// displace both surfaces of the oven mitts along a bias-cut diamond grid.
function loft(parent, rows, quilt = false) {
  const pos = [],
    idx = [],
    steps = quilt ? 102 : 44,
    sub = quilt ? 10 : 4;
  for (let j = 0; j <= (rows.length - 1) * sub; j++) {
    const k = Math.min(rows.length - 2, Math.floor(j / sub)),
      f = j / sub - k;
    const [y, x, z, w, d] = rows[k].map((v, i) => v + (rows[k + 1][i] - v) * f);
    for (let i = 0; i < steps; i++) {
      const a = (tau * i) / steps,
        xx = x + w * Math.cos(a);
      let p = 0;
      if (quilt)
        p = 0.025 * (Math.abs(Math.sin(15 * (xx + y)) * Math.sin(15 * (xx - y))) ** 0.5 - 0.43);
      pos.push(xx, y, z + (d + p) * Math.sin(a));
      if (j) {
        const m = j * steps + i,
          b = j * steps + ((i + 1) % steps);
        idx.push(m - steps, m, b, b, b - steps, m - steps);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return add(parent, geo, quilt === 2 ? thumbFabric : quilt ? stitched : green);
}
function mitts(root) {
  tube(
    root,
    [
      [-0.266, -0.721, 0],
      [-0.14, -0.757, -0.03],
      [0, -0.75, 0],
      [0.15, -0.705, -0.015],
      [0.29, -0.615, 0],
    ],
    0.022,
    rim,
  );
  for (let s of [-1, 1]) {
    const g = group(root, 0.415 * s, -0.03 + s * 0.074, 0);
    g.scale.set(-s * 0.77, 0.86, 0.83);
    g.rotation.set(-0.15, s * 0.36, -s * 0.13);
    mitten(g);
  }
}
function mitten(g) {
  loft(
    g,
    [
      [-0.83, 0, 0, 0.368, 0.21],
      [-0.78, 0, 0, 0.37, 0.21],
      [-0.47, 0.005, 0, 0.32, 0.236],
      [-0.2, 0.038, 0, 0.374, 0.25],
      [0.065, 0.045, 0, 0.405, 0.261],
      [0.46, 0.056, 0.01, 0.398, 0.24],
      [0.61, 0.06, 0.03, 0.357, 0.219],
      [0.734, 0.053, 0.047, 0.274, 0.185],
      [0.805, 0.05, 0.05, 0.167, 0.113],
      [0.849, 0.038, 0.06, 0, 0.012],
    ],
    true,
  );
  loft(
    g,
    [
      [-0.27, -0.118, 0, 0.1, 0.101],
      [-0.136, -0.237, 0.012, 0.192, 0.183],
      [0.115, -0.396, 0.055, 0.161, 0.146],
      [0.25, -0.43, 0.092, 0.129, 0.102],
      [0.318, -0.437, 0.11, 0.088, 0.071],
      [0.347, -0.422, 0.117, 0, 0.005],
    ],
    2,
  );
  const cuff = circle(g, -0.83, 0.37, 0.029);
  cuff.scale.y = 0.6;
  oval(g, 0, -0.827, 0, 0.364, 0.023, 0.218);
  tube(
    g,
    [
      [-0.352, -0.75, 0],
      [-0.501, -0.86, 0],
      [-0.474, -0.926, 0],
      [-0.321, -0.81, 0],
    ],
    0.023,
  );
}
// The front half of a curved wrist strap. The arm occludes the back.
function cuff(g) {
  const strip = new T.CylinderGeometry(0.745, 0.745, 0.405, 52, 1, true, -pi / 2, pi);
  const leather = add(g, strip, green);
  leather.scale.z = 0.73;
  for (const y of [-0.196, 0.196]) {
    const curve = [];
    for (let j = 0; j <= 32; j++) {
      const a = (j / 32 - 0.5) * pi;
      curve.push([0.749 * Math.sin(a), y, 0.548 * Math.cos(a)]);
    }
    tube(g, curve, 0.024, rim);
  }
  for (let i of [-2, -1, 1, 2]) {
    const a = i * 0.42;
    const loop = add(
      g,
      new T.TorusGeometry(0.038, 0.012, 8, 20),
      rim,
      0.75 * Math.sin(a),
      0,
      0.55 * Math.cos(a),
    );
    loop.rotation.y = a;
  }
  box(g, 0, 0, 0.55, 0.395, 0.453, 0.055, 0.025, rim);
  box(g, 0, 0, 0.59, 0.312, 0.346, 0.044, 0.019);
  add(g, new T.TorusGeometry(0.097, 0.019, 8, 32), rim, 0, 0, 0.626);
  for (let y of [-0.1, 0.1]) box(g, 0, y, 0.626, 0.21, 0.031, 0.023, 0.006, rim);
}

function hand(g) {
  g.rotation.set(-0.09, -0.31, -0.09);
  loft(g, [
    [-0.91, 0.018, 0, 0.259, 0.166],
    [-0.69, 0.018, 0, 0.242, 0.16],
    [-0.54, 0.01, 0, 0.305, 0.203],
    [-0.36, -0.024, 0, 0.382, 0.241],
    [-0.143, -0.023, 0.015, 0.387, 0.233],
    [0.002, -0.021, 0, 0.364, 0.21],
    [0.109, -0.047, 0, 0.255, 0.161],
    [0.145, -0.08, 0, 0.002, 0.001],
  ]);
  oval(g, 0.013, -0.906, 0, 0.259, 0.019, 0.167);
  const fingers = [
    [-0.295, 0.075],
    [-0.106, 0.11],
    [0.098, 0.062],
    [0.278, -0.018],
  ];
  for (let i = 0; i < 4; i++) {
    const [x, y] = fingers[i];
    const f = group(g, x, y, 0);
    if (i === 1) {
      f.rotation.z = 0.014;
      loft(f, [
        [-0.18, 0, 0.05, 0.131, 0.153],
        [0, 0, 0.04, 0.108, 0.117],
        [0.196, 0, 0.025, 0.097, 0.107],
        [0.277, 0, 0.013, 0.104, 0.103],
        [0.38, 0.001, 0, 0.09, 0.094],
        [0.545, 0.003, 0, 0.087, 0.095],
        [0.613, 0.005, 0, 0.092, 0.087],
        [0.711, 0.005, 0.01, 0.088, 0.082],
        [0.776, 0.003, 0.012, 0.066, 0.064],
        [0.814, 0.004, 0.016, 0.006, 0.004],
      ]);
      for (const y of [0.27, 0.585])
        tube(
          f,
          [
            [-0.07, y, 0.069],
            [0, y - 0.008, 0.096],
            [0.064, y, 0.068],
          ],
          0.006,
          rim,
        );
    } else {
      const pinky = i === 3;
      f.scale.setScalar(pinky ? 0.86 : 0.99);
      f.rotation.z = (i - 1) * 0.055;
      oval(f, 0, -0.052, 0.065, 0.114, 0.151, 0.142);
      tube(
        f,
        [
          [0, -0.123, 0.033],
          [0, -0.007, 0.136],
          [0.005, -0.031, 0.244],
          [0, -0.191, 0.271],
          [0, -0.27, 0.223],
        ],
        0.103,
      );
      oval(f, 0, -0.165, 0.347, 0.069, 0.087, 0.027, rim);
    }
  }
  tube(
    g,
    [
      [-0.272, -0.466, 0.034],
      [-0.397, -0.32, 0.141],
      [-0.362, -0.233, 0.298],
      [-0.247, -0.223, 0.37],
      [-0.105, -0.246, 0.395],
    ],
    0.116,
  );
  oval(g, -0.127, -0.23, 0.486, 0.102, 0.076, 0.026, rim).rotation.z = -0.24;
  oval(g, -0.247, -0.439, 0.13, 0.18, 0.194, 0.131);
}
function shield(g) {
  // A closed, transparent shell with layered ripples and grazing highlights.
  const shell = add(g, new T.SphereGeometry(0.924, 64, 48), glass);
  shell.renderOrder = 4;
}
function grip(g, top, w = 0.054) {
  add(g, new T.CylinderGeometry(w, w * 1.08, top + 0.865, 24), green, 0, (top - 0.865) / 2, 0);
  for (let i = 0; i < 8; i++) circle(g, -0.8 + i * 0.038, w * 1.05, 0.009);
  circle(g, -0.838, w * 1.16, 0.013);
  oval(g, 0, -0.873, 0, w * 1.46, 0.057, w * 1.46, rim);
}
// Two bevels meet at a raised central ridge on each face.
function bladeGeometry(g, sections) {
  const v = [],
    idx = [];
  for (let i = 0; i < sections.length; i++) {
    const [y, w, d] = sections[i];
    v.push(-w, y, 0, 0, y, d, w, y, 0, 0, y, -d);
    if (i)
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j,
          b = i * 4 + ((j + 1) % 4);
        idx.push(a - 4, b - 4, a, a, b - 4, b);
      }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  shape.setIndex(idx);
  const geo = shape.toNonIndexed();
  geo.computeVertexNormals();
  add(g, geo);
}
function blade(g) {
  grip(g, -0.44);
  bladeGeometry(g, [
    [-0.52, 0.102, 0.044],
    [-0.388, 0.139, 0.054],
    [0.51, 0.09, 0.037],
    [0.76, 0.057, 0.023],
    [0.965, 0.001, 0.001],
  ]);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.127, -0.38, 0],
        [s * 0.106, 0.01, 0],
        [s * 0.09, 0.51, 0],
        [s * 0.055, 0.76, 0],
        [0, 0.961, 0],
      ],
      0.008,
      rim,
    );
    tube(
      g,
      [
        [0, -0.475, 0],
        [s * 0.174, -0.49, 0],
        [s * 0.296, -0.437, 0],
        [s * 0.355, -0.35, 0],
      ],
      0.037,
    );
    box(g, s * 0.35, -0.351, 0, 0.072, 0.145, 0.064, 0.013, rim).rotation.z = -s * 0.45;
  }
  oval(g, 0, -0.47, 0, 0.106, 0.1, 0.107, rim);
  g.rotation.z = -0.62;
}
function hammer(g) {
  grip(g, 0.63, 0.066);
  box(g, 0, 0.548, 0, 1.04, 0.429, 0.415, 0.05);
  for (const s of [-1, 1]) {
    box(g, s * 0.487, 0.548, 0, 0.162, 0.526, 0.519, 0.026, rim);
    box(g, s * 0.622, 0.548, 0, 0.123, 0.486, 0.472, 0.048);
    box(g, s * 0.285, 0.55, 0, 0.051, 0.449, 0.438, 0.022);
  }
  box(g, 0, 0.54, 0, 0.312, 0.554, 0.484, 0.054);
  for (const z of [-0.25, 0.25]) {
    add(g, new T.TorusGeometry(0.083, 0.016, 9, 32), rim, 0, 0.55, z);
    for (const s of [-1, 1]) box(g, 0, 0.55 + s * 0.097, z, 0.22, 0.025, 0.031, 0.006, rim);
  }
  circle(g, 0.253, 0.108, 0.037);
  g.rotation.z = -0.56;
  g.scale.setScalar(0.943);
}
function lance(g) {
  grip(g, 0.446, 0.034);
  for (const y of [0.305, 0.344, 0.39]) circle(g, y, 0.062, 0.016);
  bladeGeometry(g, [
    [0.33, 0.036, 0.025],
    [0.492, 0.159, 0.065],
    [0.657, 0.087, 0.043],
    [0.98, 0, 0],
  ]);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [0, 0.31, 0],
        [s * 0.184, 0.456, 0],
        [s * 0.232, 0.555, 0],
        [s * 0.214, 0.705, 0],
      ],
      0.021,
      rim,
    );
    const tip = add(g, new T.CylinderGeometry(0, 0.035, 0.167, 16), rim, s * 0.194, 0.778, 0);
    tip.rotation.z = s * 0.26;
  }
  g.rotation.z = -0.64;
}
function band(g) {
  // A curved, perforated watch strap with clasp and tongue.
  const path = (y) => -0.37 * y * y;
  const gap = 0.027;
  const holes = Array.from({ length: 6 }, (_, i) => -0.52 + i * 0.175);
  for (let i = 0; i < holes.length + 1; i++) {
    const lo = i ? holes[i - 1] + gap : -0.71,
      hi = i < holes.length ? holes[i] - gap : 0.628;
    const y = (lo + hi) / 2;
    box(
      g,
      0,
      y,
      path(y),
      0.186,
      Math.hypot(hi - lo, path(hi) - path(lo)) + 0.009,
      0.052,
      0.008,
    ).rotation.x = Math.atan(-0.74 * y);
  }
  for (const y of holes)
    for (const s of [-1, 1])
      box(g, s * 0.059, y, path(y), 0.066, 0.073, 0.051, 0.006).rotation.x = Math.atan(-0.74 * y);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.083, -0.684, -0.169],
        [s * 0.083, -0.748, -0.216],
        [s * 0.071, -0.842, -0.337],
        [s * 0.028, -0.87, -0.385],
      ],
      0.024,
    );
    tube(
      g,
      [
        [s * 0.099, 0.58, -0.13],
        [s * 0.113, 0.67, -0.169],
        [s * 0.113, 0.817, -0.263],
        [0, 0.83, -0.277],
      ],
      0.022,
      rim,
    );
    tube(
      g,
      [
        [s * 0.091, -0.681, -0.172],
        [s * 0.091, -0.245, -0.019],
        [s * 0.091, 0.156, -0.011],
        [s * 0.091, 0.62, -0.14],
      ],
      0.011,
      rim,
    );
  }
  box(g, 0, 0.61, -0.129, 0.243, 0.075, 0.095, 0.018);
  tube(
    g,
    [
      [0, 0.605, -0.118],
      [0, 0.706, -0.144],
      [0, 0.854, -0.252],
    ],
    0.013,
    rim,
  );
  g.rotation.set(-0.09, -0.42, -0.28);
}
function drill(g) {
  spun(g, [
    [0, -0.921],
    [0.134, -0.92],
    [0.135, -0.83],
    [0.092, -0.814],
    [0.095, -0.48],
    [0.273, -0.454],
    [0.309, -0.372],
    [0.31, 0.169],
    [0.239, 0.26],
    [0.206, 0.338],
    [0, 0.34],
  ]);
  for (const y of [-0.442, -0.357, 0.123, 0.18]) circle(g, y, 0.31, 0.027);
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    box(
      g,
      0.308 * Math.cos(a),
      -0.116,
      0.308 * Math.sin(a),
      0.055,
      0.41,
      0.097,
      0.014,
      rim,
    ).rotation.y = -a;
  }
  const bit = group(g, 0, 0.23);
  bit.userData.bit = true;
  add(bit, new T.CylinderGeometry(0.01, 0.252, 0.7, 40), green, 0, 0.35);
  for (let j = 0; j < 2; j++)
    tube(
      bit,
      Array.from({ length: 78 }, (_, i) => {
        const u = i / 78,
          a = j * pi + u * 7 * pi,
          r = 0.257 - 0.248 * u;
        return [r * Math.cos(a), 0.682 * u, r * Math.sin(a)];
      }),
      0.025,
      rim,
    );
  g.rotation.z = -0.68;
}

// Hal's 2011 projections. Keep the ring attachment in root space so
// wheels, the rotating orb and the aircraft can move independently of it.
function axle(parent, x, y, z, radius, depth, m = green) {
  const wheel = group(parent, x, y, z);
  wheel.rotation.x = pi / 2;
  add(wheel, new T.CylinderGeometry(radius, radius, depth, 36), m);
  return wheel;
}

function hotRod(root) {
  const car = group(root, 0, -0.015);
  car.rotation.set(0.32, 0.59, -0.06);
  box(car, 0, -0.14, 0, 1.48, 0.128, 0.5, 0.06);
  box(car, -0.39, 0.03, 0, 0.68, 0.33, 0.424, 0.088);
  box(car, 0.3, 0.043, 0, 0.78, 0.415, 0.572, 0.117);
  box(car, 0.356, 0.289, 0, 0.536, 0.273, 0.49, 0.094, glass);
  box(car, 0.37, 0.436, 0, 0.585, 0.058, 0.522, 0.028, rim);
  box(car, -0.736, -0.022, 0, 0.065, 0.418, 0.414, 0.032, rim);
  for (let i = -5; i <= 5; i++) box(car, -0.777, -0.016, i * 0.031, 0.02, 0.346, 0.014, 0.006);
  const wheels = [];
  for (const s of [-1, 1]) {
    const z = s * 0.236;
    tube(
      car,
      [
        [0.015, 0.16, z],
        [0.13, 0.42, z],
        [0.603, 0.42, z],
        [0.686, 0.14, z],
      ],
      0.026,
    );
    box(car, 0.364, 0.304, z, 0.033, 0.238, 0.042, 0.01);
    box(car, 0.379, 0.077, s * 0.288, 0.39, 0.213, 0.026, 0.012, rim);
    box(car, 0.495, 0.124, s * 0.311, 0.085, 0.019, 0.026, 0.008);
    oval(car, -0.641, 0.133, s * 0.27, 0.087, 0.074, 0.071, rim);
    // Side exhaust headers sweep back into a single collector.
    for (let j = 0; j < 4; j++) {
      const x = -0.39 + j * 0.075;
      tube(
        car,
        [
          [x, 0.109, z * 0.85],
          [x, 0.082, s * 0.273],
          [x + 0.061, -0.089, s * 0.307],
          [x + 0.164, -0.129, s * 0.309],
        ],
        0.021,
        rim,
      );
    }
    tube(
      car,
      [
        [-0.23, -0.128, s * 0.307],
        [0.03, -0.128, s * 0.315],
        [0.259, -0.11, s * 0.36],
      ],
      0.037,
    );
    for (const [x, r] of [
      [-0.554, 0.214],
      [0.523, 0.284],
    ]) {
      const wheel = axle(car, x, r - 0.413, s * 0.36, r, 0.182);
      const hub = group(wheel, 0, s * 0.096, 0);
      circle(hub, 0, r * 0.81, 0.028, green);
      circle(hub, s * 0.012, r * 0.646, 0.012, rim);
      add(hub, new T.CylinderGeometry(0.065, 0.065, 0.064, 24), rim);
      for (let i = 0; i < 5; i++) {
        const spoke = group(hub);
        spoke.rotation.y = (i * tau) / 5;
        box(spoke, r * 0.33, s * 0.012, 0, r * 0.61, 0.027, 0.037, 0.011, rim);
      }
      wheels.push(hub);
    }
  }
  root.userData.animate = (t) => {
    for (const wheel of wheels) wheel.rotation.y = -t * 4;
  };
  // Supercharger intake.
  box(car, -0.312, 0.233, 0, 0.245, 0.103, 0.24, 0.04);
  for (let i = -1; i <= 1; i++) oval(car, -0.44, 0.24, i * 0.067, 0.022, 0.027, 0.026, rim);
}

function energyOrb(root) {
  const core = group(root);
  oval(core, 0, 0, 0, 0.365, 0.365, 0.365, rim);
  oval(core, 0, 0, 0, 0.663, 0.663, 0.663, glass);
  for (let i = 0; i < 13; i++) {
    const filaments = group(core);
    filaments.rotation.set(i * 2.4, i * 0.39, i * 0.81);
    const r = 0.49 + (0.214 * (i % 4)) / 3;
    tube(
      filaments,
      Array.from({ length: 24 }, (_, k) => {
        const a = k * 0.269,
          radial = r + 0.03 * Math.sin(a * 3 + i);
        return [radial * Math.cos(a), radial * Math.sin(a), 0.12 * Math.cos(2 * a + i)];
      }),
      i % 3 === 0 ? 0.021 : 0.009,
      i % 2 ? rim : green,
    );
  }
  root.userData.animate = (t) => {
    core.rotation.set(t * 0.36, t * 0.87, -t * 0.69);
    core.scale.setScalar(1 + 0.038 * Math.sin(t * 4));
  };
}

function trussBridge(root) {
  const span = group(root, 0, 0.07);
  span.rotation.set(0.255, 0.417, 0.022);
  box(span, 0, -0.106, 0, 1.82, 0.091, 0.545, 0.02);
  for (let i = -4; i <= 4; i++) box(span, i * 0.191, -0.055, 0, 0.106, 0.008, 0.018, 0.003, rim);
  for (const s of [-1, 1]) {
    const truss = group(span, 0, 0, s * 0.254);
    box(truss, 0, -0.041, 0, 1.82, 0.053, 0.05, 0.009, rim);
    box(truss, 0, 0.342, 0, 1.204, 0.06, 0.051, 0.009, rim);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.3;
      box(truss, x, 0.15, 0, 0.032, 0.394, 0.042, 0.005);
      const brace = group(truss, x, 0.342);
      box(brace, 0, 0, -s * 0.127, 0.031, 0.037, 0.254, 0.006);
      if (i !== 0) {
        const sign = Math.sign(i);
        box(truss, x + sign * 0.15, 0.15, 0, 0.044, 0.49, 0.046, 0.006, rim).rotation.z =
          sign * 0.665;
      }
    }
    for (const d of [-1, 1])
      box(truss, 0.15 * d, 0.15, 0, 0.035, 0.49, 0.038, 0.006).rotation.z = d * 0.665;
    const pier = group(span, s * 0.66, -0.154);
    box(pier, 0, -0.034, 0, 0.234, 0.085, 0.566, 0.012, rim);
    for (const side of [-1, 1])
      add(pier, new T.CylinderGeometry(0.066, 0.088, 0.34, 12), green, 0, -0.238, side * 0.166);
    box(pier, 0, -0.415, 0, 0.249, 0.072, 0.576, 0.01, rim);
  }
}

function twinBlades(root) {
  const pair = [];
  for (const s of [-1, 1]) {
    const sword = group(root, 0, 0, s * 0.084);
    grip(sword, -0.44, 0.046);
    bladeGeometry(sword, [
      [-0.449, 0.094, 0.042],
      [0.02, 0.066, 0.039],
      [0.73, 0.038, 0.02],
      [0.967, 0, 0],
    ]);
    for (const side of [-1, 1]) {
      tube(
        sword,
        [
          [side * 0.09, -0.44, 0],
          [side * 0.066, 0.02, 0],
          [side * 0.038, 0.73, 0],
          [0, 0.96, 0],
        ],
        0.008,
        rim,
      );
    }
    tube(
      sword,
      [
        [-0.24, -0.375, 0],
        [-0.129, -0.441, 0],
        [0, -0.457, 0],
        [0.129, -0.441, 0],
        [0.24, -0.375, 0],
      ],
      0.031,
      rim,
    );
    oval(sword, 0, -0.452, 0, 0.072, 0.081, 0.067, rim);
    pair.push(sword);
  }
  root.userData.animate = (t, power) =>
    pair.forEach((s, i) => {
      s.rotation.z = (i ? 1 : -1) * (0.74 + 0.061 * Math.sin(t * 1.88) + 0.51 * (1 - power));
    });
}
function brickWall(root) {
  const wall = group(root);
  wall.rotation.set(0.137, -0.277, 0.02);
  const rows = [];
  for (let j = 0; j < 7; j++) {
    const row = group(wall, 0, (j - 3) * 0.174);
    const n = 5 + (j % 2);
    let x = -0.886;
    for (let i = 0; i < n; i++) {
      const w = n === 6 && (i === 0 || i === 5) ? 0.1772 : 0.3544;
      box(row, x + w * 0.5, 0, 0, w - 0.008, 0.168, 0.21, 0.014);
      x += w;
    }
    rows.push(row);
  }
  root.userData.animate = (_, p) =>
    rows.forEach((row, j) => {
      const rise = Math.min(1, Math.max(0, (p - j * 0.082) * 3.24));
      row.visible = rise > 0;
      row.scale.y = rise;
      row.position.y = (j - 3) * 0.174 - 0.087 * (1 - rise);
    });
}

// Closed swept wings and stabilisers.
function airfoil(parent, vertices, thickness) {
  const geo = new T.BufferGeometry(),
    xyz = [],
    ids = [];
  const n = vertices.length;
  for (const s of [-1, 1]) for (const [x, y] of vertices) xyz.push(x, y, s * thickness);
  for (let j = 1; j < n - 1; j++) ids.push(0, j, j + 1, n, n + j + 1, n + j);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    ids.push(j, j + n, k, k, j + n, k + n);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(ids);
  const solid = geo.toNonIndexed();
  solid.computeVertexNormals();
  add(parent, solid);
}
function twinJets(root) {
  const planes = [];
  for (const s of [-1, 1]) {
    const jet = group(root, s * 0.405, 0);
    jet.scale.setScalar(0.734);
    spun(jet, [
      [0, -0.607],
      [0.082, -0.607],
      [0.12, -0.223],
      [0.098, 0.202],
      [0.067, 0.45],
      [0, 0.795],
    ]);
    oval(jet, 0, 0.21, 0.075, 0.075, 0.222, 0.092, rim);
    for (const d of [-1, 1]) {
      const wing = group(jet);
      wing.scale.x = d;
      airfoil(
        wing,
        [
          [0.05, 0.35],
          [0.052, -0.332],
          [0.498, -0.432],
          [0.51, -0.299],
        ],
        0.019,
      );
      airfoil(
        wing,
        [
          [0.04, -0.371],
          [0.04, -0.672],
          [0.294, -0.707],
          [0.273, -0.57],
        ],
        0.016,
      );
      const fin = group(wing, 0.088, 0, 0.058);
      fin.rotation.y = -1.16;
      airfoil(
        fin,
        [
          [0, -0.23],
          [0, -0.599],
          [0.232, -0.666],
          [0.234, -0.556],
        ],
        0.012,
      );
      const engine = group(wing, 0.111, -0.155);
      spun(engine, [
        [0, -0.48],
        [0.062, -0.478],
        [0.082, -0.32],
        [0.071, 0.204],
        [0.01, 0.36],
      ]);
      circle(engine, -0.469, 0.06, 0.013);
      oval(engine, 0, -0.562, 0, 0.057, 0.18, 0.057, rim);
      tube(
        wing,
        [
          [0.057, 0.316, 0.027],
          [0.223, 0.088, 0.027],
          [0.498, -0.313, 0.027],
        ],
        0.009,
        rim,
      );
    }
    planes.push(jet);
  }
  root.userData.animate = (t, p, flight) =>
    planes.forEach((jet, i) => {
      const s = i ? 1 : -1;
      jet.rotation.set(
        -0.28,
        s * (0.24 + 0.13 * Math.sin(t * 1.4)),
        -s * (0.375 + 0.07 * Math.sin(t)),
      );
      jet.rotation.y *= 1 - flight;
      jet.rotation.z *= 1 - flight;
      jet.position.x = s * (0.25 + 0.214 * p);
      jet.position.y = 0.04 * Math.sin(1.66 * t + i * pi);
    });
}

// A faceted blade with a thick spine and a tapered edge. Each cross
// section gives the two edges in the XY plane and the ridge height.
function edgeBlade(parent, sections) {
  const vertices = [],
    triangles = [];
  for (const [x, y, u, v, d] of sections) {
    const n = vertices.length / 3;
    vertices.push(x, y, 0, (x + u) / 2, (y + v) / 2, d, u, v, 0, (x + u) / 2, (y + v) / 2, -d);
    if (n)
      for (let j = 0; j < 4; j++) {
        const a = n + j,
          b = n + ((j + 1) % 4);
        triangles.push(a - 4, b - 4, b, b, a, a - 4);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  add(parent, g);
  tube(
    parent,
    sections.map(([x, y]) => [x, y, 0]),
    0.009,
    rim,
  );
}
function fearGrip(parent, end) {
  spun(parent, [
    [0, -0.88],
    [0.072, -0.81],
    [0.045, -0.73],
    [0.04, end - 0.08],
    [0.071, end],
    [0.02, end + 0.07],
    [0, end + 0.07],
  ]);
  for (let i = 0; i < 9; i++) circle(parent, -0.74 + i * 0.045, 0.047, 0.009);
  circle(parent, end - 0.07, 0.054, 0.014);
}
function scythe(root) {
  const g = group(root, -0.23, 0);
  g.rotation.z = 0.2;
  fearGrip(g, 0.69);
  edgeBlade(g, [
    [-0.28, 0.53, -0.28, 0.53, 0],
    [-0.13, 0.75, -0.13, 0.56, 0.054],
    [0, 0.83, 0, 0.57, 0.085],
    [0.33, 0.79, 0.29, 0.54, 0.065],
    [0.63, 0.63, 0.53, 0.45, 0.05],
    [0.88, 0.39, 0.74, 0.29, 0.04],
    [1.04, 0.09, 0.96, 0.05, 0.026],
    [1.12, -0.23, 1.12, -0.23, 0],
  ]);
  axle(g, 0, 0.68, 0, 0.105, 0.17, rim);
  axle(g, 0, 0.68, 0.09, 0.065, 0.03);
}
function trident(root) {
  fearGrip(root, 0.24);
  for (const s of [-1, 0, 1]) {
    const g = group(root, s * 0.35, s ? -0.13 : 0);
    if (s)
      tube(
        root,
        [
          [0, 0.15, 0],
          [s * 0.27, 0.23, 0],
          [s * 0.35, 0.42, 0],
          [s * 0.35, 0.53, 0],
        ],
        0.044,
      );
    else
      tube(
        g,
        [
          [0, 0.23, 0],
          [0, 0.45, 0],
          [0, 0.64, 0],
        ],
        0.045,
      );
    edgeBlade(g, [
      [0, 0.56, 0, 0.56, 0],
      [-0.117, 0.49, 0.117, 0.49, 0.038],
      [-0.069, 0.71, 0.069, 0.71, 0.076],
      [0, 0.94, 0, 0.94, 0],
    ]);
  }
  oval(root, 0, 0.29, 0, 0.1, 0.135, 0.086, rim);
}
function throwingStar(root) {
  const g = group(root);
  add(g, new T.TorusGeometry(0.248, 0.09, 12, 48), green);
  add(g, new T.TorusGeometry(0.17, 0.022, 8, 48), rim);
  for (let j = 0; j < 6; j++) {
    const arm = group(g);
    arm.rotation.z = (j * tau) / 6;
    edgeBlade(arm, [
      [-0.15, 0.22, 0.16, 0.22, 0.062],
      [-0.21, 0.38, 0.25, 0.46, 0.09],
      [-0.21, 0.61, 0.09, 0.54, 0.06],
      [-0.36, 0.84, -0.36, 0.84, 0],
    ]);
    axle(arm, 0, 0.32, 0, 0.039, 0.18, rim);
  }
  root.userData.animate = (t) => (g.rotation.z = -t * 1.7);
}
function warAxe(root) {
  const g = group(root);
  g.rotation.z = -0.36;
  fearGrip(g, 0.71);
  for (const s of [-1, 1]) {
    const wing = group(g);
    wing.scale.x = s;
    edgeBlade(wing, [
      [0, 0.55, 0, 0.33, 0.095],
      [0.25, 0.62, 0.22, 0.28, 0.09],
      [0.46, 0.83, 0.43, 0.055, 0.088],
      [0.61, 0.64, 0.59, 0.18, 0.055],
      [0.67, 0.45, 0.67, 0.45, 0],
    ]);
    tube(
      wing,
      [
        [0.46, 0.83, 0],
        [0.61, 0.64, 0],
        [0.67, 0.45, 0],
        [0.59, 0.18, 0],
        [0.43, 0.055, 0],
      ],
      0.016,
      rim,
    );
  }
  axle(g, 0, 0.45, 0, 0.134, 0.214, rim);
  axle(g, 0, 0.45, 0.11, 0.091, 0.038);
}
function morningStar(root) {
  const g = group(root);
  g.rotation.z = -0.29;
  fearGrip(g, 0.29);
  const head = group(g, 0, 0.443);
  oval(head, 0, 0, 0, 0.302, 0.302, 0.302);
  for (let j = -1; j <= 1; j++) {
    const a = (j * pi) / 4;
    circle(head, 0.3 * Math.sin(a), 0.302 * Math.cos(a), 0.016);
    for (let k = 0; k < 8; k++) {
      const pin = group(head);
      pin.rotation.order = 'YXZ';
      pin.rotation.y = ((k + j * 0.5) * tau) / 8;
      pin.rotation.x = pi / 2 - a;
      add(pin, new T.CylinderGeometry(0, 0.079, 0.232, 7), rim, 0, 0.391, 0);
    }
  }
  root.userData.animate = (t) => (head.rotation.y = t * 0.91);
}
function cobra(root) {
  for (let j = 0; j < 3; j++) {
    const coil = add(
      root,
      new T.TorusGeometry(0.52 - j * 0.087, 0.119, 12, 54),
      green,
      0,
      -0.68 + j * 0.113,
      0,
    );
    coil.rotation.x = 1.18;
  }
  const neck = group(root, 0, -0.46);
  tube(
    neck,
    [
      [0.27, 0, 0.21],
      [0.32, 0.19, 0],
      [0.05, 0.41, -0.17],
      [-0.08, 0.71, -0.2],
      [0, 1.03, 0.02],
    ],
    0.147,
  );
  for (const s of [-1, 1]) {
    const hood = oval(neck, s * 0.199, 0.79, -0.16, 0.221, 0.39, 0.116);
    hood.rotation.z = -s * 0.42;
    for (let i = 0; i < 5; i++)
      tube(
        neck,
        [
          [0, 0.42 + i * 0.087, 0],
          [s * (0.2 + i * 0.035), 0.55 + i * 0.094, -0.038],
          [s * (0.27 + i * 0.032), 0.65 + i * 0.097, -0.103],
        ],
        0.014,
        rim,
      );
    oval(neck, s * 0.118, 1.1, 0.205, 0.044, 0.027, 0.033, rim);
    add(neck, new T.CylinderGeometry(0.036, 0, 0.163, 8), rim, s * 0.104, 0.894, 0.24);
    tube(
      neck,
      [
        [0, 0.887, 0.27],
        [0, 0.769, 0.344],
        [s * 0.06, 0.709, 0.433],
      ],
      0.008,
      rim,
    );
  }
  oval(neck, 0, 1.053, 0.125, 0.195, 0.16, 0.204);
  const jaw = oval(neck, 0, 0.819, 0.16, 0.137, 0.046, 0.123);
  root.userData.animate = (t,p,flight) => {
    neck.rotation.set(.09*Math.sin(3*t)+.39*flight,.17*Math.sin(2*t),(.154-.12*flight)*Math.sin(t*2.9));
    neck.position.z=.56*flight;
    jaw.position.y=.83+.033*Math.cos(5*t)-.14*flight;
    jaw.rotation.x=.67*flight;
  };
}

// Red Corps: independently animated solids, using the existing volume shader.
function fang(root,x,y,z,r,h,angle=0) {
  const o=add(root,new T.CylinderGeometry(.002,r,h,10),rim,x,y,z);
  o.rotation.z=angle;
  return o;
}
function trap(root) {
  const halves=[];
  for(const s of [-1,1]){
    const g=group(root);
    halves.push(g);
    const rail=add(g,new T.TorusGeometry(.764,.072,9,56,pi),green);
    rail.rotation.x=pi/2;
    rail.scale.y=s*.77;
    for(let i=1;i<12;i++){
      const t=(i+(s===1?.22:-.22))*pi/12;
      fang(g,.758*Math.cos(t),.11,.581*s*Math.sin(t),.058,.238);
    }
  }
  for(const s of [-1,1])oval(root,s*.75,0,0,.115,.117,.122,rim);
  box(root,0,-.02,0,1.47,.07,.14);
  oval(root,0,-.01,0,.24,.07,.24,rim);
  root.rotation.x=.56;
  root.userData.animate=t=>{
    const a=.24+.95*(.5+.5*Math.cos(t*3.9))**3;
    halves[0].rotation.x=a; halves[1].rotation.x=-a;
  };
}
// Integrate through the rotating plume from the near side to the far side.
// A winding core, rising turbulent sheath and torn crown move independently.
function firestorm(root) {
  const plane = new T.BufferGeometry();
  plane.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  plane.setIndex([0,1,2,0,2,3]);
  add(root, plane, new T.ShaderMaterial({
    uniforms:shared, transparent:true, depthWrite:false, side:T.DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float clock,fill,release;
      uniform sampler2D grain;
      float n(vec2 p){return texture2D(grain,p/128.).x;}
      float fbm(vec2 p){return n(p)*.55+n(p*2.14)*.27+n(p*4.4)*.13+n(p*9.2)*.05;}
      void main(){
        float h=(v.y+.95)*.52, t=clock*1.6;
        float x=v.x-.097*sin(5.*h-t*1.5)-.052*sin(10.*h+t*2.);
        float r=.075+.51*h*h+.042*sin(14.*h-t*3.);
        float lift=h*6.-t*2.;
        float f=fbm(vec2(x*7.,lift*1.3));
        float edge=smoothstep(-.01,.14,h)*(1.-smoothstep(.64,1.,h+.39*(f-.48)));
        edge*=smoothstep(h-.06,h+.08,fill*1.27-.18*f)*smoothstep(release*1.3-.1,release*1.3+.04,h);
        if(edge<.005 || abs(x)>r+.34)discard;
        float fire=0.;
        for(int i=0;i<9;i++){
          float z=(float(i)-4.)*.24;
          vec2 p=vec2(x,z*(r+.095));
          float theta=atan(p.y,p.x+.00001);
          float winding=theta*2.+15.*h-t*5.+f*3.;
          float turbulence=fbm(vec2(sin(winding)*1.45+length(p)*9.,lift+cos(winding)*.7));
          float d=length(p)-r+(turbulence-.5)*(.34+.29*h)+.068*sin(winding);
          float filament=exp(-abs(d)*19.)*(.38+.72*turbulence);
          float core=exp(-length(p)*7.)*(1.-h)*.51;
          fire+=(filament+core)*.27;
        }
        fire*=edge*(.72+.69*f);
        float glow=exp(-abs(x)*3.7)*edge;
        vec3 c=vec3(1.18,.024,.016)+vec3(.17,.34,.03)*smoothstep(.23,.83,fire)
                 +vec3(.17,.61,.53)*smoothstep(.78,1.45,fire);
        gl_FragColor=vec4(c,clamp(fire*2.45+glow*.29,0.,1.));
      }`
  }));
}
function wreckingBall(root){
  const chain=group(root,0,.79);
  for(let i=0;i<7;i++){
    const link=add(chain,new T.TorusGeometry(.071,.023,8,22),rim,0,-i*.132,0);
    link.scale.y=1.42;link.rotation.y=i%2?1.22:.12;
  }
  const ball=group(chain,0,-1.13);
  oval(ball,0,0,0,.379,.379,.379);
  for(let j=0;j<3;j++)circle(ball,0,.377,.021).rotation.z=j*pi/3;
  for(let k=0;k<16;k++){
    const pin=group(ball);pin.rotation.set(k*1.16,k*.58,k*2.4);
    fang(pin,0,.439,0,.097,.204);
  }
  root.userData.animate=t=>{chain.rotation.z=.35*Math.sin(2.5*t);ball.rotation.y=t};
}
function wings(root){
  const halves=[];
  for(const s of [-1,1]){
    const g=group(root);halves.push(g);g.scale.x=s;
    const tips=[[.92,.56],[.865,-.085],[.615,-.262],[.364,-.396],[.108,-.57]];
    const top=[.554,.391,.067];
    tube(g,[[0,-.245,0],[.22,.10,.04],top,[.81,.48,0],[.92,.56,0]],.038);
    for(let i=0;i<tips.length;i++){
      const [x,y]=tips[i];
      tube(g,[top,[(x+.554)*.5,(y+.391)*.5+.038,.11],[x,y,0]],.023,rim);
      if(!i)continue;
      const [a,b]=tips[i-1],p=[],idx=[];
      for(let j=0;j<=12;j++){
        const u=j/12,arch=.144*Math.sin(pi*u);
        p.push(.554,.391,.067,a+(x-a)*u-arch*.26,b+(y-b)*u+arch*.74,-arch*.35);
        if(j)idx.push(2*j,2*j-1,2*j+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();
      add(g,geo,glass);
    }
  }
  oval(root,0,-.137,0,.096,.247,.092);
  root.userData.animate=t=>{const f=.56*Math.sin(t*4);halves[0].rotation.y=f;halves[1].rotation.y=-f};
}
function saw(root){
  const g=group(root);
  for(const [r,w] of [[.149,.05],[.572,.079],[.65,.023]])add(g,new T.TorusGeometry(r,w,10,72),green);
  for(let i=0;i<14;i++){
    const tooth=group(g);tooth.rotation.z=tau*i/14;
    fang(tooth,0,.716,0,.126,.27,-.61);
    if(i%2===0)tube(tooth,[[0,.14,0],[.14,.32,0],[.11,.58,0]],.059);
  }
  oval(g,0,0,0,.112,.112,.101,rim);
  root.rotation.x=.26;root.userData.animate=t=>g.rotation.z=-3.2*t;
}
function skull(root){
  const jaw=group(root,0,-.23);
  oval(root,0,.145,-.07,.519,.49,.387);
  oval(root,0,-.118,.055,.315,.246,.273);
  for(const s of [-1,1]){
    tube(root,[[.33*s,.323,0],[.585*s,.426,0],[.704*s,.601,0]],.106);
    fang(root,.746*s,.688,0,.101,.332,-s*.37);
    oval(root,.343*s,-.121,.142,.147,.133,.169);
    oval(root,.225*s,.02,.309,.17,.072,.068,rim).rotation.z=s*.37;
    box(root,.234*s,.157,.282,.424,.104,.14,.045).rotation.z=s*.39;
    tube(jaw,[[.347*s,.135,0],[.32*s,-.206,.148],[.20*s,-.316,.284],[0,-.338,.319]],.066);
    fang(root,.272*s,-.36,.291,.067,.277,pi);
  }
  for(let j=-2;j<=2;j++){
    fang(root,.083*j,-.345,.298,.049,.153,pi);
    fang(jaw,.083*j,-.24,.304,.044,.139);
  }
  root.userData.animate=t=>{jaw.rotation.x=.39+.33*Math.sin(t*3);root.rotation.y=.18*Math.cos(t*1.3)};
}

// Hope. Keep the animated parts attached to local hinges as the ring turns.
function dove(root) {
  const bird = group(root, 0, -0.08);
  const wings = [];
  oval(bird, 0, 0, 0, 0.145, 0.31, 0.2);
  oval(bird, 0.075, 0.246, 0.102, 0.133, 0.135, 0.136, rim);
  oval(bird, 0.151, 0.272, 0.205, 0.027, 0.027, 0.021);
  add(bird, new T.CylinderGeometry(0, 0.046, 0.153, 8), rim, 0.244, 0.242, 0.134).rotation.z = -1.72;
  for (let j = -3; j <= 3; j++) {
    oval(bird, 0.05 * j, -0.343, -0.08, 0.059, 0.234, 0.042, rim).rotation.z = 0.176 * j;
  }
  for (const sign of [-1, 1]) {
    const wing = group(bird, sign * 0.085, 0.075);
    wing.scale.x = sign;
    wings.push(wing);
    oval(wing, 0.218, 0.072, 0, 0.32, 0.167, 0.063).rotation.z = 0.41;
    for (let j = 0; j < 9; j++) {
      const a = 0.24 + j * 0.116;
      const feather = group(wing, 0.32 + j * 0.038, -0.142 + j * 0.057, -0.012 * j);
      feather.rotation.z = a;
      oval(feather, 0, 0, 0, 0.164 + 0.018 * j, 0.065, 0.038, j % 2 ? green : rim);
      oval(feather, -0.1, 0.005, 0.049, 0.13, 0.039, 0.024);
    }
  }
  root.userData.animate = (t,p,flight) => {
    const beat = Math.sin(t * 4 + flight*6);
    bird.rotation.z=.29*flight*Math.sin(5*t);
    bird.position.y = -0.08 + 0.043 * Math.cos(t * 4);
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1;
      wings[j].rotation.z = s * (0.09 + 0.34 * beat);
      wings[j].rotation.y = s * 0.37 * Math.cos(t * 4);
    }
  };
}

function heart(root) {
  const pulse = group(root);
  // A closed, softly bevelled heart with a pulse tracing its front face.
  const loop = Array.from({ length: 65 }, (_, i) => {
    const a = (i * tau) / 64;
    return [
      0.7 * Math.sin(a) ** 3,
      0.073 + 0.043 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
      0,
    ];
  });
  tube(pulse, loop, 0.042, rim);
  const vertices = [];
  for (let j = 1; j < loop.length; j++) {
    for (const z of [-0.19, 0.19]) vertices.push(...loop[j - 1], ...loop[j], 0, 0, z);
  }
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  body.computeVertexNormals();
  add(pulse, body, glass);
  const wave = [
    [-0.62, 0],
    [-0.35, 0],
    [-0.24, 0.115],
    [-0.13, -0.136],
    [0.012, 0.335],
    [0.143, -0.26],
    [0.251, 0.04],
    [0.33, 0],
    [0.62, 0],
  ];
  tube(
    pulse,
    wave.map(([x, y]) => [x, y, 0.21]),
    0.026,
    rim,
  );
  const spark = oval(pulse, 0, 0, 0.21, 0.056, 0.056, 0.056, rim);
  root.userData.animate = (t) => {
    const phase = (t * 0.84) % 1;
    pulse.scale.setScalar(
      1 +
        0.105 * Math.exp(-((phase - 0.42) ** 2) * 330) +
        0.06 * Math.exp(-((phase - 0.61) ** 2) * 390),
    );
    const u = phase * (wave.length - 1),
      k = Math.floor(u);
    spark.position.set(...wave[k].map((v, i) => v + (wave[k + 1][i] - v) * (u - k)), 0.22);
  };
}

function guidingStar(root) {
  const compass = group(root);
  for (const r of [0.536, 0.602]) add(compass, new T.TorusGeometry(r, 0.014, 8, 72), rim);
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    box(
      compass,
      0.565 * Math.sin(a),
      0.565 * Math.cos(a),
      0,
      0.013,
      0.049,
      0.022,
      0.004,
      rim,
    ).rotation.z = -a;
  }
  const star = group(root);
  for (let i = 0; i < 8; i++) {
    const ray = group(star);
    ray.rotation.z = (i * pi) / 4;
    const length = i % 2 ? 0.46 : i % 4 ? 0.7 : 0.89;
    const w = i % 2 ? 0.083 : 0.135;
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-w, 0.134, 0, w, 0.134, 0, 0, 0, 0.21, 0, length, 0, 0, 0, -0.21],
        3,
      ),
    );
    g.setIndex([0, 2, 3, 3, 2, 1, 1, 4, 3, 3, 4, 0, 0, 4, 2, 1, 2, 4]);
    const faces = g.toNonIndexed();
    faces.computeVertexNormals();
    add(ray, faces, i % 2 ? green : rim);
  }
  oval(star, 0, 0, 0.17, 0.104, 0.104, 0.103, rim);
  root.userData.animate = (t) => {
    compass.rotation.z = t * 0.17;
    star.rotation.z = 0.155 * Math.sin(t * 1.4);
    star.scale.setScalar(0.96 + 0.04 * Math.cos(t * 2.6));
  };
}

function lotus(root) {
  const flower = group(root, 0, -0.32);
  flower.rotation.x = 0.31;
  const petals = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 10 - 2 * layer;
    for (let i = 0; i < count; i++) {
      const stem = group(flower);
      stem.rotation.y = (tau * (i + 0.5 * layer)) / count;
      const hinge = group(stem, 0, 0, 0.07);
      const petal = spun(
        hinge,
        [
          [0, 0],
          [0.11, 0.15],
          [0.196, 0.4],
          [0.174, 0.58],
          [0.113, 0.71],
          [0, 0.91],
        ],
        layer === 1 ? rim : green,
      );
      petal.scale.set(1, 1 - layer * 0.085, 0.39);
      petals.push([hinge, layer, i]);
    }
  }
  oval(flower, 0, 0.55, 0, 0.173, 0.192, 0.173, rim);
  for (let j = 0; j < 3; j++) circle(root, -0.49 - 0.045 * j, 0.45 + 0.17 * j, 0.01).rotation.x += 0.24;
  root.userData.animate = (t, p) => {
    flower.rotation.y = t * 0.24;
    for (const [petal, layer, i] of petals)
      petal.rotation.x = 0.12 + p * (1.21 - layer * 0.46 + 0.09 * Math.sin(t * 1.7 + i * 0.32));
  };
}

function lighthouse(root) {
  spun(root, [
    [0, -0.78],
    [0.4, -0.78],
    [0.4, -0.68],
    [0.29, -0.63],
    [0.158, 0.345],
    [0.283, 0.38],
    [0.283, 0.425],
    [0, 0.425],
  ]);
  for (let i = 0; i < 3; i++) {
    const y = -0.52 + 0.277 * i;
    circle(root, y, 0.287 - 0.037 * i, 0.027);
    oval(root, 0, y + 0.144, 0.24 - 0.037 * i, 0.035, 0.061, 0.034, rim);
  }
  for (const r of [0.365, 0.419, 0.7]) circle(root, r, 0.258, 0.019);
  add(root, new T.CylinderGeometry(0.01, 0.301, 0.183, 32), green, 0, 0.806);
  oval(root, 0, 0.91, 0, 0.033, 0.044, 0.033, rim);
  for (let i = 0; i < 6; i++)
    add(
      root,
      new T.CylinderGeometry(0.014, 0.014, 0.28, 8),
      rim,
      0.224 * Math.sin((tau * i) / 6),
      0.56,
      0.224 * Math.cos((tau * i) / 6),
    );
  oval(root, 0, 0.56, 0, 0.121, 0.121, 0.121, rim);
  const beacon = group(root, 0, 0.56);
  for (const s of [-1, 1]) {
    const cone = add(beacon, new T.CylinderGeometry(0.02, 0.183, 0.81, 32, 1, true), glass, 0.47 * s);
    cone.rotation.z = (s * pi) / 2;
  }
  const waves = [0, 1, 2].map((i) => circle(root, -0.8, 0.45 + i * 0.13, 0.013));
  root.userData.animate = (t) => {
    beacon.rotation.y = t * 1.53;
    waves.forEach((w, i) => {
      w.position.y = -0.79 + 0.033 * Math.sin(t * 2.6 - i);
      w.rotation.x = pi / 2 + 0.107;
    });
  };
}

function treeOfLife(root) {
  const crown = group(root, 0, -0.15);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (0.25 + 0.127 * i);
      tube(
        root,
        [
          [0, -0.34, 0],
          [0.08 * s, -0.58, 0],
          [x * 0.57, -0.69, i * 0.03],
          [x, -0.81 + 0.03 * i, 0.02],
        ],
        0.034,
      );
    }
  }
  tube(
    root,
    [
      [0, -0.67, 0],
      [0.033, -0.41, 0],
      [-0.018, -0.158, 0],
      [0, 0.147, 0],
    ],
    0.087,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.326,
      x = Math.sin(a) * 0.65,
      y = 0.12 + 0.66 * Math.cos(a),
      z = 0.117 * Math.sin(i * 2);
    tube(
      crown,
      [
        [0, 0, 0],
        [0.35 * x, 0.35 * y, z * 0.2],
        [x * 0.67, 0.56 * y, z],
        [x, y, z],
      ],
      0.034,
    );
    for (let j = -1; j <= 1; j++) {
      const leaf = oval(
        crown,
        x + 0.116 * j,
        y + 0.056 - 0.086 * Math.abs(j),
        z + 0.084 * j,
        0.074,
        0.159,
        0.044,
        j ? green : rim,
      );
      leaf.rotation.z = -a * 0.5 - j * 0.68;
    }
  }
  root.userData.animate = (t, p) => {
    crown.rotation.z = 0.08 * Math.sin(t * 1.72);
    crown.scale.setScalar(0.53 + 0.47 * p);
  };
}

// Orange constructs
function crown(root) {
  const g=group(root,0,-.24);
  spun(g,[[.5,0],[.56,0],[.61,.28],[.53,.28],[.5,0]]);
  for (let i=0;i<9;i++){
    const s=group(g);
    s.rotation.y=i*tau/9;
    const h=i%3===0?.51:.37;
    add(s,new T.CylinderGeometry(.016,.194,h,4),rim,0,.27+h/2,.55).rotation.x=.25;
    oval(s,0,.26+h,.55+h*.24,.064,.064,.064);
    oval(s,0,.13,.59,.058,.094,.035,rim);
  }
  circle(g,0,.55,.037);circle(g,.25,.59,.024);
  root.rotation.x=.24;
  root.userData.animate=t=>g.rotation.y=t*.36;
}
function treasure(root){
  const lid=group(root,0,.08,-.35);
  box(root,0,-.17,0,1.35,.49,.71,.05);
  box(lid,0,.15,.35,1.35,.32,.71,.116);
  for(const x of [-.48,.48]){
    box(root,x,-.17,0,.092,.52,.75,.02,rim);
    box(lid,x,.15,.35,.092,.355,.75,.028,rim);
  }
  for(let i=0;i<25;i++)oval(root,.78*(i%5/4-.5),.09+Math.sin(i*17)*.059,.55*(Math.floor(i/5)/4-.5),.115,.087,.102,rim);
  box(root,0,.02,.37,.21,.25,.06,.02,rim);
  oval(root,0,.045,.4,.045,.045,.02);
  root.rotation.x=.29;
  root.userData.animate=t=>lid.rotation.x=-.81-.29*Math.sin(t*2);
}
function opal(root){
  const gem=group(root);
  for(const [a,b,h,y] of [[.36,.66,.26,.37],[.66,.01,.91,-.215]]){
    const shape=add(gem,new T.CylinderGeometry(a,b,h,9),glass,0,y);
    shape.geometry=shape.geometry.toNonIndexed();shape.geometry.computeVertexNormals();
  }
  for(let i=0;i<9;i++){
    const s=group(gem);s.rotation.y=i*tau/9;
    tube(s,[[0,.5,.36],[0,.24,.66],[0,-.67,0]],.012,rim);
  }
  oval(gem,0,.13,0,.19,.19,.19,rim);
  root.userData.animate=t=>gem.rotation.set(.14,t*.72,.14*Math.sin(t));
}
function hook(root){
  for(let i=0;i<5;i++){
    const link=add(root,new T.TorusGeometry(.102,.03,8,32),rim,0,.71-i*.177);
    link.rotation.y=i*pi/2;
  }
  const tip=group(root);
  tube(tip,[[0,.02,0],[0,-.24,0],[-.14,-.53,0],[.14,-.71,0],[.4,-.55,0],[.4,-.33,0]],.073);
  add(tip,new T.CylinderGeometry(0,.123,.34,9),rim,.37,-.24).rotation.z=.38;
  root.userData.animate=t=>tip.rotation.z=.44*Math.sin(t*2.5);
}
function coins(root){
  const cash=[];
  for(let j=0;j<17;j++){
    const coin=group(root);
    add(coin,new T.CylinderGeometry(.128,.128,.042,24));
    circle(coin,.019,.106,.01);
    box(coin,0,.025,0,.08,.01,.08,.003,rim);
    cash.push(coin);
  }
  root.userData.animate=t=>cash.forEach((coin,i)=>{
    const a=(t*.49+i/17)%1, b=a*tau*1.6+t;
    coin.position.set(.54*Math.sin(b),a*1.44-.72,.5*Math.cos(b));
    coin.rotation.set(b*1.4,0,b);
  });
}
function key(root){
  add(root,new T.TorusGeometry(.241,.066,12,48),green,0,.47);
  for (const s of [-1,1])add(root,new T.TorusGeometry(.128,.039,10,32),rim,.204*s,.47);
  box(root,0,-.26,0,.107,.962,.117);
  for (let j=0;j<3;j++)box(root,.114,-.68+j*.13,0,j===1?.19:.34,.078,.109,.014,rim);
  for (const y of [.15,.078])circle(root,y,.079,.025);
  root.rotation.z=-.49;
  root.userData.animate=t=>root.rotation.y=.5*Math.sin(t*2);
}

const build = [
  hand,
  horn,
  cube,
  mitts,
  claw,
  muzzle,
  shield,
  blade,
  hammer,
  lance,
  band,
  drill,
  hotRod,
  energyOrb,
  trussBridge,
  twinBlades,
  brickWall,
  twinJets,
  scythe,
  trident,
  throwingStar,
  warAxe,
  morningStar,
  cobra,
  trap, firestorm, wreckingBall, wings, saw, skull,
  dove, heart, guidingStar, lotus, lighthouse, treeOfLife,
  crown, treasure, opal, hook, coins, key,
];
// Grip attachment points in each mesh's local space.
const anchor = [
  -0.89, -0.684, 0, -0.75, -0.88, -0.56, 0, -0.717, -0.72, -0.72, -0.688, -0.83, -0.48, -0.72,
  -0.46, -0.68, -0.6, -0.64, -0.78, -0.78, -0.65, -0.72, -0.76, -0.7,
  -.62,-.78,-.84,-.57,-.78,-.62,
  -.5, -.66, -.84, -.54, -.8, -.8,
  -.48, -.44, -.67, -.8, -.74, -.77,
];

export function initConstructs() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.id = 'hardlight';
  canvas.setAttribute('aria-hidden', 'true');
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  camera.position.z = 5;
  const scene = new T.Scene(),
    cache = [];
  let vessel;
  let current = -1,
    jaws = [],
    bit;
  function render(i, time, power, fade, yaw = 0, size = 448, flight = 0) {
    if (i !== current) {
      if (cache[current]) scene.remove(cache[current]);
      current = i;
      if (!cache[i]) {
        const root = new T.Group();
        build[i](group(root));
        cache[i] = root;
      }
      scene.add(cache[i]);
      bit = null;
      jaws = [];
      cache[i].traverse((m) => {
        if (m.userData.bit) bit = m;
        if (m.userData.jaw) jaws.push(m);
      });
    }
    shared.clock.value = time;
    shared.fill.value = power;
    shared.release.value = fade;
    shared.flexion.value = 0;
    shared.variant.value = i >= 36 ? 6 : i >= 30 ? 5 : i >= 24 ? 4 : i >= 18 ? 3 : i >= 12 ? 2 : i === 2 || i === 6 ? 1 : 0;
    const o = cache[i];
    const drift = 1 + shared.heat.value * Math.sin(time * 15) * 0.85;
    o.rotation.set(
      0.052 * Math.sin(time * 1.4) * drift,
      yaw * 0.6 + Math.sin(time * 1.12) * 0.167 * drift + 0.4 * (1 - power),
      0.029 * Math.sin(time * 1.5) * drift,
    );
    // -X is the nose of the car. Turn it into the lens as the jets bank away.
    if (i === 12) {
      o.children[0].children[0].rotation.set(
        0.32 - 0.24 * flight,
        0.59 + (pi / 2 - 0.59) * flight,
        -0.06 * (1 - flight),
      );
    }
    if (i === 12 || i === 17) {
      o.rotation.x = o.rotation.x * (1 - flight) - (i === 17 ? 1.05 * flight : 0);
      o.rotation.y *= 1 - flight;
      o.rotation.z *= 1 - flight;
    }
    o.children[0].userData.animate?.(time, power, flight);
    if (bit) bit.rotation.y = time * 7;
    for (const jaw of jaws) jaw.rotation.x = -0.121 + 0.125 * Math.sin(time * 3.2);
    if (canvas.width !== size || canvas.height !== size) renderer.setSize(size, size, false);
    const frame = i === 1 || i === 4 ? o.children[0].children[0] : o.children[0];
    const point = frame.localToWorld(V(0, anchor[i], i === 10 ? -0.176 : 0));
    shared.origin.value.set(point.x, point.y);
    renderer.render(scene, camera);
    if (i === 8 || i === 11) {
      const contact = frame.localToWorld(V(0, i === 8 ? 0.548 : 0.93, 0));
      canvas.contact = { x: contact.x / 2, y: -contact.y / 2 };
    }
    canvas.pivot = { x: point.x / 2, y: -point.y / 2 };
    return canvas;
  }
  // Apply each hand's independent transform in clip space, keeping the
  // lighting, seams and materialization wave in the mesh's local space.
  const wearCamera = camera.clone();
  const wearScenes = {};
  function wear(parts, w, h, time, power, fade, fidelity = false) {
    const ratio = fidelity
      ? Math.min(2, 2048 / Math.max(w, h))
      : Math.min(1.35, 1100 / Math.max(w, h));
    const W = Math.round(w * ratio),
      H = Math.round(h * ratio);
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    shared.clock.value = time;
    shared.fill.value = power;
    shared.release.value = fade;
    shared.variant.value = 0;
    renderer.autoClear = false;
    renderer.clear();
    for (const part of parts) {
      const { type, x, y, sx, sy, mirror, angle, tilt, yaw } = part;
      if (!wearScenes[type]) {
        const layer = new T.Scene();
        const model = group(layer);
        if (type === 'mitt') mitten(model);
        else if (type === 'helmet') helmet(model);
        else cuff(model);
        wearScenes[type] = { layer, model };
      }
      const { layer, model } = wearScenes[type];
      shared.flexion.value = part.curl || 0;
      shared.inside.value = part.palm < 0 ? -1 : 1;
      model.rotation.set(tilt, yaw * mirror, 0);
      const pivot = model.localToWorld(V(0, type === 'mitt' ? -0.64 : 0, 0));
      shared.origin.value.set(pivot.x, pivot.y);
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const xx = c * mirror * sx,
        xy = s * sy,
        yx = s * mirror * sx,
        yy = -c * sy;
      const dx = x - xx * pivot.x - xy * pivot.y,
        dy = y - yx * pivot.x - yy * pivot.y;
      const transform = camera.projectionMatrix
        .clone()
        .set(
          (2 * xx) / w,
          (2 * xy) / w,
          0,
          (2 * dx) / w - 1,
          (-2 * yx) / h,
          (-2 * yy) / h,
          0,
          1 - (2 * dy) / h,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          1,
        );
      wearCamera.projectionMatrix.copy(camera.projectionMatrix).premultiply(transform);
      wearCamera.projectionMatrixInverse.copy(wearCamera.projectionMatrix).invert();
      renderer.clearDepth();
      renderer.render(layer, wearCamera);
    }
    renderer.autoClear = true;
    return canvas;
  }
  return {
    render,
    wear,
    canvas,
    async prepareVessel() {
      vessel ??= await loadVessel();
    },
    vessel(phase, time, size) {
      if (!vessel) return false;
      if (canvas.width !== size || canvas.height !== size) renderer.setSize(size, size, false);
      projectVessel(renderer, camera, vessel, phase, time);
      return true;
    },
    setCorruption(value, heat = 0) {
      shared.heat.value = heat;
      shared.corruption.value = value;
    },
  };
}
