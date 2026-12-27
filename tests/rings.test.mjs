import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Battery } from '../battery.js';
import { fresnel } from '../model-source/fresnel.js';

function ring(corps, id, unlocked) {
  return Object.assign(Object.create(Battery.prototype), {
    id,
    slots: ['will', 'will', 'will'].map((c, i) => (i === id ? corps : c)),
    path: 'will',
    unlocked: new Set(unlocked),
    oath: { setVersion() {}, highlight() {}, label: {} },
  });
}

test('Blue can transfer to all collected lanterns without being purified', () => {
  for (const id of [0, 1, 2]) {
    const b = ring('hope', id, ['will', 'hope']);
    assert.equal(b.modelId, id === 2 ? 6 : 5);
    for (const target of ['fear', 'rage']) {
      assert.equal(b.choose(target), false);
      b.unlocked.add(target);
    }
    for (const target of ['fear', 'will', 'rage', 'hope']) {
      assert.ok(b.choose(target));
      assert.equal(b.purifying, false);
      assert.equal(b.resisting, false);
      assert.equal(b.canTransform, target !== 'hope');
      assert.equal(b.current, 'hope');
      assert.equal(b.unlocked.size, 4);
    }
  }
});

test('Red still needs Blue for purification and Sinestro still uses Green', () => {
  const all = ['will', 'hope', 'fear', 'rage'];
  for (const id of [0, 1, 2]) {
    const red = ring('rage', id, all);
    assert.equal(red.choose('will'), false);
    assert.ok(red.choose('hope') && red.purifying);
    const yellow = ring('fear', id, all);
    assert.equal(yellow.modelId, id === 2 ? 7 : 3);
    assert.ok(yellow.choose('will') && yellow.purifying);
  }
});

function lens(name) {
  const bytes = readFileSync(new URL('../assets/' + name + '.glb', import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, end));
  const { attributes } = gltf.meshes.flatMap((mesh) => mesh.primitives)
    .find((p) => gltf.materials[p.material]?.name === 'Emerald lens');
  const pos = gltf.accessors[attributes.POSITION];
  const start = end + 8 + gltf.bufferViews[pos.bufferView].byteOffset + (pos.byteOffset || 0);
  return { attributes, at: (i, axis) => bytes.readFloatLE(start + 12*i + 4*axis) };
}

for (const [name, radius, bottom, rim, cuts] of [
  ['Emerald', 4.6, 12, 13.4, 11],
  ['Rage', 5.07, 11.36, 13.73, 11],
  ['Hope', 3.78, 14.05, 14.69, 10],
  ['Sinestro', 3.04, 14.08, 14.55, 8],
]) {
  test(name + ' has a shallow convex Fresnel insert in the shipped model', () => {
    const { attributes, at } = lens(name);
    assert.ok(attributes.COLOR_0 != null);
    const { points } = fresnel(radius, bottom, rim, cuts);
    const height = (i) => at(i, name === 'Sinestro' ? 1 : 2) * (name === 'Hope' ? 1000 : 1);
    for (let i = 0; i < points.length; i++) {
      assert.ok(Math.abs(height(i) - points[i][1]) < .00001);
    }
    for (let i = 8; i < points.length - 2; i += 5) assert.ok(height(i) > height(i - 5));
    const rise = height(points.length - 1) - rim;
    assert.ok(rise > .15 * radius && rise < .23 * radius);
  });
}
test('Both 2011 centers keep the smooth finish', () => {
  for (const name of ['Hope2011', 'Sinestro2011']) {
    assert.equal(lens(name).attributes.COLOR_0, undefined);
  }
});
