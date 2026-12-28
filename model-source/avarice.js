// Run with node model-source/avarice.js from the website root. Dimensions in mm.
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { part, material, turn, surface, glb } from './jewelry.js';
import { fresnel, shadeLens } from './fresnel.js';

const pi = Math.PI,
  tau = 2 * pi;
const gold = material('Honey gold', 0xf3bc65, 0.85, 0.27, 0x271400);
const dark = material('Black titanium', 0x372520, 0.87, 0.32);
const amber = material('Orange anodised alloy', 0xe55b0b, 0.76, 0.28, 0x391000);
const glass = material('Amber glass', 0xff7604, 0.26, 0.13, 0xfa4a03);
const light = material('Inner reflector', 0xffdd91, 0.21, 0.22, 0xffac42);
const box = (p, m, x, y, z, w, h, d, r = 0.22) =>
  part(p, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
function hoop(p, m, r, w, z) {
  return part(p, new T.TorusGeometry(r, w, 10, 96), m, 0, 0, z);
}
function disc(p, m, r, z, h, inner = 0) {
  const b = Math.min(0.12, h * 0.25);
  turn(p, m, [
    [inner, z],
    [r - b, z],
    [r, z + b],
    [r, z + h - b],
    [r - b, z + h],
    [inner + b, z + h],
    [inner, z + h - b],
    [inner, z],
  ]);
}
function insignia(root, fill, frame, lens) {
  const iris = fresnel(3.42, 13.3, 14.54, 9);
  const m = turn(root, lens, iris.points);
  shadeLens(m.geometry, iris.transmission, T);
  disc(root, frame, 9.94, 11.23, 2.57, 9.01);
  disc(root, fill, 9.06, 11.72, 2, 3.41);
  disc(root, frame, 5.48, 13.39, 1, 4.65);
  hoop(root, frame, 3.44, 0.102, 14.47);
  // Trapezoidal keystone with the apex set into the round bezel.
  const wedge = new T.Shape();
  wedge.moveTo(-5.76, 10.88);
  wedge.lineTo(0, 3.06);
  wedge.lineTo(5.76, 10.88);
  wedge.lineTo(4.5, 10.88);
  wedge.lineTo(0, 4.92);
  wedge.lineTo(-4.5, 10.88);
  wedge.closePath();
  part(
    root,
    new T.ExtrudeGeometry(wedge, {
      depth: 0.54,
      bevelThickness: 0.07,
      bevelSize: 0.09,
      bevelSegments: 3,
    }),
    frame,
    0,
    0,
    13.98,
  );
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const spoke = new T.Group();
      root.add(spoke);
      spoke.rotation.z = Math.atan2(t * 0.685, s * 0.79);
      box(spoke, frame, 8.03, 0, 13.36, 5.99, 3.12, 1.83, 0.1);
      box(spoke, fill, 8.15, 0, 14.26, 5.03, 2.19, 0.23, 0.07);
    }
}
function signet() {
  const root = new T.Group();
  const band = material('Hammered silver', 0x82532e, 0.88, 0.37);
  const liner = material('Polished sleeve', 0xd09a58, 0.91, 0.24);
  const enamel = material('Malachite enamel', 0xe97011, 0.44, 0.25, 0x4c1400);
  const lens = material('Emerald lens', 0xff7b0c, 0.3, 0.145, 0xbc3600);
  const half = (t) => 4.2 + 4.2 * ((1 + Math.cos(t)) / 2) ** 1.7;
  function casting(t, u) {
    const q = (1 + Math.cos(t)) * 0.5;
    const rough =
      0.065 * Math.sin(58 * t + 4 * u) * Math.sin(16 * u + 12 * t) +
      0.051 * Math.sin(125 * t - 33 * u);
    const r = 11.83 + q * q * 2.27 - 0.26 * u * u + rough * (1 - u ** 4);
    return [r * Math.sin(t), u * half(t), r * Math.cos(t)];
  }
  surface(root, band, 288, 52, (a, b) => casting(a * tau, 2 * b - 1));
  surface(root, liner, 144, 28, (a, b) => {
    const t = a * tau,
      u = b * 2 - 1,
      r = 10 + 0.14 * Math.exp(-(((Math.abs(u) - 0.366) * 23) ** 2));
    return [r * Math.sin(t), u * half(t), r * Math.cos(t)];
  });
  for (const s of [-1, 1])
    surface(root, liner, 144, 10, (a, b) => {
      const t = a * tau,
        [x, y, z] = casting(t, s),
        r = 10 + b * (Math.hypot(x, z) - 10);
      return [r * Math.sin(t), y + s * 0.15 * Math.sin(pi * b), r * Math.cos(t)];
    });
  // Recess the casting behind the transparent orange field.
  root.children.forEach((mesh) => {
    const g = mesh.geometry,
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(p.getZ(i), 12.32));
    g.computeVertexNormals();
  });
  disc(root, dark, 9.7, 10.14, 1.85);
  insignia(root, enamel, gold, lens);
  const cuts = [],
    colors = [];
  let seed = 571;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1100; i++) {
    const a = tau * rand(),
      r = 3.62 + rand() * 5.19,
      x = r * Math.cos(a),
      y = r * Math.sin(a);
    const h = 0.085 + rand() * 0.176,
      w = 0.12 + rand() * 0.22;
    for (let j = 0; j < 4; j++) {
      const k = a + (j * pi) / 2,
        v = 0.33 + rand() * 0.67;
      cuts.push(
        x,
        y,
        13.72 + h,
        x + w * Math.cos(k),
        y + w * Math.sin(k),
        13.71,
        x - w * Math.sin(k),
        y + w * Math.cos(k),
        13.71,
      );
      for (let i = 0; i < 3; i++) colors.push(v, v * v, 0.6 * v);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(cuts, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  part(root, g, material('Fire opal', 0xff9723, 0.28, 0.14, 0x5b1800));
  return root;
}
function battery() {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  body.position.y = -15;
  const shell = material('Tangerine lacquer', 0xff6108, 0.47, 0.23, 0x491100);
  const copper = material('Burnished copper', 0xb83709, 0.87, 0.24, 0x230400);
  const edge = material('Champagne bevel', 0xffaf50, 0.84, 0.21);
  const reflector = material('Amber reflector', 0xff8426, 0.56, 0.28, 0xb84404);
  const iris = material('Inner reflector', 0xffefc2, 0.14, 0.18, 0xffcb82);
  const halo = material('Amber light pipe', 0xff920e, 0.19, 0.18, 0xff6f02);
  // One round globe captured between two spun, bell-shaped shells.
  part(body, new T.SphereGeometry(56, 96, 60), shell);
  for (const s of [-1, 1]) {
    const end = new T.Group();
    end.rotation.z = s > 0 ? 0 : pi;
    body.add(end);
    const bell = (m, p) => turn(end, m, p, false);
    bell(shell, [
      [0, 42],
      [37, 42],
      [38, 43],
      [38, 45],
      [35, 47],
      [34, 52],
      [35, 55],
      [38, 57],
      [40, 62],
      [46, 77],
      [50, 82],
      [51, 85],
      [51, 89],
      [50, 91],
      [48, 92],
      [45, 92],
      [44, 90],
      [42, 83],
      [36, 74],
      [0, 71],
    ]);
    bell(copper, [
      [34, 46],
      [36, 47],
      [36, 49],
      [35, 50],
      [34, 50],
    ]);
    bell(halo, [
      [34, 49],
      [35.4, 49.3],
      [35.4, 50.7],
      [34, 51],
    ]);
    bell(copper, [
      [34, 51],
      [36, 51],
      [36, 53],
      [34, 54],
    ]);
    bell(edge, [
      [49, 90],
      [50.65, 90],
      [50.3, 91],
      [49, 91.6],
    ]);
    bell(copper, [
      [0, 72],
      [37, 73],
      [43, 85],
      [44, 89],
      [42, 90],
      [40, 88],
      [35, 78],
      [0, 78],
    ]);
    bell(halo, [
      [0, 78],
      [34, 78],
      [33, 79],
      [0, 79],
    ]);
    if (s < 0)
      bell(copper, [
        [0, 89],
        [46, 89],
        [47, 92],
        [46, 93],
        [0, 93],
      ]);
    const pivot = new T.Group();
    body.add(pivot);
    pivot.rotation.y = (s * pi) / 2;
    disc(pivot, copper, 15.5, 52, 4);
    disc(pivot, shell, 13.5, 55, 10);
    disc(pivot, edge, 10, 64, 2);
    disc(pivot, copper, 8, 65, 3);
    disc(pivot, halo, 4.2, 67, 1.5);
  }
  // The bail pivots on the two side bosses. Its oval section catches a narrow highlight.
  const arc = (lo, hi, r, m) =>
    surface(body, m, 112, 14, (u, v) => {
      const t = lo + (hi - lo) * u,
        a = 2 * pi * v;
      return [
        (63 + 22 * Math.sin(t) + r * Math.cos(a)) * Math.cos(t),
        (126 + r * Math.cos(a)) * Math.sin(t),
        r * 0.85 * Math.sin(a),
      ];
    });
  arc(0, pi, 2.9, copper);
  arc(1.14, pi - 1.14, 4.3, shell);
  for (const a of [1.125, pi - 1.155]) arc(a, a + 0.03, 4.6, edge);
  // A deep reflector and floating white-hot optic, with a thin inlaid Corps mark.
  turn(body, shell, [
    [0, 34],
    [35, 34],
    [35, 42],
    [37, 49],
    [43, 61],
    [49, 71],
    [51, 75],
    [51, 78],
    [49, 80],
    [47, 80],
    [44, 78],
    [35, 63],
    [0, 60],
  ]);
  turn(body, reflector, [
    [20, 55],
    [24, 57],
    [27, 60],
    [35, 64],
    [41, 69],
    [45, 75],
    [47, 79],
    [47, 80],
    [45, 79.6],
    [41, 75.3],
    [34, 70.6],
    [26, 66.9],
    [22, 65],
    [20, 64],
  ]);
  hoop(body, edge, 49.1, 0.78, 79.94);
  hoop(body, copper, 22, 1.62, 65);
  hoop(body, halo, 20.35, 1.08, 65.4);
  const orb = part(body, new T.SphereGeometry(20.2, 80, 40), iris, 0, 0, 63.8);
  orb.scale.z = 0.22;
  // Keep the face curved all the way to the edges of the engraving.
  const mark = (x, y) => [
    x,
    y,
    63.96 + 4.444 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 408.04)),
  ];
  const enamel = material('Inlaid amber', 0xfc7407, 0.45, 0.27, 0xa63a00);
  for (const r of [6, 14.7])
    surface(body, enamel, 100, 4, (a, b) =>
      mark((r + 2 * b - 1) * Math.cos(tau * a), (r + 2 * b - 1) * Math.sin(tau * a)),
    );
  for (const s of [-1, 1]) {
    for (const d of [-1, 1])
      surface(body, enamel, 14, 3, (u, v) =>
        mark(s * (4.4 + 6 * u + v - 0.5), d * (4.4 + 6 * u - v + 0.5)),
      );
    surface(body, enamel, 24, 3, (u, v) => mark(s * (7.4 * u + 1.6 * v - 0.8), 0.4 + 12.4 * u));
  }
  return root;
}
writeFileSync('assets/Avarice.glb', glb(signet()));
writeFileSync('models/AvariceBattery.glb', glb(battery()));
