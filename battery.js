import { Oath } from './oath.js?v=32';
import * as sound from './sound.js?v=32';

// Seconds of sustained use from full charge, ordered by construct model.
const runtime = [
  100,
  125,
  18,
  120,
  75,
  145,
  22,
  128,
  72,
  105,
  180,
  86,
  65,
  110,
  40,
  96,
  32,
  55,
  86,
  72,
  145,
  65,
  75,
  48,
  70,
  36,
  44,
  65,
  58,
  48,
  125,
  135,
  160,
  120,
  92,
  70, // Hope
  85,
  63,
  100,
  60,
  110,
  72, // Avarice
  52, // Hidden vessel
];
// Milliseconds of visible time with Guy selected. Additional charges lift the
// ceiling without jumping the current color, even for back-to-back oaths.
const caps = [0, 0.12, 0.3, 1];
const duration = 120000;
export class Battery {
  constructor(onEmpty, onFull) {
    this.id = 0;
    this.cycles = 0;
    try {
      const saved = Number(sessionStorage.getItem('gardnerCharges'));
      if (Number.isInteger(saved) && saved > 0) this.cycles = Math.min(3, saved);
    } catch {}
    this.path = 'will';
    try {
      const saved = sessionStorage.getItem('gardnerPath');
      if (this.cycles === 3 && ['fear', 'resist', 'pledge'].includes(saved)) this.path = saved;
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
    // Three independent bearers share the reserve and the lantern library.
    this.slots = ['will', 'will', 'will'];
    this.cleansed = this.slots.map(() => false);
    // The overcharge streak belongs to this live reserve, like the charge itself.
    this.streak = 0;
    this.unlocked = new Set(['will']);
    try {
      const saved = JSON.parse(localStorage.getItem('lantern-corps-v1'));
      for (const key of ['fear', 'rage', 'hope', 'avarice'])
        if (saved?.unlocked?.includes(key)) this.unlocked.add(key);
      // Older saves recorded the first Blue purification without its bearer.
      this.cleansed = this.slots.map(
        (_, i) => saved?.cleansed?.[i] === true || (!saved?.cleansed && this.unlocked.has('hope')),
      );
      this.slots = this.slots.map((_, i) =>
        this.unlocked.has(saved?.slots?.[i]) ? saved.slots[i] : 'will',
      );
    } catch {}
    if (this.path === 'fear') {
      this.path = 'will';
      this.cycles = this.stain = 0;
      this.unlocked.add('fear');
      this.slots[1] = 'fear';
      this.save();
    }
    this.target = this.current;
    // Once Fear is collected, Green and Sinestro are explicit choices.
    if (this.unlocked.has('fear')) {
      this.path = 'will';
      this.cycles = this.stain = 0;
    }
    this.locked = false;
    this.docked = false;
    this.base = 0;
    this.count = 0;
    this.onEmpty = onEmpty;
    this.progress = (count, fraction) => {
      if (
        !this.docked ||
        !this.available(this.target) ||
        (this.requiresOath &&
          (this.manual
            ? !this.transferring || !this.canTransform
            : fraction === 1 && count !== this.oath.words.length))
      )
        return;
      this.count = count;
      this.fraction = fraction;
      sound.chargeProgress(fraction);
      // Only a completed top-up can push the needle above full.
      this.left = this.base + Math.max(0, 100 - this.base) * fraction;
      if (fraction === 1) {
        this.count = 0;
        this.locked = false;
        this.docked = false;
        const changed = this.requiresOath;
        const healed = this.red && this.target === 'hope';
        if (changed) {
          // One oath to heal Red. A second, deliberate choice to wear Blue.
          if (healed) {
            this.cleansed[this.id] = true;
            this.unlocked.add('hope');
            this.target = 'will';
          }
          this.slots[this.id] = this.target;
          this.unlocked.add(this.target);
          if (this.id === 1 || this.unlocked.has('fear')) {
            this.cycles = this.stain = 0;
            this.path = 'will';
          }
          this.save();
        } else if (
          this.id === 1 &&
          this.current === 'will' &&
          !this.unlocked.has('fear') &&
          this.cycles < 3
        ) {
          this.cycles++;
          this.save();
        }
        const found = this.completeCharge(changed);
        sound.recharged();
        this.station.finish();
        onFull(changed, healed, found);
      }
      this.paint();
    };
    this.oath = new Oath(this.progress, () => this.syncSound());
    this.oath.setVersion(this.altered);
    this.paint();
  }
  completeCharge(changed) {
    if (changed || this.unlocked.has('avarice')) {
      this.streak = 0;
      if (changed) this.left = 100;
      return false;
    }
    this.streak++;
    this.left = 100 + Math.max(0, this.streak - 3);
    if (this.left < 105) return false;
    this.unlocked.add('avarice');
    this.streak = 0;
    this.save();
    return true;
  }
  breakStreak() {
    if (!this.streak) return;
    this.streak = 0;
    this.left = Math.min(100, this.left);
    this.base = Math.min(100, this.base);
    this.station?.resetStreak();
    this.paint();
  }
  save() {
    try {
      localStorage.setItem(
        'lantern-corps-v1',
        JSON.stringify({
          slots: this.slots,
          cleansed: this.cleansed,
          unlocked: [...this.unlocked],
        }),
      );
    } catch {}
    try {
      sessionStorage.setItem('gardnerPath', this.path);
      sessionStorage.setItem('gardnerCharges', String(this.cycles));
      sessionStorage.setItem('gardnerTint', String(this.stain));
    } catch {}
  }
  advance(ms) {
    if (
      this.unlocked.has('fear') ||
      this.id !== 1 ||
      this.current !== 'will' ||
      this.path !== 'will' ||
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
  get current() {
    return this.slots[this.id];
  }
  get orange() {
    return this.current === 'avarice';
  }
  get blue() {
    return this.current === 'hope';
  }
  get red() {
    return this.current === 'rage';
  }
  get yellow() {
    return this.current === 'fear';
  }
  get converted() {
    return this.current !== 'will';
  }
  groupFor(slot) {
    return { fear: 3, rage: 4, hope: 5, avarice: 6 }[this.slots[slot]] ?? slot;
  }
  powerFor(slot, choice) {
    return [6, 0, 12, 18, 24, 30, 36][this.groupFor(slot)] + choice;
  }
  modelFor(slot) {
    const group = this.groupFor(slot);
    if (group === 6) return 8;
    if (slot === 2 && group === 5) return 6;
    if (slot === 2 && group === 3) return 7;
    return group;
  }
  get modelId() {
    return this.modelFor(this.id);
  }
  secondsLeft(indices) {
    const drain = indices.reduce((sum, i) => sum + 1 / runtime[i], 0);
    return Math.floor(this.left / (100 * drain));
  }
  get canTransform() {
    return this.target !== this.current && this.available(this.target);
  }
  get purifying() {
    return this.red ? this.target === 'hope' : this.yellow && this.target === 'will';
  }
  get resisting() {
    return this.purifying || (this.id === 1 && !this.converted && this.path === 'resist');
  }
  get requiresOath() {
    return this.resisting || this.target !== this.current;
  }
  get lampId() {
    if (this.target === 'avarice') return 6;
    if (this.target === 'hope') return this.id === 2 ? 5 : 4;
    if (this.target === 'rage') return 3;
    if (this.target === 'fear') return 1;
    if (this.resisting || (this.id === 1 && this.unlocked.has('fear'))) return 0;
    return this.id;
  }
  get altered() {
    if (this.target === 'avarice') return 'avarice';
    if (this.target === 'hope') return 'hope';
    if (this.target === 'rage') return 'rage';
    if (this.target === 'fear') return 'sinestro';
    return this.id === 1 && !this.resisting && this.cycles >= 2;
  }
  available(key) {
    // A Blue ring can transfer to any unlocked Corps, including Green.
    if (this.blue) return this.unlocked.has(key);
    if (this.red)
      return (
        key === 'hope' ||
        key === 'rage' ||
        (this.cleansed?.[this.id] === true && this.unlocked.has(key))
      );
    if (this.id === 1 && this.path === 'resist') return key === 'will';
    return this.unlocked.has(key) || (key === 'fear' && this.id === 1 && this.path === 'pledge');
  }
  choose(key) {
    if (this.docked || !this.available(key)) return false;
    this.target = key;
    this.count = 0;
    this.oath.setVersion(this.altered);
    this.oath.highlight(0, false);
    this.oath.label.textContent = 'Connect the ring, then speak the oath.';
    return true;
  }
  chooseFear(yes) {
    if (
      this.unlocked.has('fear') ||
      this.id !== 1 ||
      this.path !== 'will' ||
      this.converted ||
      this.stain < 1
    )
      return;
    this.path = yes ? 'pledge' : 'resist';
    this.choose(yes ? 'fear' : 'will');
    this.save();
  }
  get corruption() {
    return this.yellow ? 1 : this.converted ? 0 : this.id === 1 ? this.stain : 0;
  }
  select(id) {
    if (this.id === id) return;
    this.breakStreak();
    this.save();
    this.id = id;
    this.choose(id === 1 && this.path === 'pledge' && !this.converted ? 'fear' : this.current);
  }
  paint() {
    const n = this.left >= 100 ? Math.ceil(this.left) : Math.min(99, Math.ceil(this.left));
    if (this.shown === n) return;
    this.shown = n;
    document.querySelector('#dock-meter').textContent = n + '%';
    document.querySelector('#depleted').hidden = !this.locked;
    document.querySelector('#depleted strong').textContent = n
      ? 'Finish charging'
      : 'Ring charge depleted';
    document.querySelector('output').textContent = n + '%';
    document.querySelector('#bar div').style.width = Math.min(n, 100) + '%';
    document.body.classList.toggle('overcharged', n > 100);
    document.querySelector('#stage-charge').textContent = n + '%';

    document.body.classList.toggle('depleted', this.locked);
    document.body.classList.toggle('low', n <= 15 && !this.locked);
  }
  use(i, ms) {
    if (this.locked || this.docked || ms <= 0) return;
    this.breakStreak();
    if (this.left >= 100) this.oath.label.textContent = 'Connect the ring, then speak the oath.';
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
    this.oath.setVersion(this.altered);
    this.fraction = this.count / this.oath.tokens.length;
    this.oath.show(this.count);
  }
  quickCharge(transfer = false) {
    if ((transfer ? !this.canTransform : this.requiresOath) || this.manual || this.station.returnAt)
      return;
    this.transferring = transfer;
    this.docked = true;
    this.manual = true;
    this.fraction = 0;
    this.oath.stop(transfer ? 'Transforming…' : 'Charging without the oath…');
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
    if (this.docked) this.breakStreak();
    sound.stopCharging();
    cancelAnimationFrame(this.animation);
    this.manual = false;
    this.transferring = false;
    this.docked = false;
    this.oath.stop();
    this.oath.setVersion(this.altered);
    this.oath.button.hidden = true;
    this.oath.label.textContent = this.count
      ? 'Reconnect to continue the oath.'
      : 'Connect the ring, then speak the oath.';
    this.oath.highlight(this.count, false);
  }
}
