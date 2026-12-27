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
  const root = new T.Group();
  const body = new T.Group();
  body.position.y = -15;
  root.add(body);
  part(body, new T.SphereGeometry(58, 72, 48), amber);
  const tube = (pts, r, m) =>
    part(
      body,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a))), 72, r, 12),
      m,
    );
  // Flared top and base with machined black breaks and light pipes.
  for (const s of [-1, 1]) {
    const end = new T.Group();
    body.add(end);
    end.rotation.z = s > 0 ? 0 : pi;
    const lathe = (m, points) => turn(end, m, points, false);
    lathe(amber, [
      [0, 36],
      [46, 36],
      [38, 47],
      [38, 54],
      [51, 84],
      [51, 88],
      [48, 91],
      [0, 91],
    ]);
    lathe(dark, [
      [37, 47],
      [40, 47],
      [40, 53],
      [38, 54],
      [37, 54],
    ]);
    lathe(glass, [
      [38, 49],
      [40.4, 49],
      [40.4, 51],
      [38, 51],
    ]);
    lathe(dark, [
      [49, 80],
      [51.1, 82],
      [51.4, 85],
      [50, 85],
    ]);
    lathe(gold, [
      [49, 85],
      [51.5, 85],
      [51.4, 86],
      [49, 86],
    ]);
    lathe(dark, [
      [0, 90],
      [46, 90],
      [45, 92],
      [0, 92],
    ]);
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16;
      box(end, dark, 45 * Math.cos(a), 68, 45 * Math.sin(a), 1.3, 15, 2, 0.45).rotation.set(
        0,
        -a,
        -0.4,
        'YXZ',
      );
    }
    const pin = new T.Group();
    pin.rotation.y = (s * pi) / 2;
    body.add(pin);
    disc(pin, dark, 16, 54, 9);
    disc(pin, amber, 13, 61, 6);
    disc(pin, glass, 8, 66, 2);
    disc(pin, gold, 5, 67, 2);
  }
  const path = [
    [-63, 0, 0],
    [-74, 16, 0],
    [-74, 84, 0],
    [-53, 113, 0],
    [0, 126, 0],
    [53, 113, 0],
    [74, 84, 0],
    [74, 16, 0],
    [63, 0, 0],
  ];
  tube(path, 4.4, amber);
  tube(
    path.map(([x, y]) => [x, y, 3.85]),
    1.12,
    gold,
  );
  tube(path.slice(3, 6), 5.54, dark);
  tube(
    path.slice(3, 6).map(([x, y]) => [x, y, 5.25]),
    0.76,
    glass,
  );
  // Recessed glowing aperture. The ring enters the cone and contacts the central lens.
  turn(body, amber, [
    [26, 42],
    [39, 42],
    [48, 68],
    [48, 74],
    [46, 76],
    [43, 76],
    [23, 62],
    [21, 61],
  ]);
  hoop(body, dark, 47, 1.96, 70);
  hoop(body, gold, 45.2, 0.9, 76);
  hoop(body, glass, 38.5, 1.42, 72);
  disc(body, dark, 25, 55, 7);
  disc(body, glass, 22, 61, 2);
  disc(body, light, 17, 62, 1.6);
  const seal = new T.Group();
  body.add(seal);
  seal.scale.setScalar(1.44);
  seal.position.z = 43.3;
  insignia(seal, glass, dark, light);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36;
    box(
      body,
      i % 3 ? dark : light,
      41 * Math.cos(a),
      41 * Math.sin(a),
      74,
      2.4,
      0.84,
      0.85,
      0.24,
    ).rotation.z = a;
  }
  return root;
}
writeFileSync('assets/Avarice.glb', glb(signet()));
writeFileSync('models/AvariceBattery.glb', glb(battery()));
