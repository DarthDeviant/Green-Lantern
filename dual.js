import { HandFit } from './fitting.js?v=32';
import { Launch, shine, redFlare } from './effects.js?v=32';
import { cue } from './sound.js?v=32';

const tint = {
  will: '#44ff90',
  fear: '#ffcb16',
  rage: '#ff1729',
  hope: '#78dcff',
  avarice: '#ff912d',
};
const clamp = (x) => Math.max(0, Math.min(1, x));

// A second pose, projection and launch lifecycle. No extra camera or detector.
export class Offhand {
  constructor(battery, sets, art, canvas) {
    Object.assign(this, { battery, sets, art, canvas, slot: -1, choice: 0, x: 0.74, y: 0.68 });
    this.fit = new HandFit();
    this.launch = new Launch();
    this.reset();
  }
  get active() {
    return this.slot >= 0;
  }
  get key() {
    return this.battery.slots[this.slot];
  }
  get names() {
    return this.sets[this.battery.groupFor(this.slot)];
  }
  get index() {
    return this.battery.powerFor(this.slot, this.choice);
  }
  reset() {
    this.launch.reset();
    this.held = this.pressed = this.command = this.wait = false;
    this.pointer = null;
    this.power = 0;
    this.nextPaint = 0;
    if (this.fx) this.fx.canvas.hidden = true;
  }
  equip(slot, choice, poster, visual) {
    if (slot !== this.slot) this.fit.reset();
    this.reset();
    Object.assign(this, { slot, choice, poster, visual });
    if (!this.active) return;
    visual.loading ??= import('./ring.js?v=32')
      .then((m) => m.initRing(visual.id))
      .catch(() => null);
    visual.loading.then((frame) => {
      visual.frame = frame;
    });
    this.loading ??= import('./hardlight.js?v=32')
      .then((m) => {
        this.fx = m.initConstructs();
        const layer = this.fx.canvas;
        layer.id = 'second-light';
        layer.hidden = true;
        this.canvas.after(layer);
        layer.onwebglcontextlost = () => {
          layer.remove();
          this.fx = this.loading = null;
        };
      })
      .catch(() => null);
  }
  observe(i, data, ...args) {
    if (!this.active) return;
    this.fit.update(
      {
        landmarks: i == null ? [] : [data.landmarks[i]],
        handedness: i == null ? [] : [data.handedness[i]],
      },
      ...args,
    );
  }
  move(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    this.y = Math.max(0.12, Math.min(0.8, (e.clientY - rect.top) / rect.height));
  }
  draw(ctx, now, elapsed, w, h, demo, enabled, reduced, fidelity) {
    const { fx, launch, index, key, battery } = this;
    const p = demo
      ? { x: w * this.x, y: h * this.y, tilt: -0.12, turn: (this.x - 0.5) * 0.75, angle: 0 }
      : this.fit.pose;
    const t = reduced ? 0 : now * 0.001,
      red = key === 'rage';
    const dt = Math.min(500, elapsed);
    if (fx) fx.setCorruption({ fear: 1, hope: -2, rage: -1, avarice: -3 }[key] || 0);
    if (!p?.closed && !this.pressed && this.pointer == null) this.wait = false;
    const held = !!(
      !this.wait &&
      enabled &&
      p &&
      !battery.locked &&
      (this.pressed || this.command || this.pointer != null || p.closed)
    );
    if (held && !this.held) launch.reset();
    if (!held && this.held && p && enabled && !battery.locked && launch.release(now)) {
      cue('wind');
      this.power = 0;
    }
    this.held = held;
    if (held) battery.use(index, dt);
    if (battery.locked || !enabled) this.reset();
    this.power = this.held ? clamp(this.power + dt / 850) : clamp(this.power - dt / 410);
    const power = this.power;
    if (p) {
      const size = demo
        ? Math.max(74, Math.min(144, w * 0.245, h * 0.217)) * (red ? 1.4 : 1)
        : p.diameter * (red ? 3.2 : 2.1);
      const light = battery.locked ? (Math.sin(t * 6) + 1) * 0.34 : power;
      const turn = fidelity ? p.turn : Math.round(p.turn * 15) / 15;
      const tilt = fidelity ? p.tilt : Math.round(p.tilt * 15) / 15;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      shine(ctx, 0, 0, size * 0.63, tint[key], 0.16 + light * 0.33);
      let img = this.poster;
      if (this.visual.frame) {
        try {
          img = this.visual.frame(tilt, turn, 0, 0.08 + light * 0.52, fidelity ? 384 : 192, true);
        } catch {
          this.visual.frame = null;
        }
      }
      if (img?.width) ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    if (launch.draw(ctx, now, w, h, fx, this.art, reduced)) return;
    if (!p || power < 0.01 || !enabled || battery.locked) {
      if (fx) fx.canvas.hidden = true;
      return;
    }
    const side = Math.min(w * 0.49, h * 0.48, demo ? Infinity : p.size * 2.8);
    const x =
      Math.max(0.39 * side, Math.min(w - 0.39 * side, p.x)) +
      (red && !reduced ? side * 0.018 * Math.sin(t * 29) : 0);
    const y = p.y > 0.45 * h ? p.y - 0.46 * side : p.y + 0.46 * side;
    const angle = demo ? 0 : Math.sin(p.angle) * 0.2;
    if (held) launch.capture(index, x, y, side, angle, 1, p.turn, power);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    shine(ctx, 0, 0, side * 0.57, tint[key], power * 0.19);
    if (red && !reduced) redFlare(ctx, side, t, power, index === 25);
    if (fx) {
      const gpu = fx.canvas;
      if (gpu.hidden || now >= this.nextPaint || power < 1) {
        fx.render(index, t, power, 0, p.turn, fidelity ? 512 : 320);
        this.nextPaint = now + (fidelity ? 16 : 45);
      }
      gpu.style.transform =
        'translate(' +
        x +
        'px,' +
        y +
        'px) rotate(' +
        angle +
        'rad) scale(' +
        side / gpu.width +
        ') translate(-50%,-50%)';
      gpu.style.opacity = '';
      gpu.hidden = false;
    } else if (this.art[index].naturalWidth) {
      ctx.globalAlpha = power;
      ctx.drawImage(this.art[index], -side / 2, -side / 2, side, side);
    }
    ctx.restore();
  }
}
