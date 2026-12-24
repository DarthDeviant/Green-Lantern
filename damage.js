import { impact } from './sound.js?v=24';
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const areas =
  '.brand,.sector,.selector h2,.telemetry,.privacy,#guide,.choice:not(:nth-child(3)):not(:nth-child(6))';
function center(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
// The browser keeps the original controls in their grid slots. Animated
// fragments are inert copies and never replace their listeners or focus.
function shards(el, repair, seed) {
  if (!el || reduced.matches || !el.offsetWidth) return;
  const bounds = el.getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.removeAttribute('id');
  clone.classList.remove('fractured');
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  Object.assign(clone.style, {
    position: 'fixed',
    left: bounds.left + 'px',
    top: bounds.top + 'px',
    width: bounds.width + 'px',
    height: bounds.height + 'px',
    margin: '0',
    pointerEvents: 'none',
    zIndex: '60',
  });
  for (let i = 0; i < 10; i++) {
    const piece = clone.cloneNode(true);
    const col = i % 5,
      top = i < 5 ? 0 : 50;
    piece.style.clipPath =
      'polygon(' +
      [
        [col * 20, top],
        [(col + 1) * 20, top],
        [(col + 1) * 20 + 5, top + 50],
        [col * 20 + 5, top + 50],
      ]
        .map(([x, y]) => x + '% ' + y + '%')
        .join(',') +
      ')';
    document.body.appendChild(piece);
    const dx = (col - 2) * 41 + Math.sin(seed + i) * 36,
      dy = 100 + Math.cos(seed + i) * 88;
    const frames = [
      { opacity: 1, transform: 'none' },
      {
        opacity: 0.94,
        transform:
          'translate(' + dx * 0.6 + 'px,' + -dy * 0.19 + 'px) rotate(' + dx * 0.43 + 'deg)',
      },
      {
        opacity: 0,
        transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + dx * 1.45 + 'deg) scale(.24)',
      },
    ];
    const animation = piece.animate(frames, {
      duration: 720,
      easing: 'ease-in',
      direction: repair ? 'reverse' : 'normal',
      fill: 'both',
    });
    animation.onfinish = () => piece.remove();
  }
}
// Bake the splintered glass once per impact. The light follows a subset
// of the actual fracture paths, so it stays registered on every frame.
function makeCrack(radius) {
  const glass = document.createElement('canvas');
  glass.width = glass.height = Math.ceil(radius * 8);
  const g = glass.getContext('2d');
  g.translate(glass.width / 2, glass.height / 2);
  g.scale(radius * 2, radius * 2);
  const pick = (a, b) => a + Math.random() * (b - a);
  const polar = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  const seams = new Path2D(),
    hair = new Path2D(),
    veins = new Path2D();
  const embers = [],
    rays = [];
  const count = Math.floor(pick(10, 15)),
    spin = pick(0, TAU);
  for (let i = 0; i < count; i++) {
    let a = spin + (TAU * (i + pick(-0.28, 0.28))) / count;
    const length = pick(0.61, 1.85),
      points = [[0, 0]];
    const live = i % 3 === 0;
    seams.moveTo(0, 0);
    if (live) veins.moveTo(0, 0);
    let d = 0;
    for (let k = 1; k <= 11; k++) {
      d += (pick(0.68, 1.25) * length * k) / 68;
      a += pick(-0.075, 0.075);
      const [x, y] = polar(a, d);
      points.push([x, y]);
      if (k === 7) hair.moveTo(...points[k - 1]);
      (k < 7 ? seams : hair).lineTo(x, y);
      if (live && k < 8) {
        veins.lineTo(x, y);
        if (k === 5 || k === 7)
          embers.push({ x, y, phase: Math.random(), speed: pick(0.26, 0.52) });
      }
      if (k < 3 || k > 9 || Math.random() > 0.46) continue;
      hair.moveTo(x, y);
      const split = a + pick(0.22, 0.7) * (Math.random() < 0.5 ? -1 : 1);
      for (let j = 1; j <= 4; j++) {
        const [u, v] = polar(split + pick(-0.09, 0.09), j * 0.095);
        hair.lineTo(x + u, y + v);
      }
      hair.moveTo(x, y);
    }
    rays.push(points);
  }
  // Discontinuous transverse cracks and glass facets between the rays.
  for (let i = 0; i < count; i++) {
    const ray = rays[i],
      other = rays[(i + 1) % count];
    for (let k = 2; k <= 8; k++) {
      if (Math.random() < k * 0.108) continue;
      const a = ray[k],
        b = other[k],
        m = [(a[0] + b[0]) * 0.44, (a[1] + b[1]) * 0.44];
      hair.moveTo(...a);
      hair.lineTo(...m);
      hair.lineTo(...b);
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...m);
      g.lineTo(...b);
      g.lineTo(...ray[k - 1]);
      g.closePath();
      g.fillStyle =
        Math.random() < 0.45 ? 'rgba(0,5,9,.32)' : 'rgba(219,245,255,' + pick(0.04, 0.24) + ')';
      g.fill();
    }
  }
  const shine = g.createRadialGradient(0, 0, 0, 0, 0, 1.85);
  shine.addColorStop(0, '#f4fcff');
  shine.addColorStop(0.26, '#d1ecf5c4');
  shine.addColorStop(0.62, '#c3dde99a');
  shine.addColorStop(1, '#bad3d900');
  for (const [path, w] of [
    [hair, 0.64],
    [seams, 1.12],
  ]) {
    g.strokeStyle = '#02070cbf';
    g.lineWidth = (w + 0.62) / radius;
    g.stroke(path);
    g.save();
    g.translate(-0.48 / radius, -0.78 / radius);
    g.strokeStyle = shine;
    g.lineWidth = w / radius;
    g.stroke(path);
    g.restore();
  }
  for (let i = 0; i < 76; i++) {
    const a = pick(0, TAU),
      d = 0.03 + Math.random() ** 3 * 0.33;
    g.save();
    g.rotate(a);
    g.fillStyle = i % 3 ? '#f0fcff95' : '#05090ccc';
    g.beginPath();
    g.moveTo(d, 0);
    g.lineTo(d + pick(0.01, 0.09), pick(-0.018, 0.018));
    g.lineTo(d + 0.018, 0.018);
    g.fill();
    g.restore();
  }
  return { glass, veins, embers };
}
function drawGlass(c, p, hit, now, heat, q) {
  const age = now - hit.born;
  const spread = reduced.matches ? 1 : clamp(age / 145, 0.06, 1);
  const r = hit.radius * (1 + 0.095 * Math.min(4, hit.strikes - 1));
  c.save();
  c.translate(p.x, p.y);
  c.globalAlpha = hit.repairing ? q : 1;
  if (spread < 1 || hit.repairing) {
    c.beginPath();
    c.arc(0, 0, r * 2 * (hit.repairing ? q : spread), 0, TAU);
    c.clip();
  }
  c.drawImage(hit.glass, -2 * r, -2 * r, 4 * r, 4 * r);
  if (heat > 0.035) {
    const t = reduced.matches ? 0 : now / 1000;
    c.scale(r, r);
    const glow = heat * (0.75 + 0.23 * Math.sin(t * 2.4 + hit.seed));
    c.globalCompositeOperation = 'screen';
    c.globalAlpha *= glow;
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, 0.86);
    pool.addColorStop(0, '#ff110798');
    pool.addColorStop(0.39, '#f503123d');
    pool.addColorStop(1, '#f3001000');
    c.fillStyle = pool;
    c.fillRect(-0.86, -0.86, 1.72, 1.72);
    c.strokeStyle = '#ff102148';
    c.lineWidth = 5 / r;
    c.stroke(hit.veins);
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#ff3527';
    c.lineWidth = 1.45 / r;
    c.stroke(hit.veins);
    if (!reduced.matches)
      for (const e of hit.embers) {
        const f = (e.phase + t * e.speed) % 1;
        c.globalAlpha = q * glow * Math.sin(f * Math.PI);
        c.fillStyle = '#ff5035';
        c.beginPath();
        c.arc(
          e.x + Math.sin(t * 2 + e.phase * 12) * f * 0.092,
          e.y - f * f * 0.56,
          (1.65 - f) / r,
          0,
          TAU,
        );
        c.fill();
      }
  }
  c.restore();
}
function particles(c, p, group, t) {
  if (reduced.matches) return;
  c.save();
  c.translate(p.x, p.y);
  c.globalCompositeOperation = 'lighter';
  for (const q of group) {
    const f = clamp(t / q.life, 0, 1);
    const x = q.x * f,
      y = q.y * f + 175 * f * f;
    c.globalAlpha = (1 - f) ** 0.8;
    c.fillStyle = q.color;
    c.save();
    c.translate(x, y);
    c.rotate(q.spin * f);
    const size = q.r * (1 - f * 0.76);
    c.beginPath();
    c.moveTo(-size, -size * 0.45);
    c.lineTo(size, 0);
    c.lineTo(0, size * 0.67);
    c.fill();
    c.restore();
  }
  c.restore();
}
export class Fracture {
  constructor(stage) {
    this.stage = stage;
    this.hits = [];
    this.heat = 0;
    this.lastStrike = -Infinity;
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'fractures';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    this.clearTool();
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (
          !this.tool ||
          !e.isPrimary ||
          e.button !== 0 ||
          e.target.closest('button,input,select,dialog,a,#oath,.live,#settings,.hud')
        )
          return;
        const { clientX: x, clientY: y } = e;
        if (this.tool === 8) this.smash({ x, y }, performance.now());
        if (this.tool === 11) this.repair({ x, y }, performance.now(), true);
      },
      true,
    );
  }
  clearTool() {
    this.tool = 0;
    this.sample = this.focus = null;
    this.speed = 0;
  }
  reset() {
    this.clearTool();
    for (const hit of this.hits) hit.el?.classList.remove('fractured');
    this.hits = [];
    this.heat = 0;
    this.lastStrike = -Infinity;
    this.canvas.remove();
  }
  // Damage ages independently. Only contact transfers the instability.
  temper(active, elapsed, ring, width, height) {
    let target = 0,
      ripe = false;
    for (const hit of this.hits) {
      if (!active || hit.repairing) continue;
      hit.age += Math.min(elapsed, 500);
      hit.heat = clamp((hit.age - 6000) / 24000, 0, 1);
      if (hit.heat === 1) ripe = true;
      if (!ring) continue;
      const d = Math.hypot(ring.x - width * hit.u, ring.y - height * hit.v);
      target = Math.max(target, hit.heat * clamp(2.4 - (1.5 * d) / hit.radius, 0, 1));
    }
    const blend = 1 - Math.exp(-Math.min(100, elapsed) / (target > this.heat ? 320 : 490));
    this.heat += (target - this.heat) * blend;
    if (Math.abs(this.heat - target) < 0.001) this.heat = target;
    return ripe;
  }
  locate(hit, box) {
    return { x: box.left + box.width * hit.u, y: box.top + box.height * hit.v };
  }
  smash(point, now, motion = false) {
    // Debounce tracked motion only. Pointer presses and voice commands are
    // already discrete, and each should register even on the same pixel.
    if (motion && now - this.lastStrike < 380) return;
    this.sample = null;
    this.speed = 0;
    const rect = this.stage.getBoundingClientRect();
    const radius = clamp(Math.min(rect.width, rect.height) * 0.115, 35, 84);
    const x = clamp(point.x, rect.left + radius * 0.55, rect.right - radius * 0.55);
    const y = clamp(point.y, rect.top + radius * 0.6, rect.bottom - radius * 0.65);
    const crack = this.hits.find(
      (h) => !h.repairing && distance(this.locate(h, rect), { x, y }) < radius * 0.96,
    );
    if (crack) {
      crack.strikes++;
      crack.start = this.lastStrike = now;
      impact(false);
      return;
    }
    if (this.hits.length >= 10) return;
    const el =
      (!this.stage.classList.contains('expanded') &&
        [...document.querySelectorAll(areas)]
          .filter((e) => !e.inert && !e.classList.contains('fractured') && e.offsetWidth)
          .sort((a, b) => distance(center(a), point) - distance(center(b), point))[0]) ||
      null;
    const hit = {
      ...makeCrack(radius),
      born: now,
      age: 0,
      heat: 0,
      strikes: 1,
      el,
      seed: Math.random() * 40,
      u: (x - rect.left) / rect.width,
      v: (y - rect.top) / rect.height,
      radius,
      start: now,
      repairing: false,
      debris: Array.from({ length: 62 }, (_, i) => {
        const a = Math.random() * TAU,
          s = 35 + Math.random() * 176;
        return {
          x: s * Math.cos(a),
          y: s * Math.sin(a) - 125,
          life: 0.46 + Math.random() * 0.54,
          spin: Math.random() * 14 - 7,
          r: 0.66 + Math.random() ** 3 * 6,
          color: ['#b0cddd', '#789ba2', '#e2f7ff', '#81d7bd'][i % 4],
        };
      }),
    };
    this.hits.push(hit);
    this.lastStrike = now;
    if (el) {
      shards(el, false, hit.seed);
      el.classList.add('fractured');
    }
    impact(false);
  }
  repair(p, now, tap = false) {
    const rect = this.stage.getBoundingClientRect();
    const dist = (h) =>
      Math.min(
        distance(this.locate(h, rect), p),
        h.el && h.el.offsetWidth ? distance(center(h.el), p) : Infinity,
      );
    const hit = this.hits
      .filter((h) => !h.repairing && dist(h) < h.radius * 1.7 + 18)
      .sort((a, b) => dist(a) - dist(b))[0];
    if (!hit) {
      this.focus = null;
      return;
    }
    if (this.focus !== hit) {
      this.focus = hit;
      this.since = now;
    }
    if (!tap && now - this.since < 260) return;
    this.focus = null;
    hit.repairing = true;
    hit.start = now;
    shards(hit.el, true, hit.seed);
    impact(true);
  }
  track(index, point, now, held = true) {
    if (this.tool !== index) {
      this.clearTool();
      this.tool = index;
    }
    const rect = this.stage.getBoundingClientRect();
    const p = { x: point.x + rect.left, y: point.y + rect.top };
    if (index === 11) {
      this.repair(p, now);
      return;
    }
    // A floating hammer accepts taps, but cannot swing until grabbed.
    if (!held) {
      this.sample = null;
      this.speed = 0;
      return;
    }
    if (!this.sample || now - this.sample.time > 300) this.sample = { ...p, time: now };
    const dt = now - this.sample.time;
    if (dt < 65) return;
    const travel = distance(this.sample, p);
    const speed = travel / dt;
    const edge = Math.min(point.x, point.y, rect.width - point.x, rect.height - point.y);
    const threshold = clamp(rect.width / 1000, 0.42, 0.92);
    if ((this.speed > threshold && speed < this.speed * 0.5) || (speed > threshold && edge < 55))
      this.smash(p, now, true);
    this.speed = speed;
    this.sample = { ...p, time: now };
  }
  draw(now) {
    if (!this.hits.length) {
      this.canvas.remove();
      return;
    }
    const host = document.fullscreenElement || document.body;
    if (this.canvas.parentNode !== host) host.append(this.canvas);
    const ratio = Math.min(devicePixelRatio, 1.6);
    const cw = Math.round(innerWidth * ratio),
      ch = Math.round(innerHeight * ratio);
    const c = this.ctx,
      rect = this.stage.getBoundingClientRect();
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    c.clearRect(0, 0, innerWidth, innerHeight);
    this.hits = this.hits.filter((hit) => {
      const f = reduced.matches ? 1 : clamp((now - hit.start) / 760, 0, 1);
      if (hit.repairing && f === 1) {
        hit.el?.classList.remove('fractured');
        return false;
      }
      const q = hit.repairing ? 1 - f : f;
      const p = this.locate(hit, rect);
      drawGlass(c, p, hit, now, hit.heat, q);
      if (f < 1) {
        particles(c, p, hit.debris, q);
        if (hit.el && hit.el.offsetWidth) particles(c, center(hit.el), hit.debris, q);
      }
      return true;
    });
  }
}
