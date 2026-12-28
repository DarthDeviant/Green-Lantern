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
// Use object-space coordinates so the moving plasma stays inside the actual
// inlays while the ring turns. The crown and lens are lathed around local Y.
export function energize(model) {
  const clock = { value: 0 },
    power = { value: 0 };
  const treated = new Set();
  model.traverse((mesh) => {
    const mat = mesh.material;
    if (
      !mat ||
      treated.has(mat) ||
      !['Emerald lens', 'Malachite enamel'].includes(mat.name)
    )
      return;
    treated.add(mat);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.flowClock = clock;
      shader.uniforms.flowPower = power;
      shader.vertexShader =
        'varying vec3 flowPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nflowPosition=position;',
        );
      shader.fragmentShader =
        `
        varying vec3 flowPosition;
        uniform float flowClock,flowPower;
        float plasma(vec2 p, float t){
          vec2 q=p;
          q.y+=.30*sin(2.7*p.x-t)+.16*cos(4.*p.y+t*.8);
          q.x+=.29*cos(3.1*q.y+t*.7)+.12*sin(5.4*p.x-t);
          float a=sin(4.*q.y+2.*q.x-t*1.3)+.52*sin(8.*q.y-2.*q.x+t*.6);
          float b=cos(6.*q.x+3.*q.y-t)+.64*cos(8.*q.y+t*.85);
          return .23+.24*sin(4.*q.x-2.*q.y-t)+.88*exp(-5.*a*a)+1.7*exp(-68.*a*a)+.4*exp(-12.*b*b);
        }
      ` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        vec3 fp=flowPosition;
        vec2 p = fp.y>10. ? fp.xz : vec2(abs(fp.x)-fp.z,fp.y);
        float t=flowClock;
        float stream=plasma(p*.18,t);
        vec3 fire=mix(vec3(1.,.41,.004),vec3(1.,.91,.1),smoothstep(.1,2.1,stream));
        totalEmissiveRadiance+=fire*(.075+stream*(.73+.55*flowPower));
        diffuseColor.rgb*=.56;
        #ifdef USE_COLOR
          totalEmissiveRadiance *= pow(vColor.r, 1.55);
        #endif
      `,
        );
    };
  });
  return (t, strength) => {
    clock.value = t;
    power.value = strength;
  };
}

let inspector, lastDraw;
export async function initRing(id = 0) {
  const orange = id === 8, blue = id === 5 || id === 6,
    red = id === 4,
    fear = id === 3 || id === 7,
    guy = id === 1 || fear,
    legacy = id === 2;
  const loading = new T.GLTFLoader().loadAsync(
    new URL(
      orange ? './assets/Avarice.glb?v=32' : blue ? (id === 6 ? './assets/Hope2011.glb?v=31' : './assets/Hope.glb?v=33') : red
        ? './assets/Rage.glb?v=31'
        : fear
          ? (id === 7 ? './assets/Sinestro2011.glb?v=31' : './assets/Sinestro.glb?v=31')
          : legacy
            ? './models/GildedEmerald.glb?v=16'
            : guy
              ? './assets/Gardner.glb?v=5'
              : './assets/Emerald.glb?v=31',
      import.meta.url,
    ).href,
  );
  const gltf = await loading;

  const scene = new T.Scene();
  scene.environment = studio();
  scene.environmentIntensity = 1.03;
  const half = red ? 32 : 21;
  const camera = new T.OrthographicCamera(-half, half, half, -half, 1, 200);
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
  const key = new T.PointLight(orange ? 0xff820c : blue ? 0x7bd9ff : red ? 0xff1427 : fear ? 0xffc200 : 0x21ff66, 0, 24);
  key.position.z = 19;
  rig.add(key);
  const edge = new T.DirectionalLight(red ? 0xff2c31 : 0x42ff76, 0);
  edge.position.set(3, -1, -4);
  scene.add(edge);
  // Keep the dark returns of each optical step readable under power.
  if ((id === 0 || blue || red || orange) && lens.vertexColors) {
    lens.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.r;',
      );
    };
  }
  const updateFlow = fear ? energize(model) : null;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function animate(power = 0) {
    if (!updateFlow) return 0;
    const tick = still.matches ? 0 : Math.floor(performance.now() / 48);
    updateFlow(tick * 0.064, power);
    return tick;
  }
  let previous;
  function frame(pitch, yaw, roll = 0, power = 0, size = 640, wear = false) {
    const id = [pitch, yaw, roll, power, size, wear, animate(power)].join(',');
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
      (guy ? 0.001 : 0.26) + power ** 2 * (guy ? 0.45 : 1.6),
      (guy ? 0.003 : 0.076) + power ** 2 * (guy ? 0.03 : 0.36),
    );
    enamel.emissive.setRGB(
      0,
      (legacy ? 0.008 : guy ? 0.002 : 0) + power * 0.092,
      (legacy ? 0.004 : 0) + power * 0.011,
    );
    if (fear) {
      lens.emissive.setRGB(0.32 + power * 1.48, 0.23 + power * 1.04, 0.003);
      enamel.emissive.setRGB(0.042 + power * 0.31, 0.029 + power * 0.22, 0);
    }
    if (red) {
      lens.emissive.setRGB(0.58 + power * 2.5, 0.006 + power ** 3 * 0.19, 0.018 + power * 0.055);
      enamel.emissive.setRGB(0.073 + 0.31 * power, 0.001, 0.004);
    }
    if (legacy) lens.emissive.setRGB(0.18, 0.44 + power * 2, 0.3 + power * 0.55);
    if (blue) {
      lens.emissive.setRGB(.036 + power * .1, .24 + power * .64, .46 + power * 1.08);
      if(id===5) enamel.emissive.setRGB(.001,.031+power*.2,.155+power*.49);
      else enamel.emissive.setRGB(.007, .071 + power * .19, .135 + power * .29);
    }
    if (orange) {
      lens.emissive.setRGB(.79+power*1.6,.22+power*.47,.003);
      enamel.emissive.setRGB(.28+power*.57,.06+power*.16,.002);
    }
    const cinematic = !orange && !blue && !red && !legacy && !guy && !wear && power > 0;
    scene.environmentIntensity = cinematic ? 0.31 : 0.8;
    edge.intensity = cinematic ? 7 : 0;
    renderer.toneMappingExposure = cinematic ? 0.86 : 1.02;
    renderer.render(scene, camera);
    return renderer.domElement;
  }
  frame.model = model;
  frame.animate = animate;
  return frame;
}
