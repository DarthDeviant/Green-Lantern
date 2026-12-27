import { audioContext } from './access.js?v=16';

// The two short transients come from the supplied tool-forming sequence.
// A continuous low, beating resonance bridges any length of hold.
import { calls } from './calls.js';
let pendingReport,
  pan,
  speechEnd = 0,
  distortion = 0;
let ac,
  master,
  active,
  charging,
  clips = {},
  muted = false;
try {
  muted = localStorage.getItem('lantern-muted') === 'yes';
} catch {}
export function isMuted() {
  return muted;
}
export function unlock() {
  if (muted) return;
  try {
    if (!ac || ac.state === 'closed') {
      ac = audioContext();
      active = charging = null;
      master = ac.createGain();
      master.gain.value = 0.68;
      pan = ac.createStereoPanner();
      pan.connect(ac.destination);
      master.connect(pan);
      for (const name of [
        'dock',
        'undock',
        'charge',
        'snap',
        'depleted',
        'console',
        'afraid',
        'heartbeat',
      ]) {
        fetch('./assets/' + name + '.wav')
          .then((r) => r.arrayBuffer())
          .then((bytes) => ac.decodeAudioData(bytes))
          .then((b) => {
            clips[name] = b;
            if (name === waiting && !muted) playWarning();
            if (name === 'console' && pendingReport) {
              const args = pendingReport;
              pendingReport = null;
              report(...args);
            }
            // A first tap may have started the hum before decoding finished.
            if (name === 'dock' && charging) sample(name, charging.bus, 1, 0.84, charging.start);
            if (active) {
              if (name === 'charge') sample(name, active.bus, active.rate, 0.79, active.start);
              else if (name === 'snap')
                sample(name, active.bus, active.snapRate, 0.38, active.seal);
            }
          })
          .catch(() => {}); // Resonance still works if samples are unavailable.
      }
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch {
    ac = null;
  }
}
export function toggleSound() {
  muted = !muted;
  try {
    localStorage.setItem('lantern-muted', muted ? 'yes' : 'no');
  } catch {}
  if (muted) { release(false); stopReply(); }
  else unlock();
  if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.68, ac.currentTime, 0.018);
  if (!muted) wake();
}
function sample(name, bus, rate, level, start) {
  const b = clips[name];
  if (!b) return;
  const offset = Math.max(0, ac.currentTime - start) * rate;
  if (offset >= b.duration) return;
  const clip = ac.createBufferSource(),
    mix = ac.createGain();
  clip.buffer = b;
  clip.playbackRate.value = rate;
  mix.gain.value = level;
  clip.connect(mix).connect(bus);
  clip.start(Math.max(ac.currentTime, start), offset);
}
function resonance(bus, start, from, to, volume, decay) {
  const osc = ac.createOscillator(),
    amp = ac.createGain();
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + decay * 0.78);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(volume, start + Math.min(0.038, decay / 3));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  osc.connect(amp).connect(bus);
  osc.start(start);
  osc.stop(start + decay);
}
export function wake() {
  if (!ac || muted) return;
  resonance(master, ac.currentTime, 75, 40, 0.15, 0.46);
  resonance(master, ac.currentTime, 157, 144, 0.064, 0.35);
  sample('snap', master, 0.67, 0.22, ac.currentTime);
}
const speeds = [0.93, 1.06, 0.97, 1.1, 0.89, 0.95];
export const formationTime = (choice) => 1610 / speeds[choice % 6];
export function energize(choice) {
  choice %= 6;
  release(false);
  if (!ac || muted) return;
  const start = ac.currentTime,
    bus = ac.createGain(),
    rate = speeds[choice];
  bus.connect(master);
  const sources = [];
  active = {
    start,
    bus,
    rate,
    sources,
    snapRate: [0.49, 1.08, 0.72, 1.22, 0.96, 0.57][choice],
    seal: start + 1.61 / rate,
  };
  sample('charge', bus, rate, 0.79, start);
  const { seal, snapRate } = active;
  sample('snap', bus, snapRate, 0.38, seal);
  resonance(bus, seal, choice === 2 ? 99 : 74, 33, 0.17, 0.63);
  for (const [base, level] of [
    [36, 0.063],
    [71, 0.044],
    [73, 0.027],
    [146, 0.023],
    [149, 0.018],
    [292, 0.006],
  ]) {
    const osc = ac.createOscillator(),
      amp = ac.createGain();
    osc.frequency.value = base * rate;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, seal);
    osc.connect(amp).connect(bus);
    osc.start(start);
    sources.push(osc);
  }
}
export function release(tail = true) {
  if (!active) return;
  const { bus, sources, rate, start } = active;
  active = null;
  const t = ac.currentTime;
  bus.gain.setTargetAtTime(0, t, 0.047);
  for (const osc of sources) osc.stop(t + 0.29);
  if (tail && !muted && t - start > 0.18) {
    resonance(master, t, 143 * rate, 37, 0.095, 0.4);
    sample('snap', master, 0.38, 0.18, t);
  }
}

export function depleted() {
  if (!ac || muted) return;
  const t = ac.currentTime;
  resonance(master, t, 180, 72, 0.22, 0.32);
  if (clips.depleted) sample('depleted', master, 1, 1, t + 0.14);
  else if (window.speechSynthesis) {
    const alert = new SpeechSynthesisUtterance('Ring charge depleted');
    alert.pitch = 0.6;
    alert.rate = 0.9;
    alert.lang = 'en-US';
    speechSynthesis.speak(alert);
  }
}
// The lantern has its own bus. Releasing a construct must never silence a
// recharge, and swapping from speech to the button keeps the same drone.
export function startCharging(fraction, manual) {
  unlock();
  if (!ac || muted) return;
  if (!charging) {
    const start = ac.currentTime;
    const bus = ac.createGain();
    const hum = ac.createGain();
    hum.gain.value = 0;
    hum.connect(bus).connect(master);
    // Beating overtones keep the 52 Hz lantern audible on phone speakers.
    const tones = [
      [52, 0.14],
      [104, 0.094],
      [151, 0.057],
      [208, 0.077],
      [211, 0.037],
      [313, 0.046],
      [419, 0.033],
      [628, 0.019],
      [841, 0.009],
    ].map(([hz, level]) => {
      const osc = ac.createOscillator(),
        gain = ac.createGain();
      osc.frequency.value = hz;
      gain.gain.value = level;
      osc.connect(gain).connect(hum);
      osc.start(start);
      return osc;
    });
    charging = { start, bus, hum, tones };
    sample('dock', bus, 1, 0.84, start);
    resonance(bus, start, 370, 104, 0.104, 0.52);
  }
  charging.manual = manual;
  chargeProgress(fraction);
}
export function chargeProgress(fraction) {
  if (!charging) return;
  const { hum, tones, manual } = charging;
  const t = ac.currentTime;
  // Leave room for speech while the microphone is open.
  hum.gain.setTargetAtTime((manual ? 0.82 : 0.48) * (0.78 + 0.42 * fraction), t, 0.1);
  for (const osc of tones)
    osc.detune.setTargetAtTime(
      fraction * 210 - distortion * 440 + distortion * 95 * Math.sin(t * 17),
      t,
      0.12,
    );
}
export function stopCharging() {
  if (!charging) return;
  const { bus, tones } = charging;
  charging = null;
  const t = ac.currentTime;
  bus.gain.setTargetAtTime(0, t, 0.027);
  for (const osc of tones) osc.stop(t + 0.17);
}
export function recharged() {
  stopCharging();
  if (!ac || muted || document.hidden) return;
  const t = ac.currentTime;
  sample('undock', master, 1, 0.95, t);
  // A short electrical sweep and a ringing tail also work without the WAV.
  resonance(master, t, 136, 61, 0.18, 0.8);
  resonance(master, t + 0.12, 320, 830, 0.095, 0.53);
  for (const [i, hz] of [416, 624, 832].entries())
    resonance(master, t + 0.24 + 0.075 * i, hz * 0.974, hz, 0.095, 1.36);
}
export function impact(repair) {
  if (!ac || muted) return;
  const t = ac.currentTime;
  if (repair) {
    resonance(master, t, 180, 680, 0.13, 0.5);
    sample('snap', master, 1.7, 0.28, t + 0.25);
  } else {
    resonance(master, t, 145, 28, 0.35, 0.5);
    sample('snap', master, 0.57, 0.84, t);
  }
}

export function spatial(x, stain) {
  if (!ac) return;
  distortion = stain;
  pan.pan.setTargetAtTime(Math.max(-0.78, Math.min(0.78, (x - 0.5) * 1.6)), ac.currentTime, 0.08);
}
export function cue(type, x = 0.5) {
  if (!ac || muted) return;
  const t = ac.currentTime,
    b = ac.createStereoPanner();
  b.pan.value = Math.min(1, Math.max(-1, x * 2 - 1));
  b.connect(master);
  const flight = type === 'wind';
  if (flight || type === 'fear') {
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const a = s.buffer.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    f.type = 'bandpass';
    f.frequency.value = flight ? 300 : 2500;
    f.frequency.exponentialRampToValueAtTime(flight ? 1300 : 600, t + 1.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.29, t + 0.44);
    g.gain.linearRampToValueAtTime(0, t + 1.9);
    s.connect(f).connect(g).connect(b);
    s.start();
    return;
  }
  const hit = type === 'hit';
  resonance(b, t, hit ? 185 : 960, hit ? 38 : 65, 0.23, 0.31);
  resonance(b, t, hit ? 330 : 1540, hit ? 67 : 178, 0.085, 0.23);
  sample('snap', b, hit ? 0.51 : 1.4, 0.25, t);
}
let warning,
  waiting = false;
export function stopWarning() {
  waiting = false;
  warning?.stop();
  if (warning) speechEnd = 0;
  warning = null;
}
export function warn(rage = false) {
  unlock();
  if (!ac || muted) return;
  if (rage) {
    waiting = 'heartbeat';
    if (clips.heartbeat) playWarning();
    return;
  }
  cue('fear');
  const t = ac.currentTime;
  resonance(master, t, 89, 32, 0.27, 2.7);
  waiting = 'afraid';
  if (clips.afraid) playWarning();
}
function playWarning() {
  const key = waiting;
  waiting = false;
  const t = ac.currentTime;
  warning = ac.createBufferSource();
  warning.buffer = clips[key];
  warning.connect(master);
  warning.start(t + 0.12);
  if (key === 'afraid') speechEnd = t + 3.28;
}
// Keep replies on-device. The same speaking gate also suppresses command echo.
let reply;
export function stopReply(){
  if(!reply)return;
  reply=null;
  window.speechSynthesis?.cancel();
}
export function answer(text) {
  const engine=window.speechSynthesis;
  if(muted || !engine || !window.SpeechSynthesisUtterance)return;
  const voice=engine.getVoices().find(v=>v.localService && /^en(-|_)/i.test(v.lang));
  if(!voice)return;
  stopReply();
  const line=reply=new SpeechSynthesisUtterance(text);
  line.voice=voice; line.rate=1.02; line.pitch=.84;
  line.onend=line.onerror=()=>{if(reply===line)reply=null;};
  engine.speak(line);
  setTimeout(()=>{if(reply===line)stopReply();},15000);
}
export function speaking() {
  return !!reply || (!!ac && ac.currentTime < speechEnd);
}
export function report(key, percent) {
  if (!ac || muted) return;
  if (!clips.console) {
    pendingReport = [key, percent];
    return;
  }
  if (speaking() && key !== 'level') return;
  const n = Math.max(0, Math.min(100, Math.ceil(percent || 0)));
  const words =
    key === 'level'
      ? ['level', ...(n <= 20 || n % 10 === 0 ? [n] : [n - (n % 10), n % 10]), 'percent']
      : [key];
  let t = Math.max(ac.currentTime, speechEnd) + 0.02;
  const rate = key === 'fear' ? 0.76 : 0.96;
  for (const word of words) {
    const [offset, length] = calls[word];
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = clips.console;
    s.playbackRate.value = rate;
    g.gain.value = key === 'fear' ? 0.36 : 0.98;
    s.connect(g).connect(master);
    s.start(t, offset, length);
    if (key === 'fear') {
      cue('fear');
      const delay = ac.createDelay(),
        wet = ac.createGain();
      delay.delayTime.value = 0.13;
      wet.gain.value = 0.38;
      g.connect(delay).connect(wet).connect(master);
    }
    t += length / rate + 0.015;
  }
  speechEnd = t + 0.24;
}
