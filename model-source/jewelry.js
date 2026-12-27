import * as T from 'three';
// All dimensions in mm. +Z points towards the viewer.
const pi = Math.PI;
function part(parent, g, m, x = 0, y = 0, z = 0) {
  const a = new T.Mesh(g, m);
  a.position.set(x, y, z);
  parent.add(a);
  return a;
}
function material(name, color, metalness, roughness, emissive = 0) {
  return new T.MeshStandardMaterial({
    name,
    color,
    metalness,
    roughness,
    emissive,
    side: T.DoubleSide,
  });
}
function turn(parent, m, profile, front = true, y = 0, z = 0) {
  const obj = part(
    parent,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      96,
    ),
    m,
    0,
    y,
    z,
  );
  if (front) obj.rotation.x = pi / 2;
  return obj;
}
function surface(parent, m, n, k, p) {
  const a = [],
    idx = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= k; j++) {
      const v = a.length / 3;
      a.push(...p(i / n, j / k));
      if (i < n && j < k) idx.push(v, v + k + 1, v + 1, v + 1, v + k + 1, v + k + 2);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return part(parent, g, m);
}
function glb(root) {
  const doc = {
    asset: { version: '2.0' },
    buffers: [{}],
    bufferViews: [],
    accessors: [],
    materials: [],
    meshes: [],
    nodes: [],
    scenes: [{ nodes: [] }],
    scene: 0,
  };
  const blocks = [],
    mats = new Map();
  let length = 0;
  function view(a, size = 3, position = false) {
    const type = a instanceof Float32Array ? 5126 : 5125;
    if (type === 5125) a = new Uint32Array(a);
    const accessor = {
      bufferView: doc.bufferViews.length,
      componentType: type,
      type: size === 3 ? 'VEC3' : 'SCALAR',
      count: a.length / size,
    };
    doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: a.byteLength });
    length += a.byteLength;
    blocks.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    if (position) {
      const min = [Infinity, Infinity, Infinity],
        max = min.map((v) => -v);
      a.forEach((v, i) => {
        min[i % 3] = Math.min(v, min[i % 3]);
        max[i % 3] = Math.max(v, max[i % 3]);
      });
      accessor.min = min;
      accessor.max = max;
    }
    return doc.accessors.push(accessor) - 1;
  }
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!mats.has(m))
      mats.set(
        m,
        doc.materials.push({
          name: m.name,
          doubleSided: true,
          alphaMode: m.transparent ? 'BLEND' : 'OPAQUE',
          emissiveFactor: m.emissive.toArray(),
          pbrMetallicRoughness: {
            baseColorFactor: [...m.color.toArray(), m.opacity],
            roughnessFactor: m.roughness,
            metallicFactor: m.metalness,
          },
        }) - 1,
      );
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld).scale(0.001, 0.001, 0.001);
    const a = g.attributes;
    const attributes = { POSITION: view(a.position.array, 3, true), NORMAL: view(a.normal.array) };
    if (a.color) attributes.COLOR_0 = view(a.color.array);
    const prim = { attributes, material: mats.get(m) };
    if (g.index) prim.indices = view(g.index.array, 1);
    doc.scenes[0].nodes.push(
      doc.nodes.push({ mesh: doc.meshes.push({ primitives: [prim] }) - 1 }) - 1,
    );
  });
  doc.buffers[0].byteLength = length;
  const json = JSON.stringify(doc),
    n = (json.length + 3) & ~3;
  const out = new Uint8Array(28 + n + length),
    v = new Uint32Array(out.buffer);
  v.set([0x46546c67, 2, out.length, n, 0x4e4f534a]);
  out.fill(32, 20, 20 + n);
  for (let i = 0; i < json.length; i++) out[i + 20] = json.charCodeAt(i);
  v.set([length, 0x004e4942], 5 + n / 4);
  let offset = 28 + n;
  for (const chunk of blocks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export { part, material, turn, surface, glb };
