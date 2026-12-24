// The battery and the projected construct share the same glass, frame and port.
import * as T from './assets/three.js?v=5';
import { studio } from './ring.js?v=27';

let pending;
export function loadVessel() {
  if (!pending)
    pending = new T.GLTFLoader()
      .loadAsync(new URL('./models/RedLantern.glb?v=27', import.meta.url).href)
      .then(({ scene: body }) => {
        const scene = new T.Scene();
        scene.environment = studio();
        scene.environmentIntensity = 1.18;
        body.scale.setScalar(5.95);
        scene.add(body);
        const front = new T.DirectionalLight(0xffe8df, 3.15);
        front.position.set(-3, 5, 5);
        const edge = new T.DirectionalLight(0xff2620, 5);
        edge.position.set(3, 1, -3);
        scene.add(front, edge);
        const fill = { value: 0 };
        const materials = new Set();
        body.traverse((mesh) => {
          const m = mesh.material;
          if (!m || materials.has(m)) return;
          materials.add(m);
          m.onBeforeCompile = (shader) => {
            shader.uniforms.phase = fill;
            shader.vertexShader =
              'varying vec3 vForge;\n' +
              shader.vertexShader.replace(
                '#include <project_vertex>',
                '#include <project_vertex>\nvForge=(modelMatrix*vec4(transformed,1.)).xyz;',
              );
            shader.fragmentShader =
              'uniform float phase;varying vec3 vForge;\n' +
              shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `
          float edge=vForge.y+0.06*sin(vForge.x*23.+phase*18.)+0.023*sin(vForge.z*64.+vForge.y*42.);
          float wave=phase*2.34-1.16-edge;
          if(wave<0.) discard;
          float band=1.-smoothstep(.0,.18,wave);
          float rim=pow(1.-abs(normal.z),2.);
          outgoingLight+=vec3(1.,.012,.026)*(.09+rim*.84+band*2.8);
          outgoingLight+=vec3(1.,.23,.18)*(1.-smoothstep(.0,.032,wave))*1.85;
          #include <opaque_fragment>
        `,
              );
          };
        });
        return { scene, body, fill };
      })
      .catch(() => {
        pending = null;
        return null;
      });
  return pending;
}

export function projectVessel(renderer, camera, vessel, phase, t) {
  const { scene, body, fill } = vessel;
  fill.value = phase;
  body.rotation.set(
    0.08,
    -0.35 + 0.26 * Math.sin(t * 0.94) + (1 - phase) * 2.12,
    0.035 * Math.sin(t * 1.21),
  );
  const previous = renderer.toneMapping;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.render(scene, camera);
  renderer.toneMapping = previous;
}
