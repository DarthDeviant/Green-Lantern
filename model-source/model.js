import * as T from 'three';
import { fresnel, shadeLens } from './fresnel.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rage = new URLSearchParams(location.search).has('rage');
const ring = new T.Group();
ring.name = rage ? 'Red Lantern • Rage' : 'Emerald power ring';
ring.scale.setScalar(0.001);
ring.userData = {
  units: 'millimeters before root scale',
  boreDiameter: 20,
  faceWidth: 20.4,
  faceHeight: 21.6,
};
let seed = 23474;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clip = (v) => Math.max(0, Math.min(v, 1));
const mix = (a, b, f) => a + (b - a) * f;
function field(w, h, n) {
  const data = Float32Array.from({ length: n * n }, () => rand() * 2 - 1);
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / w) * n,
      v = (y / h) * n;
    const i = Math.floor(u),
      j = Math.floor(v);
    const u0 = i % n,
      u1 = (i + 1) % n,
      v0 = (j % n) * n,
      v1 = ((j + 1) % n) * n;
    return mix(
      mix(data[v0 + u0], data[v0 + u1], s(u - i)),
      mix(data[v1 + u0], data[v1 + u1], s(u - i)),
      s(v - j),
    );
  };
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true });
}
function fractureMask(w, h) {
  const ctx = canvas(w, h);
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'white';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function path(points, thick) {
    const chain = (x, y, a, b, len) => {
      if (Math.hypot(a - x, b - y) < 4) {
        ctx.lineTo(a, b);
        return;
      }
      const X = (a + x) * 0.5 + (rand() - 0.5) * len,
        Y = (b + y) * 0.5 + (rand() - 0.5) * len;
      chain(x, y, X, Y, len * 0.57);
      chain(X, Y, a, b, len * 0.57);
    };
    for (let i = 2; i < points.length; i += 2) {
      ctx.beginPath();
      ctx.lineWidth = thick * (0.65 + rand() * 0.65);
      ctx.moveTo(points[i - 2], points[i - 1]);
      chain(...points.slice(i - 2, i + 2), 17);
      ctx.stroke();
    }
  }
  for (const mirror of [1, -1]) {
    ctx.save();
    ctx.translate(w * 0.5, 0);
    ctx.scale((mirror * w) / 1024, h / 256);
    path([170, 0, 196, 44, 194, 92, 185, 131, 207, 153, 215, 180, 237, 197, 235, 256], 6);
    path([189, 128, 163, 122, 141, 89, 121, 78, 88, 41], 4.5);
    path([216, 181, 247, 175, 275, 149, 312, 155, 347, 145, 366, 122, 385, 126, 415, 98], 4.5);
    path([314, 155, 329, 185, 327, 202, 342, 213], 2.5);
    path([132, 79, 139, 48, 133, 26], 2);
    path([293, 0, 311, 26, 300, 43, 319, 95], 2.8);
    path([263, 255, 249, 224, 235, 216], 2);
    for (let i = 0; i < 760; i++) {
      let x = rand() * 460,
        y = rand() * 256,
        r = rand() ** 9 * 2.4 + 0.33;
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.76, rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  return ctx.getImageData(0, 0, w, h).data;
}
function maps(type, w, h) {
  const c = canvas(w, h),
    n = canvas(w, h);
  const albedo = c.createImageData(w, h),
    normal = n.createImageData(w, h);
  const mask = type === 'silver' ? fractureMask(w, h) : null;
  const height = new Float32Array(w * h);
  const f = [7, 19, 50, 104, 212].map((a) => field(w, w, a));
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const [a, b, d, e, j] = f.map((g) => g(x, y));
      const grain = rand() - 0.5;
      let rgb, v;
      if (type === 'silver') {
        const fissure = mask[i * 4] / 255;
        const uneven = a * 0.2 + b * 0.15 + d * 0.17 + e * 0.28 + j * 0.44 + grain * 0.67;
        const pits = clip((-e - j * 0.52 - grain * 0.75 - 0.82) * 2);
        v = uneven * 0.66 + j * 0.5 + grain * 0.46 - 4.1 * fissure - 1.5 * pits;
        const l = (0.91 + uneven * 0.11 - pits * 0.43) * (0.25 + 0.75 * (1 - fissure));
        rgb = [167 * l, 169 * l, 171 * l];
      } else if (type === 'gold') {
        const l = 0.93 + (a + b + d + grain) * 0.045;
        rgb = [255 * l, 199 * l, 104 * l];
        v = (j + grain + e) * 0.11;
      } else {
        const m = a * 0.34 + b * 0.27 + d * 0.23 + e * 0.2 + j * 0.09 + grain * 0.11;
        const k = clip(0.51 + m);
        const fleck = clip((e * 0.4 + j * 0.7 + d * 0.3 + grain * 0.54 - 0.76) * 4);
        const vein = clip((0.046 - Math.abs(m - 0.17)) * 15);
        rgb = rage
          ? [78 + k * 132 + 44 * fleck, 2 + 12 * k + 21 * vein, 9 + 27 * k + 11 * fleck]
          : [
              4 + 22 * k + 42 * fleck,
              27 + k * 62 + 50 * fleck + vein * 45,
              16 + 28 * k + 42 * fleck + vein * 21,
            ];
        v = b * 0.45 + d * 0.79 + e * 0.5 + j * 0.14 + grain * 0.16 + fleck * 0.7;
      }
      albedo.data.set([...rgb, 255], i * 4);
      height[i] = v;
    }
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const dx = (height[y * w + ((x + 1) % w)] - height[y * w + ((x + w - 1) % w)]) * 0.5;
      const dy = (height[((y + 1) % h) * w + x] - height[((y + h - 1) % h) * w + x]) * 0.5;
      const l = 127 / Math.hypot(dx, dy, 1);
      normal.data.set([128 - dx * l, 128 + dy * l, 128 + l, 255], i * 4);
    }
  c.putImageData(albedo, 0, 0);
  n.putImageData(normal, 0, 0);
  const map = new T.CanvasTexture(c.canvas),
    normalMap = new T.CanvasTexture(n.canvas);
  map.name = type + ' albedo';
  map.colorSpace = T.SRGBColorSpace;
  normalMap.name = type + ' relief';
  for (const t of [map, normalMap]) t.wrapS = t.wrapT = T.RepeatWrapping;
  return { map, normalMap };
}
const silverTex = maps('silver', 1536, 384),
  goldTex = maps('gold', 256, 256),
  greenTex = maps('enamel', 512, 512);
function mat(name, metalness, roughness, tex, relief = 1, extra = {}) {
  return new T.MeshStandardMaterial({
    name,
    metalness,
    roughness,
    ...tex,
    normalScale: new T.Vector2(relief, relief),
    ...extra,
  });
}
const silver = mat('Fractured sterling', 0.9, 0.36, silverTex, 0.53);
const satin = mat(
  'Satin inner band',
  0.88,
  0.31,
  { color: 0xa2a6a4, normalMap: goldTex.normalMap },
  0.4,
);
const trim = mat('Hammered edges', 0.9, 0.3, silverTex, 0.3);
const gold = mat('Antique gold', 0.95, 0.21, goldTex, 0.32);
const green = mat('Malachite enamel', 0.24, 0.24, greenTex, 0.73);
const core = mat('Emerald lens', 0.22, 0.2, greenTex, 0.28, {
  emissive: rage ? 0x990013 : 0x00421a,
  emissiveIntensity: 0.33,
});
const shadow = mat('Recess', 0.69, 0.44, { color: 0x172820 });
function add(name, geo, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.name = name;
  ring.add(mesh);
  return mesh;
}
// Sweep a rounded section, transitioning from the flat shoulders into a circular palm side.
const sections = 288;
function bandPoint(t) {
  let a = Math.sin(t),
    b = Math.cos(t);
  let norm = b > 0 ? Math.pow(Math.abs(a) ** 3.85 + b ** 3.85, -1 / 3.85) : 1;
  let w = 6.21 + 2.84 * b - 0.07 * Math.cos(2 * t);
  const outer = [
    (12.04 + Math.min(0, b) * 0.96) * a * norm,
    (11.63 + Math.min(0, b) * 0.53) * b * norm,
  ];
  const inner = [10 * a, 10 * b];
  function pt(inset, y) {
    const s =
      inset < 0
        ? 1 + inset / Math.hypot(outer[0] - inner[0], outer[1] - inner[1])
        : inset / Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);
    return [mix(outer[0], inner[0], s), y, mix(outer[1], inner[1], s)];
  }
  return [
    pt(-0.00001, -w + 0.48),
    pt(-0.026, -w + 0.29),
    pt(-0.12, -w + 0.12),
    pt(-0.29, -w + 0.026),
    pt(-0.36, -w),
    pt(0.38, -w),
    pt(0.32, -w + 0.038),
    pt(0.14, -w + 0.13),
    pt(0.042, -w + 0.31),
    pt(0, -w + 0.54),
    pt(0, w - 0.54),
    pt(0.042, w - 0.31),
    pt(0.14, w - 0.13),
    pt(0.32, w - 0.038),
    pt(0.38, w),
    pt(-0.36, w),
    pt(-0.29, w - 0.026),
    pt(-0.12, w - 0.12),
    pt(-0.026, w - 0.29),
    pt(-0.00001, w - 0.48),
  ];
}
function shank() {
  const points = [],
    uv = [],
    idx = [],
    g = new T.BufferGeometry();
  const stride = 20;
  for (let i = 0; i <= sections; i++) {
    const u = i / sections,
      t = (u - 0.5) * Math.PI * 2,
      ps = bandPoint(t);
    for (let j = 0; j < stride; j++) {
      points.push(...ps[j]);
      const v = [
        0.36, 0.34, 0.33, 0.31, 0.29, 0.13, 0.097, 0.078, 0.056, 0.03, 0.97, 0.944, 0.922, 0.903,
        0.87, 0.71, 0.69, 0.67, 0.66, 0.64,
      ];
      uv.push(u, v[j]);
    }
  }
  for (const exterior of [0, 1, 2]) {
    let start = idx.length;
    for (let i = 0; i < sections; i++)
      for (let j = 0; j < stride; j++) {
        if (exterior !== (j >= 6 && j <= 12 ? 1 : j >= 3 && j <= 15 ? 2 : 0)) continue;
        const a = i * stride + j,
          b = i * stride + ((j + 1) % stride);
        idx.push(a, a + stride, b, b, a + stride, b + stride);
      }
    g.addGroup(start, idx.length - start, exterior);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  add('Tapered silver shank • 20 mm', g, [satin, silver, trim]);
}
shank();
function rounded(name, w, h, d, r, m, y, z) {
  const g = new RoundedBoxGeometry(w, h, d, 4, r);
  g.clearGroups();
  const p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 21 + 0.5, (p.getY(i) + y) / 21 + 0.5);
  add(name, g, m, 0, y, z);
}
// Turn the bezel, enamel beds and optical grooves on a common axis.
function turn(name, profile, m, n = 144, close = true) {
  if (close) profile.push(profile[0]);
  const g = new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(r, z)),
    n,
  );
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 21 + 0.5, p.getY(i) / 21 + 0.5);
  return add(name, g, m);
}
function bezel(r0, r1, bottom, top, edge, name, m) {
  const p = [];
  for (const [r, z, a] of [
    [r1 - edge, bottom + edge, -90],
    [r1 - edge, top - edge, 0],
    [r0 + edge, top - edge, 90],
    [r0 + edge, bottom + edge, 180],
  ]) {
    for (let i = 0; i <= 4; i++) {
      const t = ((a + (90 * i) / 4) * Math.PI) / 180;
      p.push([r + edge * Math.cos(t), z + edge * Math.sin(t)]);
    }
  }
  turn(name, p, m);
}
if (rage) {
  ring.userData.faceWidth = 34.2;
  ring.userData.faceHeight = 36.4;
  // Continuous gold channels flanking a concentric ruby Fresnel lens.
  bezel(8.68, 10.13, 10.79, 13.92, 0.18, 'Broad gold bezel', gold);
  bezel(5.27, 8.76, 11.23, 13.59, 0.15, 'Ruby field', green);
  bezel(5.02, 5.35, 11.46, 13.82, 0.085, 'Gold iris', gold);
  const lens = [
    [0, 11.36],
    [5.11, 11.36],
    [5.11, 13.42],
  ];
  for (let i = 0; i < 11; i++) {
    const r = 5.07 - i * 0.437,
      z = 13.52 + 0.24 * (1 - (r / 5.07) ** 2);
    lens.push(
      [r, z],
      [r - 0.076, z + 0.16],
      [r - 0.127, z + 0.172],
      [r - 0.195, z + 0.132],
      [r - 0.406, z + 0.006],
    );
  }
  lens.push([0.2, 13.85], [0, 13.87]);
  turn('Eleven concentric Fresnel steps', lens, core, 160, false);
  const cut = [];
  function facet(a, b, c, d) {
    const mid = [
      (a[0] + c[0]) * 0.5 + rand() * 0.54 - 0.27,
      (a[1] + c[1]) * 0.5 + rand() * 0.52 - 0.26,
      13.78 + rand() * 0.128,
    ];
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ])
      cut.push(...u, ...v, ...mid);
  }
  const point = (i, r) => [
    r * Math.cos((i * Math.PI) / 21),
    r * Math.sin((i * Math.PI) / 21),
    13.64,
  ];
  for (let k = 0; k < 42; k++) {
    facet(point(k, 5.32), point(k + 0.5, 7.18), point(k + 1.5, 7.18), point(k + 1, 5.32));
    facet(point(k + 0.5, 7.18), point(k, 8.71), point(k + 1, 8.71), point(k + 1.5, 7.18));
  }
  for (const s of [-1, 1]) {
    const contour = (d) =>
      [
        [9.47 + d, -11.8 + 1.55 * d],
        [14.55 - d, -9.56 + 0.68 * d],
        [14.55 - d, 9.96 + 0.26 * d],
        [17.0 - d, 13.89 + 0.26 * d],
        [17.0 - d, 21.73 - 0.62 * d],
        [11.92 + d, 24.4 - 1.61 * d],
        [11.92 + d, 15.04 - 0.27 * d],
        [9.47 + d, 11.11 - 0.27 * d],
      ].map(([x, y]) => new T.Vector2(s * x, y));
    const row = contour(1.19);
    for (const [a, b, c, d, n] of [
      [0, 1, 7, 2, 11],
      [7, 2, 6, 3, 2],
      [6, 3, 5, 4, 5],
    ]) {
      const pos = (u, v, t) => [...row[u].clone().lerp(row[v], t).toArray(), 13.66];
      for (let k = 0; k < n; k++)
        facet(pos(a, c, k / n), pos(b, d, k / n), pos(b, d, (k + 1) / n), pos(a, c, (k + 1) / n));
    }
    const rim = new T.Shape(contour(0));
    rim.holes.push(new T.Path(contour(1.24).reverse()));
    for (const [name, shape, m, start, depth, b] of [
      ['Flared gold rim', rim, gold, 10.53, 3.39, 0.097],
      ['Inset ruby', new T.Shape(contour(1.14)), green, 10.68, 2.94, 0.08],
    ]) {
      const geo = new T.ExtrudeGeometry(shape, {
        depth,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 5,
      });
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 14, uv.getY(i) / 14);
      add(name, geo, m, 0, 0, start);
    }
  }
  const rubies = new T.BufferGeometry();
  rubies.setAttribute('position', new T.Float32BufferAttribute(cut, 3));
  rubies.computeVertexNormals();
  const ruby = mat('Cut garnet', 0.42, 0.165, {
    color: 0xc40112,
    side: T.DoubleSide,
    emissive: 0x350003,
  });
  add('Faceted garnet inlay', rubies, ruby);
} else {
  turn(
    'Bezel seat',
    [
      [0, 10.51],
      [9.65, 10.51],
      [9.76, 10.8],
      [9.76, 12.27],
      [0, 12.27],
    ],
    shadow,
  );
  bezel(9.38, 10.1, 10.98, 13.42, 0.13, 'Outer gold hoop', gold);
  bezel(7.43, 9.44, 11.96, 13.26, 0.17, 'Outer channel • emerald', green);
  bezel(6.77, 7.51, 12.07, 13.48, 0.13, 'Inner gold hoop', gold);
  // The original 9.2 mm optical insert sits inside a smooth enamel collar.
  turn('Smooth emerald collar', [
    [4.59,12.12], [6.82,12.12], [6.82,13.01], [6.79,13.14],
    [6.72,13.23], [6.52,13.28], [5.2,13.34], [4.68,13.36], [4.59,13.3],
  ], green);
  const lens = fresnel(4.6, 12, 13.34, 0.2, 11);
  const optic = turn('Emerald • eleven Fresnel steps', lens.points, core, 160, false);
  shadeLens(optic.geometry, lens.transmission, T);
  core.vertexColors = true;
  core.normalScale.setScalar(0.095);
  core.roughness = 0.165;
  core.emissive.setHex(0x008337);
  for (const sign of [-1, 1]) {
    const y = sign * 8.145,
      tag = sign === 1 ? 'Upper' : 'Lower';
    rounded(tag + ' rail • backing', 20.08, 5.18, 1.86, 0.43, gold, y, 12.31);
    rounded(tag + ' shadow line', 19.58, 4.32, 0.62, 0.29, shadow, y, 13.32);
    rounded(tag + ' rail • inset', 19.02, 3.88, 1.13, 0.36, green, y, 13.304);
    // A filleted gold frame around each raised enamel tablet.
    const shape = new T.Shape();
    function loop(path, w, h, r) {
      const x = w * 0.5,
        y = h * 0.5;
      path.moveTo(-x + r, -y);
      path.lineTo(x - r, -y);
      path.quadraticCurveTo(x, -y, x, -y + r);
      path.lineTo(x, y - r);
      path.quadraticCurveTo(x, y, x - r, y);
      path.lineTo(-x + r, y);
      path.quadraticCurveTo(-x, y, -x, y - r);
      path.lineTo(-x, -y + r);
      path.quadraticCurveTo(-x, -y, -x + r, -y);
    }
    loop(shape, 20.14, 5.04, 0.45);
    const cut = new T.Path();
    loop(cut, 19.05, 3.98, 0.34);
    shape.holes.push(cut);
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1.63,
      bevelThickness: 0.13,
      bevelSize: 0.13,
      bevelSegments: 4,
      curveSegments: 8,
    });
    geo.clearGroups();
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
    add(tag + ' rail • gold rim', geo, gold, 0, y, 12.34);
  }
}
// Bake tangent frames for normal maps, including a stable basis at poles.
for (const node of ring.children) {
  const g = node.geometry;
  if (node.material === shadow || !g.attributes.uv) {
    g.deleteAttribute('uv');
    continue;
  }
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  g.computeTangents();
  const tang = g.attributes.tangent;
  for (let i = 0; i < tang.count; i++) {
    const nn = new T.Vector3().fromBufferAttribute(g.attributes.normal, i);
    if (nn.lengthSq() < 0.5) {
      nn.set(0, 0, g.attributes.position.getZ(i) > 12 ? 1 : -1);
      g.attributes.normal.setXYZ(i, nn.x, nn.y, nn.z);
    }
    const tt = new T.Vector3().fromBufferAttribute(tang, i);
    if (tt.lengthSq() < 0.8 || !isFinite(tt.x)) {
      tt.set(1, 0, 0);
      if (Math.abs(nn.x) > 0.85) tt.set(0, 1, 0);
      tt.addScaledVector(nn, -tt.dot(nn)).normalize();
      tang.setXYZW(i, tt.x, tt.y, tt.z, 1);
    }
  }
}
window.ready = new GLTFExporter().parseAsync(ring, { binary: true }).then((data) => {
  const a = new Uint8Array(data),
    parts = [];
  for (let i = 0; i < a.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...a.subarray(i, i + 24576))));
  return parts.join('');
});
