import { Oath } from './oath.js?v=18';
import * as sound from './sound.js?v=18';

// Seconds of sustained use from full charge, ordered by construct model.
const runtime = [100, 125, 18, 120, 75, 145, 22, 128, 72, 105, 180, 86, 65, 110, 40, 96, 32, 55];
// Milliseconds of visible time with Guy selected. Additional charges lift the
// ceiling without jumping the current color, even for back-to-back oaths.
const caps = [0, 0.12, 0.3, 1];
const duration = 240000;
export class Battery {
  constructor(onEmpty, onFull) {
    this.id = 0;
    this.cycles = 0;
    try {
      const saved = Number(sessionStorage.getItem('gardnerCharges'));
      if (Number.isInteger(saved) && saved > 0) this.cycles = Math.min(3, saved);
    } catch {}
    this.stain = 0;
    this.savedAt = 0;
    try {
      const value = Number(sessionStorage.getItem('gardnerTint'));
      if (Number.isFinite(value)) this.stain = Math.max(0, Math.min(value, caps[this.cycles]));
    } catch {}
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
    this.left = 100;
    this.locked = false;
    this.docked = false;
    this.base = 0;
    this.count = 0;
    this.onEmpty = onEmpty;
    this.progress = (count, fraction) => {
      if (!this.docked) return;
      this.count = count;
      this.fraction = fraction;
      sound.chargeProgress(fraction);
      this.left = this.base + (100 - this.base) * fraction;
      if (fraction === 1) {
        this.count = 0;
        this.locked = false;
        this.docked = false;
        if (this.id === 1 && this.cycles < 3) {
          this.cycles++;
          this.save();
        }
        sound.recharged();
        this.station.finish();
        onFull();
      }
      this.paint();
    };
    this.oath = new Oath(this.progress, () => this.syncSound());
    this.paint();
  }
  save() {
    try {
      sessionStorage.setItem('gardnerCharges', String(this.cycles));
      sessionStorage.setItem('gardnerTint', String(this.stain));
    } catch {}
  }
  advance(ms) {
    if (
      this.id !== 1 ||
      !this.cycles ||
      document.hidden ||
      this.docked ||
      this.stain >= caps[this.cycles]
    )
      return;
    this.stain = Math.min(caps[this.cycles], this.stain + Math.max(0, ms) / duration);
    if (performance.now() - this.savedAt > 4000 || this.stain === caps[this.cycles]) {
      this.savedAt = performance.now();
      this.save();
    }
  }
  get corruption() {
    return this.id === 1 ? this.stain : 0;
  }
  select(id) {
    if (this.id === id) return;
    if (this.id === 1) this.save();
    this.id = id;
    // Keep the shared reserve but never transfer a partly recited oath
    // to another ring. Reconnecting the same ring still resumes it.
    this.count = 0;
    this.oath.setVersion(id === 1 && this.cycles >= 2);
    this.oath.highlight(0, false);
    this.oath.label.textContent = 'Connect the ring, then speak the oath.';
  }
  paint() {
    const n = this.left === 100 ? 100 : Math.min(99, Math.ceil(this.left));
    if (this.shown === n) return;
    this.shown = n;
    document.querySelector('#dock-meter').textContent = n + '%';
    document.querySelector('#depleted').hidden = !this.locked;
    document.querySelector('#depleted strong').textContent = n
      ? 'Finish charging'
      : 'Ring charge depleted';
    document.querySelector('output').textContent = n + '%';
    document.querySelector('#bar div').style.width = n + '%';
    document.querySelector('#stage-charge').textContent = n + '%';

    document.body.classList.toggle('depleted', this.locked);
    document.body.classList.toggle('low', n <= 15 && !this.locked);
  }
  use(i, ms) {
    if (this.locked || this.docked || ms <= 0) return;
    if (this.left === 100) this.oath.label.textContent = 'Connect the ring, then speak the oath.';
    if (this.count) {
      this.count = 0;
      this.oath.highlight(0, false);
    }
    this.left = Math.max(0, this.left - ms / (runtime[i] * 10));
    if (this.left < 40) this.oath.prepare();
    if (!this.left) {
      this.locked = true;
      this.onEmpty();
      this.count = 0;
      sound.depleted();
    }
    this.paint();
  }
  syncSound() {
    if (this.docked && !document.hidden && (this.manual || this.oath.active) && !sound.isMuted()) {
      sound.startCharging(this.fraction, this.manual);
    } else {
      sound.stopCharging();
    }
  }
  connect() {
    this.docked = true;
    if (!this.count) this.base = this.left;
    this.oath.setVersion(this.id === 1 && this.cycles >= 2);
    this.fraction = this.count / this.oath.tokens.length;
    this.oath.show(this.count);
  }
  quickCharge() {
    if (this.manual || this.station.returnAt) return;
    this.docked = true;
    this.manual = true;
    this.fraction = 0;
    this.oath.stop('Charging without the oath…');
    this.oath.button.hidden = true;
    this.count = 0;
    this.oath.highlight(0, false);
    this.base = this.left;
    this.syncSound();
    const start = performance.now();
    const advance = (now) => {
      if (!this.manual || !this.docked) return;
      this.progress(0, Math.min(1, Math.max(0, now - start) / 2400));
      if (this.docked) this.animation = requestAnimationFrame(advance);
    };
    this.animation = requestAnimationFrame(advance);
  }
  disconnect() {
    sound.stopCharging();
    cancelAnimationFrame(this.animation);
    this.manual = false;
    this.docked = false;
    this.oath.stop();
    this.oath.setVersion(this.id === 1 && this.cycles >= 2);
    this.oath.button.hidden = true;
    this.oath.label.textContent = this.count
      ? 'Reconnect to continue the oath.'
      : 'Connect the ring, then speak the oath.';
    this.oath.highlight(this.count, false);
  }
}
