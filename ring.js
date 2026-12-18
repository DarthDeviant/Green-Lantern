import * as T from './assets/three.js?v=5';
const tau = 2 * Math.PI;
// An HDR product-lighting environment, with multiple strips reflected in the metals.
let lighting;
export function studio() {
  if (lighting) return lighting;
  const w = 512,
    h = 256;
  const rgb = new Float32Array(w * h * 4);
  const panels = [
    [-0.88, 0.49, 0.22, 0.08, 11, [1, 0.97, 0.91]],
    [0.81, 0.61, 0.095, 0.21, 9, [0.9, 0.97, 1]],
    [0, 1.16, 0.74, 0.18, 6, [1, 0.98, 0.88]],
    [-1.85, -0.18, 0.12, 0.68, 7, [0.76, 1, 0.85]],
    [1.99, 0.2, 0.081, 0.77, 10, [0.75, 1, 0.82]],
    [0.07, -0.78, 0.56, 0.075, 4, [1, 0.89, 0.68]],
    [2.9, 0.93, 0.9, 0.15, 7, [0.75, 0.94, 1]],
    [0.16, 0.1, 0.2, 0.5, 0.26, [1, 1, 1]],
  ];
  // Evaluate each softbox profile once per axis instead of repeating
  // trigonometry and exponentiation for every pixel in every renderer.
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y / h - 0.5) * Math.PI;
    const l = 0.092 + 0.18 * Math.max(0, Math.sin(v * 2));
    for (let x = 0; x < w; x++, i += 4) {
      rgb[i] = rgb[i + 2] = l;
      rgb[i + 1] = l * 1.1;
      rgb[i + 3] = 1;
    }
  }
  for (const [a, b, du, dv, weight, c] of panels) {
    const horizontal = new Float64Array(w);
    for (let x = 0; x < w; x++) {
      const u = (x / w) * tau - Math.PI * 1.5;
      const dx = Math.atan2(Math.sin(u - a), Math.cos(u - a)) / du;
      if (Math.abs(dx) <= 3) horizontal[x] = dx ** 6;
      else horizontal[x] = Infinity;
    }
    for (let y = 0; y < h; y++) {
      const dy = ((y / h - 0.5) * Math.PI - b) / dv;
      if (Math.abs(dy) > 3) continue;
      const vertical = dy ** 6;
      for (let x = 0; x < w; x++) {
        if (horizontal[x] === Infinity) continue;
        const energy = weight * Math.exp(-(horizontal[x] + vertical));
        const i = (y * w + x) * 4;
        for (let j = 0; j < 3; j++) rgb[i + j] += energy * c[j];
      }
    }
  }
  const env = new T.DataTexture(rgb, w, h, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  return (lighting = env);
}
let inspector, lastDraw;
export async function initRing(id = 0) {
  const guy = Number(id) === 1,
    legacy = id === 2;
  const loading = new T.GLTFLoader().loadAsync(
    new URL(
      legacy
        ? './models/GildedEmerald.glb?v=16'
        : guy
          ? './assets/Gardner.glb?v=5'
          : './assets/Emerald.glb',
      import.meta.url,
    ).href,
  );
  const gltf = await loading;

  const scene = new T.Scene();
  scene.environment = studio();
  scene.environmentIntensity = 1.03;
  const camera = new T.OrthographicCamera(-21, 21, 21, -21, 1, 200);
  camera.position.z = 70;
  const rig = new T.Group();
  scene.add(rig);
  const model = gltf.scene;
  model.scale.setScalar(1000);
  model.position.z = -1;
  rig.add(model);
  // A depth-only finger hides the rear of the shank when worn.
  const finger = new T.Mesh(
    new T.CylinderGeometry(10, 10, 64, 48),
    new T.MeshBasicMaterial({ colorWrite: false }),
  );
  finger.renderOrder = -10;
  rig.add(finger);
  let lens, enamel;
  const faceParts = [];
  model.traverse((m) => {
    if (
      m.isMesh &&
      !/Fractured sterling|Satin inner band|Hammered edges|Meteoric silver|Hammered silver|Polished sleeve/.test(
        m.material.name,
      )
    )
      faceParts.push(m);
    if (m.material?.name === 'Emerald lens') lens = m.material;
    if (m.material?.name === 'Malachite enamel') enamel = m.material;
  });
  function light(color, strength, x, y, z) {
    const obj = new T.DirectionalLight(color, strength);
    obj.position.set(x, y, z);
    scene.add(obj);
  }
  light(0xfff4e4, 2.3, 4, 7, 6);
  light(0xbcffdf, 1.6, -4, 2, -4);
  light(0xe1f2ff, 0.78, -4, -2, 3);
  const key = new T.PointLight(0x21ff66, 0, 24);
  key.position.z = 19;
  rig.add(key);
  const edge = new T.DirectionalLight(0x42ff76, 0);
  edge.position.set(3, -1, -4);
  scene.add(edge);
  let previous;
  function frame(pitch, yaw, roll = 0, power = 0, size = 640, wear = false) {
    const id = [pitch, yaw, roll, power, size, wear].join(',');
    const renderer = (inspector ??= new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    }));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    if (previous === id && lastDraw === frame) return renderer.domElement;
    lastDraw = frame;
    previous = id;
    if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
    rig.rotation.set(pitch, yaw, roll, 'ZXY');
    // A wearer’s adjacent fingers occlude the crown from the palm side.
    for (const part of faceParts) part.visible = !wear || Math.cos(yaw) > -0.52;
    finger.visible = wear;
    finger.position.z = model.position.z = wear ? 0 : -1;
    key.position.z = wear ? 20 : 19;
    key.intensity = power ** 2 * 120;
    lens.emissive.setRGB(
      0.005 + power ** 5 * 0.35,
      (guy ? 0.001 : 0.018) + power ** 2 * (guy ? 0.45 : 1.6),
      0.003 + power ** 2 * (guy ? 0.03 : 0.36),
    );
    enamel.emissive.setRGB(
      0,
      (legacy ? 0.008 : guy ? 0.002 : 0) + power * 0.092,
      (legacy ? 0.004 : 0) + power * 0.011,
    );
    if (legacy) lens.emissive.setRGB(0.18, 0.44 + power * 2, 0.3 + power * 0.55);
    const cinematic = !legacy && !guy && !wear && power > 0;
    scene.environmentIntensity = cinematic ? 0.31 : 0.8;
    edge.intensity = cinematic ? 7 : 0;
    renderer.toneMappingExposure = cinematic ? 0.86 : 1.02;
    renderer.render(scene, camera);
    return renderer.domElement;
  }
  frame.model = model;
  return frame;
}
