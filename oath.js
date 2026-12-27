import { audioContext, initialAccess } from './access.js?v=16';
// The recognizer is downloaded on demand. Only the local worker sees samples.
const original = [
  'In the brightest day, in the blackest night,',
  'No evil shall escape my sight,',
  'Let those who worship evil’s might,',
  'Beware my power, Green Lantern’s light!',
];
const corrupted = [
  'In brightest day, in darkest night,',
  "I'll embrace my fear. I'll do what's right.",
  'I choose this ring. I choose this fight,',
  "in service to this lantern's light.",
];
// Atrocitus, Green Lantern vol. 4 #32
const rage = [
  'With blood and rage of crimson red,',
  'Ripped from a corpse so freshly dead,',
  'Together with our hellish hate,',
  "We'll burn you all, that is your fate!",
];
const avarice = ["What's mine is mine and mine and mine,", "And mine and mine and mine!", "Not yours!"];
const hope = [
  'In fearful day, in raging night,',
  'With strong hearts full, our souls ignite.',
  'When all seems lost in the War of Light,',
  'Look to the stars, for hope burns bright!',
];
const sinestro = [
  'In blackest day, in brightest night,',
  'Beware your fears made into light.',
  "Let those who try to stop what's right,",
  "Burn like his power—Sinestro's might!",
];
const normalize = (text) =>
  text
    .toLowerCase()
    .replace(/[—\s]+/g, ' ')
    .replace(/\bsin (?:es tro|est row|extra|is true|a stroke|nest rose|estro)\b/g, 'sinestro')
    .replace(/[’']/g, '')
    .replace(/\bwe will\b/g, 'well')
    .replace(/\bi will\b/g, 'ill')
    .replace(/\bwhat is\b/g, 'whats')
    .replace(/[^a-z ]/g, '')
    .trim()
    .split(/ +/)
    .map(
      (w) =>
        ({
          sinestros: 'sinestro',
          evils: 'evil',
          lanterns: 'lantern',
          site: 'sight',
          lite: 'light',
        })[w] || w,
    );
const dockWords = [
  'pause charging',
  'pause oath',
  'disconnect',
  'remove ring',
  'back to ring',
  'cancel purification',
  'green battery',
  'red battery',
  'blue battery',
  'yellow battery',
  'orange battery',
  'quick charge',
  'mute sound',
  'enable sound',
  'stop camera',
  'scroll up',
  'scroll down',
  'voice commands off',
];
const standardWords = normalize(original.join(' '));
// Vosk partial results replace the current utterance. Only final results
// advance its starting cursor, so repeating "in the" cannot count twice.
export function follow(cursor, text, words = standardWords) {
  const heard = normalize(text);
  for (let i = 0; i < heard.length && cursor < words.length; i++) {
    const token = heard[i];
    if (token === words[cursor]) cursor++;
    else if (
      words[cursor + 1] === token &&
      ((words[cursor] === 'sinestro' && token === 'might') ||
        ['the', 'in', 'my', 'who', 'shall'].includes(words[cursor]) ||
        (heard[i + 1] === words[cursor + 2] && cursor + 2 < words.length))
    ) {
      cursor += 2;
    }
  }
  return cursor;
}
let pending;
export function loadModel() {
  if (!pending)
    pending = (async () => {
      await import('./speech/vosk.js');
      if (!window.Vosk) throw new Error('No recognizer');
      const url = new URL('./speech/en.tar.gz', import.meta.url).href;
      return window.Vosk.createModel(url, -1);
    })().catch((err) => {
      pending = null;
      throw err;
    });
  return pending;
}
export class Oath {
  constructor(change, listening = () => {}) {
    this.listening = listening;
    this.change = change;
    this.epoch = 0;
    this.count = 0;
    this.box = document.querySelector('#oath');
    this.button = document.querySelector('#recite');
    this.label = document.querySelector('#oath-note');
    this.button.onclick = () => (this.active ? this.stop() : this.start());
    this.setVersion(false);
  }
  setVersion(changed) {
    if (this.changed === changed) return;
    if (this.active) this.stop();
    // Keep speech and the new text in sync while the previous lines dissolve.
    const quote = this.box.querySelector('blockquote');
    this.clearTransition();
    const transition =
      changed && this.changed === false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (transition) {
      const ghost = document.createElement('div');
      ghost.className = 'old-oath';
      ghost.setAttribute('aria-hidden', 'true');
      for (const line of quote.children) {
        const copy = document.createElement('p');
        copy.textContent = line.textContent;
        ghost.append(copy);
      }
      this.box.append(ghost);
      this.ghost = ghost;
      ghost.style.top = quote.offsetTop + 'px';
      ghost.style.left = quote.offsetLeft + 'px';
      ghost.style.width = quote.offsetWidth + 'px';
    }
    this.changed = changed;
    const lines = changed === 'avarice' ? avarice :
      changed === 'hope'
        ? hope
        : changed === 'rage'
          ? rage
          : changed === 'sinestro'
            ? sinestro
            : changed
              ? corrupted
              : original;
    this.words = normalize(lines.join(' '));
    // Retain contractions in the decoder vocabulary. The cursor compares
    // canonical forms, while the displayed oath keeps its punctuation.
    // The local dictionary has no proper noun for Sinestro. Include phonetic alternatives.
    this.grammar = changed === 'avarice'
      ? JSON.stringify(["what's mine is mine and mine and mine and mine and mine and mine not yours", "what is mine", "[unk]"]) :
      changed === 'hope'
        ? JSON.stringify([this.words.join(' '), '[unk]'])
        : changed === 'rage'
          ? JSON.stringify([
              "with blood and rage of crimson red ripped from a corpse so freshly dead together with our hellish hate we'll burn you all that is your fate",
              'we will burn you all',
              '[unk]',
            ])
          : changed === 'sinestro'
            ? JSON.stringify([
                lines
                  .join(' ')
                  .toLowerCase()
                  .replace(/[,.!]/g, '')
                  .replace("—sinestro's", ' sin est row'),
                'what is right burn like his power sin extra might',
                'sin is true might',
                'sin nest rose might',
                '[unk]',
              ])
            : changed
              ? JSON.stringify([
                  lines.join(' ').toLowerCase().replace(/[,.]/g, ''),
                  'i will embrace my fear i will do what is right lantern light',
                  '[unk]',
                ])
              : JSON.stringify([this.words.join(' '), "green lantern's light", '[unk]']);
    this.count = 0;
    quote.replaceChildren();
    this.tokens = [];
    for (const line of lines) {
      const p = document.createElement('p');
      for (const word of line.split(/ |(?<=—)/)) {
        const span = document.createElement('span');
        span.textContent = word;
        this.tokens.push(span);
        p.append(span, word.endsWith('—') ? '' : ' ');
      }
      quote.append(p, ' ');
    }
    if (transition) {
      quote.classList.add('oath-arrival');
      this.revealTimer = setTimeout(() => this.clearTransition(), 1960);
    }
  }
  clearTransition() {
    clearTimeout(this.revealTimer);
    this.ghost?.remove();
    this.ghost = null;
    this.box.querySelector('blockquote').classList.remove('oath-arrival');
  }
  prepare() {
    if (!this.warming)
      this.warming = loadModel().catch(() => {
        this.warming = null;
      });
  }
  highlight(count, next = true) {
    this.count = count;
    this.tokens.forEach((el, i) => {
      el.className = i < count ? 'said' : next && i === count ? 'next-word' : '';
    });
  }
  show(count) {
    this.clearTransition();
    this.highlight(count);
    this.button.hidden = false;
    this.stop();
    if (!document.hidden) this.start();
  }
  stop(message) {
    ++this.epoch;
    const wasActive = this.active;
    this.active = false;
    if (wasActive) this.listening();
    clearTimeout(this.timeout);
    clearTimeout(this.silence);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.input?.disconnect();
    this.pump?.disconnect();
    if (this.pump?.port) this.pump.port.close();
    this.rec?.remove();

    this.stream = this.pump = this.input = this.rec = this.ctx = null;
    this.button.textContent = this.count ? 'Continue oath' : 'Start oath';
    this.button.setAttribute('aria-pressed', 'false');
    this.label.textContent = message || 'Mic paused · Speak the oath to recharge';
  }
  async start() {
    const id = ++this.epoch;
    this.active = true;
    this.listening();
    this.button.textContent = 'Cancel';
    this.button.setAttribute('aria-pressed', 'true');
    this.label.textContent = 'Preparing voice recognition…';
    this.timeout = setTimeout(
      () => this.stop('Loading timed out. Check your connection and retry.'),
      75000,
    );
    try {
      const ctx = (this.ctx = audioContext());
      const [model] = await Promise.all([loadModel(), initialAccess, ctx.resume()]);
      if (this.epoch !== id) return;
      this.label.textContent = 'Allow microphone access to begin.';
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (this.epoch !== id) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (id === this.epoch) this.stop('Mic disconnected. Reconnect and continue.');
      };
      const input = (this.input = ctx.createMediaStreamSource(stream));
      const rec = (this.rec = new model.KaldiRecognizer(
        ctx.sampleRate,
        JSON.stringify([...JSON.parse(this.grammar), ...dockWords]),
      ));
      let base = this.count;
      const timeout = () => {
        clearTimeout(this.silence);
        this.silence = setTimeout(
          () => this.stop('Mic paused. Continue from the highlighted word.'),
          35000,
        );
      };
      const progress = (text, final) => {
        if (id !== this.epoch) return;
        const phrase = text.replace(/\[unk\]/g, '').trim();
        if (dockWords.includes(phrase)) {
          if (final) this.onCommand?.(phrase);
          return;
        }
        const n = follow(base, text, this.words);
        if (n > this.count) {
          this.count = n;
          timeout();
          this.tokens.forEach(
            (el, i) => (el.className = i < n ? 'said' : i === n ? 'next-word' : ''),
          );
          this.change(n, n / this.words.length);
          if (n === this.words.length) {
            this.stop('Oath complete · Ring fully charged');
            this.button.hidden = true;
            return;
          }
        }
        if (final) {
          base = this.count;
          if (text)
            this.label.textContent =
              'Listening · Continue from “' + this.tokens[base].textContent + '”';
        }
      };
      rec.on('partialresult', (e) => progress(e.result.partial || '', false));
      rec.on('result', (e) => progress(e.result.text || '', true));
      rec.on('error', () => {
        if (id === this.epoch) this.stop('Recognition stopped. Try again.');
      });
      const send = (data) => {
        if (id === this.epoch) rec.acceptWaveformFloat(data, ctx.sampleRate);
      };
      await capture(this, ctx, input, send, id);
      if (this.epoch !== id) return;
      clearTimeout(this.timeout);
      timeout();
      this.label.textContent = 'Listening · Speak the oath';
      this.button.textContent = 'Pause mic';
    } catch (err) {
      if (id !== this.epoch) return;
      this.stop(
        err?.name === 'NotAllowedError'
          ? 'Allow microphone access in your browser, then retry.'
          : err?.name === 'NotFoundError'
            ? 'No microphone found. Connect one and retry.'
            : 'Voice recognition unavailable. Retry in an up-to-date browser.',
      );
    }
  }
}

// Reuse one worklet per audio context for the oath and voice commands.
// A blob keeps the worklet available inside offline Android WebView.
const modules = new WeakMap();
export async function capture(owner, ctx, input, send, id) {
  if (ctx.audioWorklet && !modules.has(ctx)) {
    const url = URL.createObjectURL(
      new Blob(
        [
          "// Batch short mono input frames. The output stays silent.\nclass OathInput extends AudioWorkletProcessor {\n  constructor() {\n    super();\n    this.samples = new Float32Array(2048);\n    this.offset = 0;\n  }\n  process(inputs) {\n    const channel = inputs[0]?.[0];\n    if (channel)\n      for (const value of channel) {\n        this.samples[this.offset++] = value;\n        if (this.offset === this.samples.length) {\n          this.port.postMessage(this.samples, [this.samples.buffer]);\n          this.samples = new Float32Array(2048);\n          this.offset = 0;\n        }\n      }\n    return true;\n  }\n}\nregisterProcessor('oath-input', OathInput);\n",
        ],
        { type: 'text/javascript' },
      ),
    );
    modules.set(
      ctx,
      ctx.audioWorklet
        .addModule(url)
        .then(
          () => true,
          () => false,
        )
        .finally(() => URL.revokeObjectURL(url)),
    );
  }
  const ready = await modules.get(ctx);
  if (id !== owner.epoch) return;
  if (ready) {
    owner.pump = new AudioWorkletNode(ctx, 'oath-input', { outputChannelCount: [1] });
    owner.pump.port.onmessage = (e) => send(e.data);
  } else {
    owner.pump = ctx.createScriptProcessor(2048, 1, 1);
    owner.pump.onaudioprocess = (e) => send(e.inputBuffer.getChannelData(0));
  }
  input.connect(owner.pump).connect(ctx.destination);
}
