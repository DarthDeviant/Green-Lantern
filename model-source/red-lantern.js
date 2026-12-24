// Power battery in millimetres. The front port lands at (0, -34, 72).
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const ring = new T.Group();
ring.scale.setScalar(0.001);
const blue = new URLSearchParams(location.search).has('hope');
ring.name = blue ? 'Blue Lantern • Hope' : 'Red Lantern • Ysmault';
const finish = (name, color, metalness = 0.85, roughness = 0.27, emissive = 0) =>
  new T.MeshStandardMaterial({ name, color, metalness, roughness, emissive });
// Seeded overlapping planes trapped under polished glass. Using the same
// image for microrelief and transmitted light keeps highlights registered.
let seed = 919;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pane = document.createElement('canvas');
pane.width = 1024;
pane.height = 512;
const c = pane.getContext('2d');
c.fillStyle = '#252525';
c.fillRect(0, 0, 1024, 512);
for (let pass = 0; pass < 4; pass++) {
  const size = 112 / 2 ** pass;
  for (let i = 0; i < 245 * 4 ** pass; i++) {
    const x = rand() * 1024,
      y = rand() * 512,
      r = size * (0.3 + rand());
    const grey = Math.round(25 + 230 * rand() ** 2);
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 2; k++) c.lineTo(x + r * (2 * rand() - 1), y + r * (2 * rand() - 1));
    c.closePath();
    c.globalAlpha = 0.84 / (pass + 1);
    c.fillStyle = 'rgb(' + [grey, grey, grey].join(',') + ')';
    c.fill();
    c.strokeStyle = rand() > 0.34 ? 'white' : 'black';
    c.lineWidth = 0.8;
    c.stroke();
  }
}
const veins = new T.CanvasTexture(pane);
veins.wrapS = veins.wrapT = T.RepeatWrapping;
veins.repeat.set(2, 1);
const black = finish('Satin gunmetal', blue ? 0x233753 : 0x29272b, 0.82, 0.43);
const copper = finish(
  blue ? 'Blue titanium' : 'Oxidized garnet',
  blue ? 0x42638b : 0x631920,
  0.86,
  0.315,
);
const gold = finish('Bevels', blue ? 0xbad8ed : 0xd59462, 0.93, 0.245);
const glass = finish(
  blue ? 'Sapphire glass' : 'Crimson glass',
  blue ? 0x043192 : 0x6c040e,
  0.37,
  0.125,
  blue ? 0x188aff : 0xff0a13,
);
glass.emissiveMap = veins;
glass.emissiveIntensity = 0.83;
const light = finish(
  blue ? 'Azure ribs' : 'Scarlet ribs',
  blue ? 0x114caf : 0xa80d15,
  0.47,
  0.14,
  blue ? 0x027cf4 : 0xb50710,
);
const inner = finish(
  'Inner reflector',
  blue ? 0x035bdd : 0x910009,
  0.29,
  0.22,
  blue ? 0x1cafff : 0xfd1321,
);
inner.emissiveMap = veins;
inner.emissiveIntensity = 1.3;
glass.transparent = true;
glass.opacity = 0.79;
glass.depthWrite = false;
function add(g, m, x = 0, y = 0, z = 0, turn = 0) {
  const mesh = new T.Mesh(g, m);
  mesh.name = m.name;
  mesh.position.set(x, y, z);
  mesh.rotation.x = turn;
  ring.add(mesh);
  return mesh;
}
function lathe(m, ...p) {
  add(
    new T.LatheGeometry(
      p.map((v) => new T.Vector2(...v)),
      96,
    ),
    m,
  );
}
function loop(m, y, r, w, z = 0) {
  add(new T.TorusGeometry(r, w, 12, 96), m, 0, y, z, z ? 0 : Math.PI / 2);
}
function disc(m, r, t, z) {
  add(new T.CylinderGeometry(r, r, t, 80), m, 0, -34, z, Math.PI / 2);
}
lathe(black, [0, -146], [53, -146], [55, -141], [47, -113], [42, -106], [40, -90], [0, -90]);
lathe(copper, [54, -142], [54, -137], [47, -119], [47, -112], [44, -109]);
loop(gold, -141, 54, 1.8);
loop(black, -130, 51, 4);
loop(black, -106, 44, 4);
lathe(inner, [0, -101], [36, -101], [41, -71], [44, -40], [41, 0], [30, 46], [0, 46]);
lathe(
  glass,
  [0, -102],
  [39, -102],
  [42, -98],
  [46, -71],
  [48, -44],
  [47, -8],
  [40, 21],
  [35, 49],
  [0, 49],
);
for (let i = 0; i < 7; i++) {
  loop(i % 3 ? glass : light, -96 + i * 5.3, 41.5 + i * 0.81, 2.4);
  loop(i % 3 ? glass : light, 43 - i * 5.35, 36.3 + i * 1.14, 2.4);
}
lathe(black, [0, 44], [38, 44], [40, 49], [40, 75], [38, 79], [0, 79]);
for (const y of [48, 74]) {
  loop(copper, y, 39, 3);
  loop(gold, y + 2, 39, 1);
}
for (const y of [-46, -22]) loop(black, y, 63, 3.5);
for (const s of [-1, 1]) {
  function panel(m, p, w, z = 0) {
    const shape = new T.Shape(p.map(([x, y]) => new T.Vector2(s * x, y)));
    shape.closePath();
    add(
      new T.ExtrudeGeometry(shape, { bevelSize: 1, bevelThickness: 1, bevelSegments: 3, depth: w }),
      m,
      0,
      0,
      z - w / 2,
    );
  }
  if (blue) {
    const bow = new T.CatmullRomCurve3(
      [
        [35, -107],
        [62, -84],
        [71, -31],
        [55, 26],
        [37, 59],
      ].map(([x, y]) => new T.Vector3(x * s, y, 0)),
    );
    add(new T.TubeGeometry(bow, 64, 5, 16), gold);
    panel(
      copper,
      [
        [49, -77],
        [81, -28],
        [84, 4],
        [63, -21],
        [46, -40],
      ],
      11,
    );
    panel(
      gold,
      [
        [52, -57],
        [87, -7],
        [86, 7],
        [56, -29],
      ],
      7,
    );
    continue;
  }
  panel(
    copper,
    [
      [40, -108],
      [69, -85],
      [66, -7],
      [81, 6],
      [78, 64],
      [61, 78],
      [61, 17],
      [48, 6],
      [53, -76],
      [37, -89],
    ],
    16,
  );
  panel(
    black,
    [
      [54, -74],
      [61, -79],
      [59, -4],
      [73, 9],
      [70, 48],
      [67, 14],
      [53, 3],
    ],
    1,
    8.6,
  );
  panel(
    copper,
    [
      [38, 49],
      [47, 57],
      [47, 88],
      [35, 101],
      [35, 138],
      [26, 142],
      [26, 97],
      [38, 84],
    ],
    15,
  );
  add(new T.CylinderGeometry(5, 5, 14, 32), gold, s * 41, 60, 0).rotation.z = Math.PI / 2;
}
const arch = new T.CatmullRomCurve3(
  [
    [-31, 134, 0],
    [-18, 140, 0],
    [0, 142, 0],
    [18, 140, 0],
    [31, 134, 0],
  ].map((p) => new T.Vector3(...p)),
);
if (blue) {
  loop(gold, 111, 36, 4.6, 0.001);
  loop(light, 111, 31.6, 1.2, 0.001);
  lathe(copper, [0, 72], [21, 72], [10, 88], [0, 88]);
} else add(new T.TubeGeometry(arch, 48, 9, 24), black);
disc(black, 37, 18, 48);
disc(glass, 32, 9, 60);
disc(black, 22, 6, 65);
loop(copper, -34, 33, 2.1, 61);
loop(light, -34, 27, 3, 65);
loop(gold, -34, 21, 1, 68);
disc(copper, 14, 2, 69);
disc(black, 12, 2, 70);
disc(light, 5, 1, 71);
loop(light, -34, 7, 1, 71);
if (blue) {
  for (const s of [-1, 1]) add(new T.BoxGeometry(16, 2.6, 1.2), light, 0, -34 + s * 8.5, 71.4);
} else
  for (const sign of [-1, 1]) {
    const g = new T.Shape(
      [
        [6, -7],
        [8, -7],
        [8, 3],
        [10, 6],
        [10, 10],
        [8, 11],
        [8, 6],
        [6, 4],
      ].map(([x, y]) => new T.Vector2(sign * x, y)),
    );
    add(new T.ExtrudeGeometry(g, { depth: 1, bevelEnabled: false }), light, 0, -34, 71);
  }
window.ready = new GLTFExporter().parseAsync(ring, { binary: true }).then((data) => {
  const a = new Uint8Array(data),
    parts = [];
  for (let i = 0; i < a.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...a.subarray(i, i + 24576))));
  return parts.join('');
});
