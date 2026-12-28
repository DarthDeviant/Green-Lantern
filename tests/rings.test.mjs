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
  const { attributes } = gltf.meshes
    .flatMap((mesh) => mesh.primitives)
    .find((p) => gltf.materials[p.material]?.name === 'Emerald lens');
  const pos = gltf.accessors[attributes.POSITION];
  const start = end + 8 + gltf.bufferViews[pos.bufferView].byteOffset + (pos.byteOffset || 0);
  return { attributes, at: (i, axis) => bytes.readFloatLE(start + 12 * i + 4 * axis) };
}

for (const [name, radius, bottom, rim, cuts] of [
  ['Emerald', 4.6, 12, 13.4, 11],
  ['Rage', 5.07, 11.36, 13.73, 11],
  ['Avarice', 3.42, 13.3, 14.54, 9],
  ['Hope', 3.78, 14.05, 14.69, 10],
  ['Sinestro', 3.04, 14.08, 14.55, 8],
]) {
  test(name + ' has a shallow convex Fresnel insert in the shipped model', () => {
    const { attributes, at } = lens(name);
    assert.ok(attributes.COLOR_0 != null);
    const { points } = fresnel(radius, bottom, rim, cuts);
    const height = (i) =>
      at(i, name === 'Sinestro' ? 1 : 2) * (['Hope', 'Avarice'].includes(name) ? 1000 : 1);
    for (let i = 0; i < points.length; i++) {
      assert.ok(Math.abs(height(i) - points[i][1]) < 0.00001);
    }
    for (let i = 8; i < points.length - 2; i += 5) assert.ok(height(i) > height(i - 5));
    const rise = height(points.length - 1) - rim;
    assert.ok(rise > 0.15 * radius && rise < 0.23 * radius);
  });
}
test('Both 2011 centers keep the smooth finish', () => {
  for (const name of ['Hope2011', 'Sinestro2011']) {
    assert.equal(lens(name).attributes.COLOR_0, undefined);
  }
});

test('Purification unlocks direct Red transfers only for the cleansed slot', () => {
  const b = ring('rage', 0, ['will', 'rage', 'fear', 'hope', 'avarice']);
  b.slots[1] = 'rage';
  b.cleansed = [true, false, false];
  for (const target of ['will', 'fear', 'avarice']) {
    assert.ok(b.choose(target) && b.canTransform && !b.purifying);
  }
  assert.ok(b.choose('hope') && b.purifying);
  b.id = 1;
  for (const target of ['will', 'fear', 'avarice']) assert.equal(b.choose(target), false);
  b.slots[1] = 'fear';
  for (const target of ['rage', 'hope', 'avarice']) assert.ok(b.choose(target) && !b.purifying);
  assert.ok(b.choose('will') && b.purifying);
});

test('Orange uses its own ring, dock, oath, and six paid constructs', () => {
  const b = ring('avarice', 2, ['will', 'avarice']);
  b.left = 100;
  assert.ok(b.choose('avarice'));
  assert.equal(b.modelId, 8);
  assert.equal(b.lampId, 6);
  assert.equal(b.altered, 'avarice');
  for (let n = 0; n < 6; n++) {
    const index = b.powerFor(2, n);
    assert.equal(index, 36 + n);
    assert.ok(b.secondsLeft([index]) > b.secondsLeft([index, b.powerFor(1, 0)]));
  }
  assert.ok(b.choose('will') && !b.purifying);
});

import { Launch, throwable } from '../effects.js';
import { handAim } from '../fitting.js';
import { commandName, voiceGroups } from '../commands.js';
import { follow } from '../oath.js';
test('Launch animations finish and clear their captured pose', () => {
  const ctx = new Proxy(
    { createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  const fx = { canvas: { width: 320, height: 320, style: {} }, render() {} };
  for (const index of [20, 23, 25, 28, 30]) {
    const launch = new Launch();
    launch.capture(index, 100, 100, 220, 0, 1, 0, 1);
    assert.ok(launch.release(1));
    for (let t = 1; t <= 721; t += 90) launch.draw(ctx, t, 640, 480, fx, [], false);
    const scale = Number(fx.canvas.style.transform.match(/scale\(([^,]+)/)[1]);
    if (index === 23 || index === 25) assert.ok(scale > 220 / 320);
    if (index === 30) assert.ok(scale < 220 / 320);
    for (let t = 811; t < 3000; t += 90) launch.draw(ctx, t, 640, 480, fx, [], false);
    assert.equal(launch.origin, null);
  }
  assert.equal(throwable(24), false);
});
test('Voice commands include camera output and repeated Orange oath words', () => {
  assert.equal(commandName('ring video calls'), 'video call filter');
  assert.doesNotMatch(JSON.stringify(voiceGroups), /dual wield|release second|second ring/i);
  assert.equal(commandName('report power levels'), 'charge');
  assert.equal(commandName('ring orange battery'), 'orange lantern');
  const words = 'whats mine is mine and mine and mine and mine and mine and mine not yours'.split(
    ' ',
  );
  assert.equal(follow(0, "what's mine is mine and mine and mine", words), 8);
  assert.equal(follow(8, 'and mine and mine and mine not yours', words), words.length);
});

function freshBattery() {
  const b = ring('will', 0, ['will']);
  return Object.assign(b, { left: 100, base: 100, streak: 0, paint() {}, save() {} });
}

test('Three charges prime overcharging, then five single steps unlock Orange once', () => {
  const b = freshBattery();
  for (const level of [100, 100, 100, 101, 102, 103, 104, 105]) {
    assert.equal(b.completeCharge(false), level === 105);
    assert.equal(b.left, level);
    assert.equal(b.unlocked.has('avarice'), level === 105);
  }
  assert.equal(b.completeCharge(false), false);
  assert.equal(b.left, 105);
  assert.ok(b.choose('avarice'));
});

test('Changing rings, transferring, using power and interrupting a charge reset the streak', () => {
  for (const interrupt of [
    (b) => b.select(1),
    (b) => b.completeCharge(true),
    (b) => b.use(0, 200),
    (b) => b.breakStreak(),
  ]) {
    const b = freshBattery();
    for (let i = 0; i < 7; i++) b.completeCharge(false);
    interrupt(b);
    assert.equal(b.streak, 0);
    assert.ok(b.left <= 100);
    assert.equal(b.completeCharge(false), false);
    assert.equal(b.left, 100);
    assert.equal(b.unlocked.has('avarice'), false);
  }
});

test('Fist direction, index extension and foreshortening determine aim', () => {
  const h = Array.from({ length: 21 }, () => ({ x: 0, y: 0, depth: 0 }));
  h[5].x = h[17].x = h[9].x = -60;
  assert.equal(handAim(h).x, -1);
  h[8] = { x: -60, y: -90, depth: 0 };
  assert.equal(handAim(h).y, -1);
  h[8].depth = -400;
  assert.equal(handAim(h).forward, 1);
});

test('All throwables follow the pointing direction even when the hand moves the other way', () => {
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy(
    { createRadialGradient: gradient, createLinearGradient: gradient },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  const fx = { canvas: { width: 320, height: 320, style: {} }, render() {} };
  for (const index of [12, 17, 20, 23, 25, 28, 30]) {
    for (const sign of [-1, 1]) {
      const l = new Launch();
      const aim = { x: 0.6 * sign, y: -0.8 * sign, forward: 0 };
      l.capture(index, 320 + 40 * aim.x, 240 + 40 * aim.y, 160, 0, sign, 0, 1, aim);
      l.capture(index, 320, 240, 160, 0, sign, 0, 1, aim);
      assert.ok(l.release(1));
      for (let t = 1; t <= 451; t += 90) l.draw(ctx, t, 640, 480, fx, [], false);
      const [, x, y] = fx.canvas.style.transform.match(/translate\(([-.\d]+)px,([-.\d]+)px\)/);
      assert.ok(
        (x - 320) * aim.x > 0 && (y - 240) * aim.y > 0,
        'trajectory for construct ' + index,
      );
    }
  }
});
