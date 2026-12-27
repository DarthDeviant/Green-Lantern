import { loadModel, capture } from './oath.js?v=32';
import { audioContext, initialAccess } from './access.js?v=16';
import { speaking, unlock } from './sound.js?v=32';

// Keep the offline grammar and the visible guide together. The first phrase
// is also the stable action name for alternative pronunciations.
export const voiceGroups = [
  [
    'Ring AI',
    [
      'system status',
      'identify yourself',
      'ring status',
      'status report',
      'what ring am i wearing',
    ],
    ['time remaining', 'how long do i have', 'how much time is left'],
    ['what should i do', 'give me advice', 'recommend a construct'],
    ['which construct', 'what am i holding'],
    ['list lanterns', 'what lanterns do i have'],
  ],
  [
    'Dual wield',
    ['dual wield', 'dual rings', 'two rings', 'second ring on'],
    ['single ring', 'second ring off'],
    ['switch second ring', 'other ring'],
    ['next second construct', 'next power'],
    ['hold second', 'hold second construct'],
    ['release second', 'throw second'],
    ['release both', 'throw both'],
    ...['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ['second construct ' + n]),
  ],
  [
    'Navigation',
    ['voice guide', 'voice commands', 'show commands'],
    ['help', 'how it works'],
    ['gesture guide'],
    ['scroll down'],
    ['scroll up'],
    ['go home', 'go to top'],
    ['show constructs'],
    ['show lantern', 'show charger'],
    ['back to ring'],
    ['close', 'done', 'go back', 'got it'],
    ['full screen', 'fullscreen', 'enter full screen'],
    ['exit full screen', 'exit fullscreen'],
  ],
  [
    'Rings & modes',
    ['hal jordan', 'select hal', 'green ring'],
    ['guy gardner', 'select guy', 'guy gardener'],
    ['twenty eleven', 'legacy ring'],
    ['yellow ring', 'sinestro', 'sin extra'],
    ['switch ring', 'next ring'],
    ['inspect ring', 'view model', 'show model', 'three d model'],
    ['try demo', 'start demo'],
    ['exit demo'],
    ['activate ring', 'start camera'],
    ['stop camera', 'cancel camera'],
  ],
  [
    'Constructs',
    ['next', 'next construct'],
    ['previous', 'previous construct'],
    ['surprise me'],
    ['hold construct', 'hold it', 'project'],
    ['release', 'dismiss', 'drop it', 'throw', 'launch', 'let go'],
    ['constructs on'],
    ['constructs off'],
    ['aim left'],
    ['aim right'],
    ['aim up'],
    ['aim down'],
    ['center ring', 'centre ring'],
    ['wear helmet'],
    ['grab tool', 'grab it'],
    ['smash'],
    ['repair'],
  ],
  [
    '3D model',
    ['rotate left', 'turn left'],
    ['rotate right', 'turn right'],
    ['rotate up', 'tilt up'],
    ['rotate down', 'tilt down'],
    ['front view', 'reset view'],
    ['side view'],
    ['back view', 'rear view'],
    ['zoom in'],
    ['zoom out'],
    ['save model', 'download model'],
  ],
  [
    'Charging',
    [
      'charge',
      'battery',
      'status',
      'how much power',
      'report power levels',
      'what is my charge',
      "what's my charge",
      'what is my current charge',
      "what's my current charge",
    ],
    ['charge ring', 'charge my ring', 'recharge ring', 'connect ring', 'dock ring'],
    ['quick charge', 'charge now'],
    ['transform now', 'transform without oath', 'transform without the oath'],
    ['disconnect', 'remove ring', 'undock'],
    ['start oath', 'continue oath', 'resume oath', 'resume charging'],
    ['pause oath', 'pause charging', 'pause microphone'],
    ['purify ring', 'restore guy', 'restore hal'],
    ['green lantern', 'green battery', 'hal lantern', "hal's lantern"],
    ['orange lantern', 'orange battery'],
    ['orange ring'],
    ['blue lantern', 'blue battery', 'hope lantern'],
    ['yellow lantern', 'yellow battery', 'sinestro lantern'],
    ['red lantern', 'red battery'],
    ['red ring', 'rage ring'],
    ['blue ring', 'hope ring'],
    ['cancel purification', 'cancel transfer'],
    ['yes'],
    ['no'],
  ],
  [
    'Settings',
    ['open settings', 'settings', 'graphics'],
    ['close settings'],
    ['fidelity', 'high quality'],
    ['optimized', 'optimized graphics', 'fast mode', 'optimised'],
    ['mute sound', 'sound off'],
    ['enable sound', 'sound on', 'unmute'],
    ['pause commands'],
    ['resume commands'],
    ['voice commands off'],
  ],
  [
    'Ring fit',
    ['ring fit', 'adjust ring', 'open ring fit'],
    ['index finger'],
    ['middle finger'],
    ['ring finger'],
    ['little finger', 'pinky finger'],
    ['bigger ring', 'size up', 'larger ring'],
    ['smaller ring', 'size down'],
    ['position up', 'move up'],
    ['position down', 'move down'],
    ['reset fit'],
    ['close fit'],
  ],
  [
    'Megaphone',
    ['volume up', 'louder'],
    ['volume down', 'quieter'],
    ['mic on', 'microphone on'],
    ['mic off', 'microphone off'],
  ],
];
export const slots = ['one', 'two', 'three', 'four', 'five', 'six'].map((n) => 'construct ' + n);
const phrases = new Map();
for (const [, ...entries] of voiceGroups)
  for (const group of entries) for (const word of group) phrases.set(word, group[0]);
export function commandName(input) {
  const s = input.toLowerCase().replace(/\s+/g, ' ').trim();
  if (phrases.has(s)) return phrases.get(s);
  const bare = s.replace(/^(?:ring |make |summon |select )+/, '');
  return phrases.get(bare) || bare;
}
const actions = [
  ...phrases.keys(),
  ...slots,
  'construct seven',
  'ring',
  'make',
  'summon',
  'select',
  'ring yes',
  'ring no',
  'ring release',
  'ring what is my charge',
  'ring volume up',
  'ring volume down',
  'ring mic off',
  'ring finger',
  'sword',
  'car',
  'jet',
  'jets',
  'mittens',
  'gloves',
  'finger',
  'glove',
  'mitts',
  'orb',
  'wall',
  'blades',
  'axe',
  'star',
  'snake',
  'sickle',
  'dove',
  'heart',
  'lotus',
  'tree',
  'light house',
  'battle ax',
  '[unk]',
];
export class Commands {
  constructor(names, command, feedback) {
    this.command = command;
    this.feedback = feedback;
    this.grammar = JSON.stringify([...new Set([...names.map((s) => s.toLowerCase()), ...actions])]);
    this.epoch = 0;
  }
  stop(message = '') {
    this.epoch++;
    this.enabled = false;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.input?.disconnect();
    this.pump?.disconnect();
    this.pump?.port?.close();
    this.rec?.remove();
    this.stream = this.input = this.pump = this.rec = null;
    this.feedback(false, message);
  }
  async start() {
    if (this.enabled) return;
    this.enabled = true;
    const id = ++this.epoch,
      valid = () => id === this.epoch;
    this.feedback(true, 'Preparing offline commands…');
    this.timer = setTimeout(() => this.stop('Voice setup timed out. Try again.'), 75000);
    try {
      unlock();
      const ctx = audioContext();
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone unavailable');
      const [model] = await Promise.all([loadModel(), initialAccess]);
      if (!valid()) return;
      if (ctx.state !== 'running') {
        clearTimeout(this.timer);
        this.feedback(true, 'Tap anywhere to start voice commands');
        await ctx.resume();
      }
      if (!valid()) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
      if (!valid()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (valid()) this.stop('Microphone disconnected');
      };
      const rec = (this.rec = new model.KaldiRecognizer(ctx.sampleRate, this.grammar));
      rec.on('result', (e) => {
        if (!valid() || speaking()) return;
        const text = e.result.text
          .toLowerCase()
          .replace(/\[unk\]/g, '')
          .trim();
        if (text) this.command(text);
      });
      rec.on('error', () => {
        if (valid()) this.stop('Voice unavailable. Try again.');
      });
      const input = (this.input = ctx.createMediaStreamSource(stream));
      await capture(
        this,
        ctx,
        input,
        (a) => {
          if (valid() && !speaking()) rec.acceptWaveformFloat(a, ctx.sampleRate);
        },
        id,
      );
      if (!valid()) return;
      clearTimeout(this.timer);
      this.feedback(true, 'Listening · Say “Voice guide” for all commands');
    } catch (e) {
      if (valid())
        this.stop(
          e.name === 'NotAllowedError'
            ? 'Allow microphone access for voice commands'
            : 'Voice unavailable. Try again.',
        );
    }
  }
}
