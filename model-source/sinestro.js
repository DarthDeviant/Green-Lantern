// Dimensions in millimetres. Build with esbuild like gardner.js.
import * as T from 'three';
import { fresnel, shadeLens } from './fresnel.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const ring = new T.Group();
ring.name = 'Sinestro Corps • Fear';
ring.scale.setScalar(0.001);
let seed = 151;
const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
function etch() {
  const N = 384;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(N, N);
  const l = Float32Array.from({ length: 256 * 256 }, rand);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    const a = i & 255,
      b = (i + 1) & 255,
      t = (j & 255) * 256,
      d = ((j + 1) & 255) * 256;
    return (l[a + t] * (1 - u) + l[b + t] * u) * (1 - v) + (l[a + d] * (1 - u) + l[b + d] * u) * v;
  }
  const h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) {
    const x = (i % N) * 0.019,
      y = Math.floor(i / N) * 0.019;
    const t =
      noise(x, y) +
      0.38 * noise(3 * x, 3 * y) +
      0.15 * noise(8 * x, 8 * y) +
      0.068 * noise(17 * x, 17 * y) +
      0.025 * noise(47 * x, 47 * y);
    h[i] =
      0.34 * t +
      0.038 * rand() +
      1.42 * Math.exp(-Math.abs(t - 0.793) * 40) +
      0.26 * Math.exp(-Math.abs(t - 1.05) * 55);
  }
  // Hairline tool marks in the amber, deep branching fissures in the casting.
  for(let i=0;i<660;i++){
    let x=rand()*N,y=rand()*N, a=rand()*6.28;
    const length=3+rand()*25;
    for(let j=0;j<length;j++){
      h[(Math.floor(y+N)%N)*N+Math.floor(x+N)%N]-=.12;
      x+=Math.cos(a); y+=Math.sin(a);
    }
  }
  for (let i = 0; i < h.length; i++) {
    const a = 1.66 * (h[i] - h[(i + 1) % h.length]),
      b = 1.66 * (h[i] - h[(i + N) % h.length]);
    const v = new T.Vector3(a, b, 1).normalize();
    im.data.set([128 + 127 * v.x, 128 + 127 * v.y, 128 + 127 * v.z, 255], i * 4);
  }
  ctx.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
const relief = etch();
function finish(name, color, metalness, roughness, texture = 0, emissive = 0) {
  const m = new T.MeshStandardMaterial({ color, metalness, roughness, emissive });
  if (texture) {
    m.normalMap = relief;
    m.normalScale.setScalar(texture);
  }
  m.name = name;
  return m;
}
const cast = finish('Meteoric silver', 0x5b565e, 0.94, 0.235, 3.75);
const sleeve = finish('Polished sleeve', 0xa7a6a5, 0.95, 0.19);
const dark = finish('Black rhodium', 0x28232a, 0.78, 0.31);
const gold = finish('Malachite enamel', 0xaf8606, 0.82, 0.32, 0.32, 0x4a3700);
const core = finish('Emerald lens', 0xffc907, 0.53, 0.17, 0, 0x774100);
core.vertexColors = true;
function add(name, g, m, z = 0) {
  const mesh = new T.Mesh(g, m);
  mesh.name = name;
  mesh.position.z = z;
  ring.add(mesh);
  return mesh;
}
// Sweep the curved shoulders around a true circular bore, rolling the
// edges into an elliptical comfort fit. A trim strip follows each shoulder.
const pi = Math.PI,
  tau = 2 * pi;
function surface(name, mat, nu, nv, at) {
  const p = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = i / nu,
        v = j / nv,
        n = p.length / 3;
      p.push(...at(u, v));
      uv.push(u, v);
      if (i < nu && j < nv) idx.push(n, n + nv + 1, n + 1, n + 1, n + nv + 1, n + nv + 2);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeTangents();
  mat.side = T.DoubleSide;
  add(name, geo, mat);
}
function contour(t, s, d) {
  const h = 4.6 + 4.85 * ((1 + Math.cos(t)) / 2) ** 1.4;
  const r =
    11.48 +
    3.05 * Math.exp(-(((Math.sqrt(t * t + 0.02) - 0.61) / 0.62) ** 2)) +
    0.2 * Math.cos(t) -
    s * s * 0.49;
  const dents=(.06*Math.cos(t*23+s*5)+.069*Math.sin(t*65-s*9)+.048*Math.sin(70*t+32*s))*Math.min(1,Math.abs(s)*1.3);
  return [(r+d+dents)*Math.sin(t),s*h,(r+d+dents)*Math.cos(t)];
}
surface('Fractured casting', cast, 160, 32, (u, v) => contour(tau * (u - 0.5), (v - 0.5) * 1.91, 0));
surface('Mirror bore', sleeve, 144, 6, (u, v) => [
  10 * Math.sin(u * tau),
  contour(tau * (u - 0.5), 2 * v - 1, 0)[1],
  -10 * Math.cos(u * tau),
]);
for (const side of [-1, 1]) {
  surface('Burnished bevel', sleeve, 160, 8, (u, v) => {
    const t = tau * (u - 0.5),
      [x, y, z] = contour(t, 0.955 * side, 0),
      r = Math.hypot(x, z);
    const rad = 10 + (r - 10) * (0.5 + 0.5 * Math.cos(pi * v));
    return [rad * Math.sin(t), y * (1 + 0.047 * v) + side * 0.23 * Math.sin(pi * v), rad * Math.cos(t)];
  });
  for (const [mat, n, off, d] of [
    [dark, 'Inlay lip', 0.048, 0.115],
    [gold, 'Amber shoulder', 0, 0.17],
  ]) {
    surface(n, mat, 64, 32, (u, v) => {
      const q = 2 * v - 1,
        t = 0.30 + u * (1.28 + off - 0.12*q**4);
      return contour(side * t, q * (0.70 - 0.22*u + off), d + 0.085 * (1 - q * q));
    });
  }
}
function profile(name, m, points) {
  const part = add(
    name,
    new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      112,
    ),
    m,
  );
  part.rotation.x = pi / 2;
  return part;
}
profile('Obsidian crown', dark, [
  [0, 10.9],
  [8.25, 10.9],
  [8.84, 11.8],
  [9.04, 12.9],
  [8.94, 13.65],
  [8.76, 13.91],
  [8.51, 14],
  [0, 14],
]);
profile('Amber field', gold, [
  [0, 13.96],
  [8.54, 13.96],
  [8.43, 14.12],
  [0, 14.12],
]);
// Build with ?origin=2011 for the smooth variant. Hal and Guy share the stepped optic.
const legacy = new URLSearchParams(location.search).get('origin') === '2011';
if (legacy) {
  profile('Amber cabochon', core, [
    [0,14.08], [3.04,14.08], [3.04,14.39],
    ...Array.from({length:39}, (_, i) => {
      const r = 3.04 * (1 - i/38);
      return [r, 14.48 + .63 * (1 - (r/3.04)**2)];
    }),
  ]);
} else {
  const iris = fresnel(3.04, 14.08, 14.48, .355, 8);
  const optic = profile('Amber Fresnel - convex', core, iris.points);
  shadeLens(optic.geometry, iris.transmission, T);
}

profile('Blackened iris bezel',dark,[
  [3.03,14.08],[4.58,14.08],[4.58,14.48],[4.51,14.56],
  [3.13,14.56],[3.03,14.46],[3.03,14.08]
]);
profile('Crown perimeter',dark,[[8.24,14.09],[8.58,13.94],[8.66,14.18],[8.42,14.37],[8.24,14.37],[8.24,14.09]]);
// Raised black arcs and bridge pieces use the same angular registration as the insignia.
function segment(name,angle,inner,outer,half,depth=.31){
 const p=new T.Shape(),a=angle*pi/180,k=half*pi/180;
 p.absarc(0,0,outer,a-k,a+k,false);
 p.absarc(0,0,inner,a+k,a-k,true);
 p.closePath();
 add(name,new T.ExtrudeGeometry(p,{depth,bevelSize:.055,bevelThickness:.065,bevelSegments:2,curveSegments:48}),dark,14.15);
}
for(const a of [90,210,330])segment('Recessed annulus',a,6.27,7.8,51);
for(const a of [50,130,249,291])segment('Radial bridge',a,4.35,6.55,6.2,.32);
for(const a of [17,163,270])segment('Outer key',a,6.95,8.39,5.4,.33);
window.ready = new GLTFExporter().parseAsync(ring, { binary: true }).then((data) => {
  const bytes = new Uint8Array(data),
    out = [];
  for (let i = 0; i < bytes.length; i += 24576)
    out.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return out.join('');
});
