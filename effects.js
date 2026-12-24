const clamp = (x) => Math.max(0, Math.min(1, x));
export function shine(c, x, y, r, color, alpha) {
  if (!r || alpha <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.32, color + '74');
  g.addColorStop(1, color + '00');
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
export function cracks(c, x, y, size, amount, time) {
  if (amount < 0.045) return;
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'screen';
  c.strokeStyle = '#ffbc24';
  c.shadowColor = '#ffba00';
  c.shadowBlur = size * 0.035;
  for (let i = 0; i < 9; i++) {
    c.rotate(2.4);
    c.globalAlpha = clamp((amount - i * 0.084) * 2) * (0.71 + 0.25 * Math.cos(time * 3 + i));
    c.beginPath();
    c.moveTo(0, size * 0.055);
    const length = 0.13 + 0.046 * Math.cos(i * 13.71);
    for (let k = 1; k < 13; k++) {
      const u = k / 12;
      const dx =
        0.011 * Math.sin(k * 2.84 + i) + 0.018 * Math.cos(k * 1.06 + i) + u * 0.03 * Math.sin(i);
      const dy = 0.055 + u * length;
      c.lineTo(size * dx, size * dy);
      if (k === 6 && i % 2 === 0) {
        c.lineTo(size * (dx + 0.03), size * (dy + 0.008));
        c.lineTo(size * (dx + 0.044), size * (dy + 0.036));
        c.moveTo(size * dx, size * dy);
      }
    }
    c.lineWidth = Math.max(0.9, size * 0.004);
    c.stroke();
  }
  c.restore();
}
export class Effects {
  constructor() {
    this.surface = document.createElement('canvas');
    this.body = document.createElement('canvas');
  }
  draw(c, w, h, feed, coverage, hand, now, light, color) {
    if (!hand) return;
    const show = coverage.mask && now - coverage.maskTime < 480;

    if (!feed.width || !feed.height) return;
    const ratio = Math.min(1, 1200 / Math.max(w, h)),
      W = Math.round(w * ratio),
      H = Math.round(h * ratio);
    const scale = Math.max(w / feed.width, h / feed.height),
      cw = feed.width * scale,
      ch = feed.height * scale;
    if (show) {
      const b = this.body;
      if (b.width !== W || b.height !== H) {
        b.width = W;
        b.height = H;
      }
      const ctx = b.getContext('2d');
      ctx.setTransform(-W / w, 0, 0, H / h, W, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(coverage.mask, (w - cw) / 2, (h - ch) / 2, cw, ch);
    }
    const layer = this.surface;
    if (layer.width !== W || layer.height !== H) {
      layer.width = W;
      layer.height = H;
    }
    const l = layer.getContext('2d');
    l.setTransform(W / w, 0, 0, H / h, 0, 0);
    l.clearRect(0, 0, w, h);
    const r = Math.max(65, hand.size * (1.38 + light * 1.45));
    shine(l, hand.x, hand.y, r, color, 0.36 + light * 0.55);
    if (show) {
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(this.body, 0, 0, w, h);
      l.globalCompositeOperation = 'source-over';
    }
    // A faint screen pass on the surroundings and a stronger one on the wearer.
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.49;
    c.drawImage(layer, 0, 0, w, h);
    if (hand) shine(c, hand.x, hand.y, hand.size * 3.3, color, 0.17 + 0.21 * light);
    c.restore();
  }
}

// Keep the last projected pose independent of the hand on release. The
// car faces local -X and the jets point up the local -Y axis.
export class Launch {
  reset() {
    this.origin = null;
    this.start = null;
  }
  capture(index, px, py, side, rotation, sign, yaw, build) {
    if ((index !== 12 && index !== 17) || build < 0.12) return;
    this.origin = { index, px, py, side, rotation, sign, yaw, build };
    this.start = null;
  }
  release(now) {
    if (!this.origin) return false;
    this.start = this.last = now;
    this.elapsed = 0;
    return true;
  }
  draw(ctx, now, w, h, projection, art, reduced) {
    if (this.start == null) return;
    const { index, px, py, side, rotation, sign, yaw, build } = this.origin;
    const jet = index === 17;
    // A slow first shader compilation must not swallow the entire launch.
    this.elapsed += Math.min(90, Math.max(0, now - this.last));
    this.last = now;
    const u = clamp(this.elapsed / (reduced ? 450 : jet ? 1140 : 1450));
    if (u >= 1) {
      this.reset();
      return;
    }
    const turnIn = reduced ? 0 : 1 - (1 - clamp(u * 1.7)) ** 3;
    const t = reduced ? 0 : jet ? 1 - (1 - u) ** 2 : u * u;
    const x = px + (w * 0.5 - px) * (jet ? t : turnIn);
    const y = py + ((jet ? 0.16 : 0.49) * h - py) * (jet ? t : turnIn);
    const span = side * (jet ? 1 - 0.975 * t : 1 / (1 - 0.94 * t));
    const turn = rotation * (1 - turnIn);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(sign, 1);
    ctx.globalAlpha = reduced ? 1 - u : clamp((1 - u) * 10);
    if (!reduced && jet) {
      ctx.save();
      const length = side * u * 0.84;
      const tail = ctx.createLinearGradient(0, span * 0.16, 0, span * 0.34 + length);
      tail.addColorStop(0, '#eeffff');
      tail.addColorStop(0.23, '#69ff99bb');
      tail.addColorStop(1, '#18ff6300');
      ctx.fillStyle = tail;
      for (const direction of [-1, 1]) {
        const port = direction * 0.19 * span;
        ctx.beginPath();
        ctx.moveTo(port - span * 0.03, span * 0.16);
        ctx.lineTo(port + span * 0.03, span * 0.16);
        ctx.lineTo(port, span * 0.34 + length);
        ctx.fill();
      }
      ctx.restore();
    }
    let image = art[index];
    if (projection) {
      projection.render(
        index,
        now * 0.001,
        clamp(build + u * 4),
        0,
        yaw,
        projection.canvas.width,
        turnIn,
      );
      // Move the GPU layer itself. Reading it back into the 2D context
      // every frame forces an expensive GPU/CPU round trip on mobile.
      const gpu = projection.canvas;
      gpu.style.transform =
        'translate(' +
        x +
        'px,' +
        y +
        'px) rotate(' +
        turn +
        'rad) scale(' +
        (sign * span) / gpu.width +
        ',' +
        span / gpu.height +
        ') translate(-50%,-50%)';
      gpu.style.opacity = String(ctx.globalAlpha);
      gpu.hidden = false;
      ctx.restore();
      return true;
    }
    if (image.width) ctx.drawImage(image, -span / 2, -span / 2, span, span);
    ctx.restore();
  }
}

// Rising strands coil from the ring to the advancing rim of the glass.
export function weave(c, x, y, cx, cy, size, phase, t, opacity, still) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = opacity;
  const glow = (x, y, r, strength) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,19,32,' + strength + ')');
    g.addColorStop(0.45, 'rgba(219,0,25,' + strength * 0.42 + ')');
    g.addColorStop(1, 'rgba(196,0,20,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(x, y, size * 0.36, 0.6);
  glow(cx, cy, size * 0.67, 0.43);
  const head = cy + size * (0.45 - 0.9 * phase);
  glow(cx, head, size * 0.43, 0.39);
  for (let j = 0; j < 12; j++) {
    const a = j * 2.39996 + t * (j % 2 ? 2.2 : -1.6);
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 1; k <= 44; k++) {
      const u = k / 44,
        angle = a + u * 6.4 + Math.sin(a + u * 8) * 0.53;
      const amp = size * Math.sin(u * 2.06) * (0.17 + 0.075 * Math.cos(a * 1.8 + u * 7));
      const bx = x + (cx - x) * u + amp * Math.cos(angle);
      const by = y + (head - y) * u + amp * 0.43 * Math.sin(angle * 1.7);
      c.lineTo(bx, by);
    }
    c.globalAlpha = opacity * (0.34 + 0.16 * Math.cos(a)) * (1 - phase * 0.69);
    c.lineWidth = (j % 3 === 0 ? 0.027 : 0.012) * size;
    c.strokeStyle = '#8c0019';
    c.stroke();
    c.lineWidth = Math.max(0.6, size * 0.0034);
    c.strokeStyle = '#ff3649';
    c.stroke();
  }
  if (!still)
    for (let i = 0; i < 70; i++) {
      const u = (i * 0.618 + t * (0.21 + 0.07 * (i % 4))) % 1;
      const a = i * 13.772 + u * 5;
      c.globalAlpha = opacity * Math.sin(u * Math.PI) * 0.82;
      c.fillStyle = i % 4 ? '#fb1936' : '#ff9987';
      c.fillRect(
        cx + Math.cos(a) * size * (0.17 + 0.23 * u),
        cy + (0.52 - u) * size,
        1.25,
        1.3 + (i % 5),
      );
    }
  c.restore();
}
