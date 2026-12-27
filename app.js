import { sampleFace, fitFace } from './face.js?v=16';
import { Station } from './charging.js?v=32';
import { activateAudio, initialAccess, video as videoConstraints } from './access.js?v=16';
import { Fracture } from './damage.js?v=32';
import { Battery } from './battery.js?v=32';
import { createTracker } from './detection.js?v=16';
import { HandFit, Snaps } from './fitting.js?v=32';
import { Offhand } from './dual.js?v=32';
import * as sound from './sound.js?v=32';
import { Coverage } from './coverage.js?v=22';
import { Interaction, wearable } from './interaction.js?v=23';
import { Megaphone } from './megaphone.js?v=23';
import { Commands, commandName, voiceGroups, slots } from './commands.js?v=32';
import { challenge, endChallenge, blast } from './fear.js?v=32';
import { Effects, cracks, Launch, weave, redFlare, throwable } from './effects.js?v=32';
const launch = new Launch(),
  effects = new Effects();
let voiceUntil = 0,
  lighting = '#42ff8a';
const action = new Interaction(),
  mic = new Megaphone();
const snaps = new Snaps(),
  coverage = new Coverage();
// The hidden vessel follows the regular blocks of six constructs.
const vesselIndex = 42;
const powerIndex = (i = choice) =>
  i === 6 ? vesselIndex : battery.powerFor(ringId,i);
const barrier = () => powerIndex() === 2 || powerIndex() === 6;
let noteUntil = 0;
const $ = (selector) => document.querySelector(selector);
let inView = true;
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
}).observe($('.stage'));
const stage = $('.stage'),
  video = $('video'),
  canvas = $('canvas'),
  ctx = canvas.getContext('2d');
const hint = $('.hint'),
  pitch = $('#pitch'),
  defaultPitch = pitch.textContent;
const sets = [
  ['Shield', 'Blade', 'Hammer', 'Lance', 'Band', 'Drill'],
  ['The Finger', 'Megaphone', 'Cube', 'Oven mitts', 'Claw', 'Muzzle'],
  ['Hot rod', 'Energy orb', 'Bridge', 'Twin blades', 'Brick wall', 'Twin jets'],
  ['Scythe', 'Trident', 'Throwing star', 'War axe', 'Morning star', 'Cobra'],
  ['Steel trap', 'Fire tornado', 'Wrecking ball', 'Bat wings', 'Buzz saw', 'Demon skull'],
  ['Peace dove', 'Healing heart', 'Guiding star', 'Lotus bloom', 'Lighthouse', 'Tree of life'],
  ['Crown', 'Treasure chest', 'Fire opal', 'Grappling hook', 'Coin storm', 'Golden key'],
];
let ringId = 0,
  guy = false,
  names = sets[0],
  projection;
const art = sets.flat().map((_, i) => {
  const img = new Image();
  img.src = './assets/power' + i + (i >= 24 ? '.png?v=32' : '.webp');
  return img;
});
const remembered = [0, 0, 0];

let choice = 0,
  enabled = true,
  powering = false,
  transitionAt = 0,
  transitionFrom = 0,
  direction = 1,
  mode = 'idle',
  full = false;

const damage = new Fracture(stage);
let usingTool = false;
let recoveredUntil = 0,
  waitForRelease = false;
const battery = new Battery(
  () => {
    holding = false;
    previewEnd = 0;
    panel(false);
    resetPower();
    snaps.reset();
  },
  (restored, healed, found) => {
    if (found) {
      syncBrand();
      station.tip.textContent = 'Orange lantern unlocked';
      blast(false, false, true, false, true);
      notice('MINE · Orange lantern unlocked');
    }
    if (restored) {
      syncBrand();
      selectVisuals();
      resetPower();
      damage.reset();
      blast(battery.yellow, battery.red, true, battery.blue, battery.orange);
    }
    recoveredUntil = performance.now() + 1800;
    waitForRelease = true;
    previewEnd = 0;
    holding = false;
    pitch.textContent = found ? 'Orange unlocked · Select Orange to claim it.' : healed ? 'Blue unlocked · Choose Blue again to wear the ring.' : defaultPitch;
  },
);
const dual = new Offhand(battery, sets, art, canvas);
const station = (battery.station = new Station(battery, () => {
  sound.stopReply(); dual.reset();
  previewEnd = 0;
  holding = false;
  waitForRelease = true;
  resetPower();
  snaps.reset();
}));
for (const b of document.querySelectorAll('.go-charge'))
  b.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    if (full) fullscreen(false);
    station.focus();
  };
$('#back-to-ring').onclick = () => {
  station.release();
  stage.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
  (mode === 'idle' ? $('#start') : mode === 'model' ? $('#return') : $('#exit')).focus({
    preventScroll: true,
  });
};
function blink() {
  return reduced.matches ? 0.7 : (0.5 + 0.5 * Math.cos(performance.now() * 0.007)) ** 2;
}
function setIcon(button, icon, title) {
  button.querySelector('use').setAttribute('href', '#' + icon);
  button.title = title;
  button.setAttribute('aria-label', title);
}
function reflectSound() {
  const on = !sound.isMuted();
  for (const button of [$('#audio'), $('#dock-audio')]) {
    button.setAttribute('aria-pressed', on);
    setIcon(button, on ? 'sound' : 'mute', on ? 'Mute sound' : 'Enable sound');
  }
}
reflectSound();
$('#dock-audio').onclick = $('#audio').onclick = () => {
  sound.toggleSound();
  battery.syncSound();
  if (sound.isMuted()) mic.reset();
  else activateAudio();
  if (powering && !sound.isMuted()) sound.energize(choice);
  reflectSound();
};
const graphics = $('#graphics'),
  quality = $('#quality');
let fidelity = false;
try {
  fidelity = localStorage.getItem('lantern-graphics') === 'fidelity';
} catch {}
if (fidelity) quality.querySelector('[value=fidelity]').checked = true;
function menu(open) {
  quality.hidden = !open;
  $('#gear').setAttribute('aria-expanded', open);
  if (open) {
    panel(false);
    quality.querySelector('input:checked').focus({ preventScroll: true });
  }
}
$('#gear').onclick = () => menu(quality.hidden);
for (const event of ['pointerdown', 'focusin'])
  document.addEventListener(event, (e) => {
    if (!quality.hidden && !graphics.contains(e.target)) menu(false);
  });
quality.onchange = (e) => {
  fidelity = e.target.value === 'fidelity';
  try {
    localStorage.setItem('lantern-graphics', e.target.value);
  } catch {}
  lastRender = -Infinity;
  lastView = '';
  getFrames();
};
const cards = names.map((name, i) => {
  const el = document.createElement('button');
  el.className = 'choice';
  el.setAttribute('aria-pressed', i === choice);
  el.innerHTML =
    '<span class="number" aria-hidden="true">' +
    (i + 1) +
    '</span><svg><use href="#tick"/></svg><span class="item"></span>' +
    name;
  el.querySelector('.item').style.background =
    'url(' + art[powerIndex(i)].src + ') center / contain no-repeat';
  el.onclick = () => select(i);
  $('.choices').append(el);
  return el;
});
const anomaly = document.createElement('button');
anomaly.className = 'anomaly';
anomaly.hidden = true;
anomaly.setAttribute('aria-label', 'Construct seven');
anomaly.innerHTML = '<span aria-hidden="true">7</span>';
anomaly.onclick = () => select(6);
$('.choices').append(anomaly);
let discovered = false,
  vesselArt;
function syncAnomaly() {
  anomaly.hidden =
    ringId !== 0 || battery.converted || (!discovered && !battery.unlocked.has('rage'));
  if (anomaly.hidden && choice === 6) choice = 0;
  if (!anomaly.hidden) {
    vesselArt ??= picture('vessel.webp');
    projection?.prepareVessel();
  }
  markChoice();
}
function markChoice() {
  anomaly.setAttribute('aria-pressed', choice === 6);
  cards.forEach((card, index) => card.setAttribute('aria-pressed', index === choice));
}
function switchRing(next) {
  if (next === ringId) {
    if (battery.resisting) station.focus();
    return;
  }
  if (dual.slot === next) dual.slot = ringId;
  remembered[ringId] = choice;
  damage.reset();
  station.release();
  ringId = next;
  guy = next === 1;
  station.select(ringId, null);
  $('h1').textContent = guy ? 'In the blackest night' : 'In The brightest day';

  $('#gardner').setAttribute('aria-pressed', guy);
  $('#emerald').setAttribute('aria-pressed', ringId === 0);
  $('#legacy').setAttribute('aria-pressed', ringId === 2);

  syncBrand();
  selectVisuals();
  select(remembered[ringId]);
}
function prepare() {
  if (!projection) {
    import('./hardlight.js?v=32')
      .then((m) => {
        if (projection) return;
        projection = m.initConstructs();
        if (!anomaly.hidden) projection.prepareVessel();
        projection.canvas.hidden = true;
        canvas.after(projection.canvas);
        projection.canvas.onwebglcontextlost = () => {
          projection.canvas.remove();
          projection = null;
        };
      })
      .catch(() => {});
  }
}
$('#emerald').onclick = () => switchRing(0);
$('#gardner').onclick = () => switchRing(1);
$('#legacy').onclick = () => switchRing(2);
function select(i) {
  const count = names.length + Number(!anomaly.hidden);
  choice = (i + count) % count;
  markChoice();
  resetPower();
  if (mode === 'demo' && !battery.resisting) showDemo();
}
$('#next').onclick = () => select(choice + 1);
$('#previous').onclick = () => select(choice - 1);
$('#toggle').onclick = () => {
  dual.reset();
  enabled = !enabled;
  $('#toggle').setAttribute('aria-checked', enabled);
  resetPower();
  if (mode === 'demo' && !battery.resisting) showDemo();
};
const voice = $('#voice'),
  micButton = $('#microphone'),
  dismiss = $('#dismiss');
const volume = $('#volume');
volume.oninput = () => mic.setLevel(+volume.value / 100);
let micOff = false;
micButton.onclick = () => {
  activateAudio();
  if (sound.isMuted()) $('#audio').click();
  mic.arm();
  micOff = !mic.armed;
  if (mic.armed && mode === 'demo') previewEnd = performance.now() + 5200;
};
dismiss.onclick = () => {
  if (powerIndex() === 5 && !action.helmet && action.face && charge >= 0.94) {
    action.helmet = true;
    return;
  }
  action.dismiss();
};
function updateMic(active) {
  const available =
    !battery.locked &&
    !battery.docked &&
    (mode === 'camera' || mode === 'demo') &&
    powerIndex() === 1 &&
    enabled;
  voice.hidden = !available || $('#dread').open || battery.resisting;
  if (voice.hidden) return;
  if (!mic.armed && !micOff && !mic.error && !document.hidden && !sound.isMuted()) mic.arm();
  mic.update(active && !sound.isMuted() && !document.hidden);
  const label = mic.stream
    ? 'Mic live'
    : mic.pending
      ? 'Connecting…'
      : mic.armed
        ? 'Mic ready'
        : 'Enable mic';
  if (micButton.lastElementChild.textContent !== label) {
    micButton.lastElementChild.textContent = label;
    micButton.setAttribute('aria-pressed', String(mic.armed));
    micButton.title = mic.armed
      ? 'Turn off microphone'
      : 'Enable microphone for local voice amplification';
    micButton.classList.toggle('broadcast', !!mic.stream);
  }
}
const dialog = $('dialog[aria-labelledby=title]');
function info(gestures) {
  $('#title').textContent = gestures ? 'Gesture guide' : 'How it works';
  $('#details').innerHTML = gestures
    ? '<p><strong>1. Wear the ring.</strong> Show the back of one open hand. Turn it over to see the underside of the ring. The ring will appear on your middle finger. Use Ring fit in the camera view to change fingers, size or position.</p><p><strong>2. Form a construct.</strong> Close that hand into a fist and hold it. Open it to release most constructs.</p><p><strong>3. Snap with either hand.</strong> Touch your thumb to your middle finger, then flick your middle finger into your palm. Keep both fingertips in view. Each snap selects the next construct.</p><p><strong>4. Expand your protection.</strong> Hold your fist closed for three seconds to grow Hal’s shield or Guy’s cube around you.</p><p><strong>5. Grab a construct.</strong> Keep the ring fist closed. Grip the floating blade or hammer with your other hand, then move that hand to wield it. Open it to release. Grab the band to wear it on that wrist.</p><p><strong>6. Wear both mitts.</strong> Hold a ring fist until the mitts form, then open both hands. Clench either fist to curl that mitt. Use Dismiss to remove the mitts or band.</p><p><strong>7. Speak through the megaphone.</strong> Hold your ring fist closed to broadcast. The mic is ready automatically when sound is on. Start at low volume or use headphones. Open your fist to stop broadcasting.</p><p><strong>8. Wear the muzzle.</strong> Select Guy’s muzzle and form it with a fist. Bring it up to your face or select Wear helmet. Open your hand once fitted. Dismiss removes it.</p><p>Lower both hands for a moment to change your ring hand.</p>'
    : '<p><strong>Switch rings.</strong> Choose Hal Jordan, Guy Gardner or 2011. Each has its own lantern and six unique constructs. Use Settings to choose Optimised or Fidelity graphics. Press R to switch even in fullscreen.</p><p><strong>Choose a construct</strong> and select Activate ring to start the camera. Allow camera access when prompted. Use the gesture guide for hand controls.</p><p><strong>Try demo</strong> to explore without a camera. Move the ring and hold down to project it. Use the arrows or number keys 1–6 to switch constructs. Release the saw or star during a swipe to throw it. Release the cobra or tornado to strike toward the camera. Let the dove go to see it fly.</p><p><strong>Dual wield.</strong> Choose another bearer and a construct below the cards. Show the main hand first. Close each fist separately. In demo mode, hold Space or use a second touch to control the other ring. Say “hold second” or “release second”.</p><p><strong>Ring charge.</strong> Heavy constructs drain the ring fastest. Select Charge rings below the constructs. Select Charge ring for a top-up, or slide your ring into a lantern and speak the oath when you see Listening. Discovered lanterns stay here. To change Corps, choose an available lantern and recite its oath or select Transform without oath. Your progress is shared across all three rings.</p><p><strong>3D model.</strong> Select the ring to turn it around, zoom in or save the GLB.</p><p><strong>Camera privacy.</strong> Tracking happens in this browser. Video stays on your device and is never recorded. On your first visit, allow the camera and microphone together. The camera stops after this check. Voice commands listen locally by default. Toggle the microphone in the header to turn commands off. Say “voice guide” for the command list. During the oath say “pause charging” or “disconnect”. Use “ring” before commands while broadcasting. Audio plays locally without recording. Stop the camera to end the session.</p>';
  const guideButton = document.createElement('button');
  guideButton.className = 'shortcut';
  guideButton.textContent = 'Open voice guide';
  guideButton.onclick = voiceGuide;
  $('#details').prepend(guideButton);
  dialog.showModal();
}
$('#guide').onclick = () => info(true);
$('#about').onclick = () => info(false);
$('#close').onclick = $('#ok').onclick = () => dialog.close();
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect();
  if (
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    dialog.close();
};
function fullscreen(value) {
  full = value;
  menu(false);
  if ($('#dread').open) {
    stage.classList.toggle('expanded', value);
    return;
  }
  if (value) $('.hud').append($('#talk'), $('#audio'), graphics, $('#expand'));
  else {
    $('#about').before($('#talk'), $('#audio'), graphics);
    $('.tools').append($('#expand'));
  }
  stage.classList.toggle('expanded', value);
  setIcon($('#expand'), value ? 'reduce' : 'zoom', value ? 'Exit fullscreen' : 'Enter fullscreen');
}
document.onfullscreenchange = () => fullscreen(!!document.fullscreenElement);
$('#expand').onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (!full && document.fullscreenEnabled) {
    try {
      await stage.requestFullscreen();
      return;
    } catch {}
  }
  fullscreen(!full);
};

// Move between the introduction, practice view and live camera.
let session = 0,
  tracking,
  pose,
  busy = false,
  fresh = null,
  stream;
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const mix = (a, b, t) => a + (b - a) * t;
let width,
  height,
  charge = 0,
  holding = false,
  previewEnd = 0,
  lastFrame = -1,
  lastInference = 0;
let demoX = 0.5,
  demoY = 0.4,
  targetX = 0.5,
  targetY = 0.4;
const fitter = new HandFit();
const feedCanvas = $('#feed'),
  buffer = document.createElement('canvas');
const defaults = { finger: 9, size: 100, position: 47 };
let fit = { ...defaults };
try {
  const data = JSON.parse(localStorage.getItem('lantern-fit'));
  if (
    data &&
    [5, 9, 13, 17].includes(data.finger) &&
    data.size >= 65 &&
    data.size <= 145 &&
    data.position >= 18 &&
    data.position <= 80
  )
    fit = data;
} catch {}
function adjust() {
  for (const key of Object.keys(defaults)) $('#' + key).value = fit[key];
  $('#sval').textContent = fit.size + '%';
  $('#pval').textContent = fit.position + '%';
  try {
    localStorage.setItem('lantern-fit', JSON.stringify(fit));
  } catch {}
}
adjust();
$('#settings').oninput = (e) => {
  fit[e.target.id] = Number(e.target.value);
  adjust();
};
$('#restore').onclick = () => {
  fit = { ...defaults };
  adjust();
};
function panel(open) {
  $('#settings').hidden = !open;
  $('#fit').setAttribute('aria-expanded', open);
  if (open) snaps.reset();
}
$('#fit').onclick = () => panel($('#settings').hidden);
$('#done').onclick = () => panel(false);

new ResizeObserver(() => {
  if (mode === 'camera') {
    pose = null;
    dual.fit.reset();
    action.reset();
    fitter.reset();
  }
  width = stage.clientWidth;
  height = stage.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}).observe(stage);
function setMode(value) {
  dual.reset(); dual.fit.reset();
  mode = stage.dataset.mode = value;
  station.release();
  if (['demo', 'loading'].includes(mode)) prepare();
  getFrames();
  snaps.reset();
  noteUntil = 0;
  $('#camera-label').textContent =
    value === 'model'
      ? 'Camera off'
      : { idle: 'Camera off', camera: 'Camera on', loading: 'Connecting', demo: 'Demo mode' }[
          value
        ];
  $('.telemetry').classList.toggle('active', value === 'camera' || value === 'demo');
  $('.intro').hidden = value !== 'idle';
  $('.live').hidden = value === 'idle' || value === 'model';
  $('.modelbar').hidden = value !== 'model';
  video.hidden = feedCanvas.hidden = $('#fit').hidden = value !== 'camera';
  if (value !== 'camera') panel(false);
  $('#state').textContent = {
    idle: 'Camera off',
    model: 'Ring model',
    demo: 'Demo mode',
    camera: 'Camera on',
    loading: 'Connecting',
  }[value];
  $('#exit span').textContent =
    { demo: 'Exit demo', camera: 'Stop camera', loading: 'Cancel' }[value] || 'Exit';
  $('#previous').hidden = $('#next').hidden = value === 'loading';
  if (value === 'idle') $('#start').focus({ preventScroll: true });
  else if (value === 'model') $('#return').focus({ preventScroll: true });
  else $('#exit').focus({ preventScroll: true });
}
function stop(message = defaultPitch) {
  damage.reset();
  session++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  stream = pose = null;
  coverage.reset();
  fitter.reset();
  video.cancelVideoFrameCallback?.(cameraCallback);
  fresh?.close?.();
  fresh = null;
  latest = -1;
  feedCanvas.width = 0;
  if (!busy) buffer.width = 0;
  resetPower();
  previewEnd = 0;
  lastFrame = -1;
  charge = 0;
  holding = false;
  snaps.reset();
  pitch.textContent = message;
  setMode('idle');
}
function resetPower() {
  document.body.classList.remove('rupture');
  launch.reset();
  voiceUntil = 0;
  damage.clearTool();
  action.reset();
  mic.reset();
  voice.hidden = dismiss.hidden = true;
  coverage.target = null;
  powering = false;
  transitionFrom = 0;
  sound.release(false);
  charge = 0;
}
function showDemo() {
  resetPower();
  if (battery.locked || battery.docked) return;
  previewEnd = performance.now() + 5200;
  if (choice === 6) {
    targetX = demoX = 0.5;
    targetY = demoY = 0.74;
    return;
  }
  targetX = demoX =
    poseId() === 1
      ? [0.5, 0.385, 0.5, 0.5, 0.363, 0.5][choice]
      : [0.5, 0.38, 0.38, 0.38, 0.455, 0.36][choice];
  targetY = demoY =
    poseId() === 1
      ? [0.676, 0.565, 0.4, 0.64, 0.615, 0.605][choice]
      : [0.4, 0.614, 0.609, 0.618, 0.65, 0.59][choice];
  if (poseId() === 2) {
    targetX = demoX = 0.5;
    targetY = demoY = [0.59, 0.65, 0.59, 0.66, 0.63, 0.64][choice];
  } else if (battery.yellow || battery.red || battery.blue || battery.orange) {
    targetX = demoX = 0.5;
    targetY = demoY = 0.66;
  } else if (powerIndex() === 1 && width < 500) {
    targetX = demoX = 0.32;
    targetY = demoY = 0.51;
  } else if (!barrier()) {
    targetY += 0.037;
    demoY = targetY;
  }
  if(dual.active) targetX=demoX=.26;
}
$('#exit').onclick = () => stop();
$('#demo').onclick = () => {
  setMode('demo');
  showDemo();
  activateAudio();
  sound.unlock();
};
function moveDemo(e) {
  if (dual.pointer===e.pointerId) return dual.move(e);
  if (!e.isPrimary) return;
  if (mode !== 'demo' || battery.locked || battery.docked) return;
  const rect = canvas.getBoundingClientRect();
  targetX = clamp((e.clientX - rect.left) / width, 0.08, 0.92);
  targetY = clamp((e.clientY - rect.top) / height, 0.12, 0.73);
}
canvas.onpointermove = moveDemo;
canvas.onpointerdown = (e) => {
  if (dual.active && mode==='demo' && (!e.isPrimary || e.shiftKey) && !battery.locked && !battery.docked) {
    if(dual.pointer!=null)return;
    dual.pointer=e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    return dual.move(e);
  }
  if (mode !== 'demo' || !e.isPrimary || battery.locked || battery.docked) return;
  voiceUntil = 0;
  canvas.setPointerCapture(e.pointerId);
  moveDemo(e);
  // Keep tools formed across individual taps, including touch screens.
  const index = powerIndex();
  const tool = enabled && !battery.resisting && (index === 8 || index === 11);
  previewEnd = tool ? performance.now() + 4200 : 0;
  if (tool && !damage.tool) {
    const point = { x: e.clientX, y: e.clientY },
      now = performance.now();
    if (index === 8) damage.smash(point, now);
    else damage.repair(point, now, true);
  }
  holding = true;
};
canvas.onlostpointercapture = e => {
  if (dual.pointer===e.pointerId) dual.pointer=null;
  else if(e.isPrimary) holding=false;
};
document.addEventListener('keyup',e=>{if(e.code==='Space')dual.pressed=false;});
document.addEventListener('keydown', (e) => {
  if ($('#dread').open) return;
  if (!quality.hidden) {
    if (e.key === 'Escape') {
      menu(false);
      $('#gear').focus();
    }
    return;
  }
  if (e.target.closest('#station') && e.key !== 'r') return;
  if (dialog.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === 'Escape' && !$('#settings').hidden) return panel(false);
  if (e.target.matches('select,input')) return;
  if (e.code==='Space' && dual.active && mode==='demo' && !battery.docked) {
    e.preventDefault(); dual.pressed=true; return;
  }
  if (e.key.toLowerCase() === 'r' && !e.repeat) return switchRing((ringId + 1) % 3);
  if (e.key === 'Escape') {
    if (full) {
      if (!document.fullscreenElement) fullscreen(false);
    } else if (mode !== 'idle') stop();
  }
  if (/^[1-6]$/.test(e.key) || (e.key === '7' && !anomaly.hidden)) select(Number(e.key) - 1);
  if (mode === 'demo' && e.key.startsWith('Arrow')) {
    e.preventDefault();
    select(choice + (['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1));
  }
});
window.addEventListener('blur', () => {
  dual.reset();
  holding = false;
});
document.addEventListener('visibilitychange', () => {
  battery.syncSound();
  if (document.hidden) {
    if (battery.oath.active) battery.oath.stop();
    dual.reset();
    sound.stopReply();
    resetPower();
    holding = false;
    previewEnd = 0;
    snaps.reset();
    coverage.reset();
    pose = null;
    dual.fit.reset();
    action.reset();
    fitter.reset();
  }
});
window.addEventListener('pagehide', () => {
  station.release();
  if (mode !== 'idle') stop();
});

function warmTracker() {
  tracking ??= createTracker().catch(() => {
    tracking = null;
    return null;
  });
  return tracking;
}
// Hovering or focusing the camera control loads code, never a media stream.
$('#start').addEventListener('pointerenter', warmTracker);
$('#start').addEventListener('focus', warmTracker);
$('#start').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia)
    return stop('Camera access needs a secure browser window. You can still try the demo.');
  activateAudio();
  sound.unlock();
  const id = ++session;
  setMode('loading');
  hint.textContent = 'Allow camera access to begin.';
  let starting = true;
  try {
    await initialAccess;
    if (id !== session) return;
    // Load the detector concurrently with camera negotiation.
    const trackerReady = warmTracker();
    const feed = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: false,
    });
    if (id !== session) {
      feed.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = video.srcObject = feed;
    feed.getVideoTracks()[0].onended = () => {
      if (id === session) stop('Camera disconnected. Reconnect to try again.');
    };
    await video.play();
    if (id !== session) return;
    starting = false;
    hint.textContent = 'Loading hand tracking…';
    const detector = await trackerReady;
    if (!detector) throw new Error('Tracker unavailable');
    if (id !== session) return;
    tracker = detector;
    setMode('camera');
    scheduleCamera(id);
    hint.textContent = 'Show your ring hand.';
    sound.wake();
  } catch (err) {
    if (id !== session) return;
    const errors = {
      NotAllowedError: 'Camera access is blocked. Allow it in your browser or try the demo.',
      NotFoundError: 'No camera found. Connect a camera or try the demo.',
      NotReadableError: 'Camera unavailable. Close other camera apps or try the demo.',
    };
    stop(
      starting
        ? errors[err.name] || 'Couldn’t open the camera. Try again or use the demo.'
        : 'Hand tracking couldn’t load. Try again or use the demo.',
    );
  }
};

let tracker,
  cameraCallback,
  latest = -1,
  snapshot = !!window.createImageBitmap;
// Keep just one pending camera timestamp. Inference can start on a new
// decoded frame even if a heavy construct is waiting for a display refresh.
function scheduleCamera(id) {
  if (!video.requestVideoFrameCallback) return;
  cameraCallback = video.requestVideoFrameCallback((_, metadata) => {
    if (id !== session || mode !== 'camera') return;
    scheduleCamera(id);
    latest = metadata.presentedFrames;
    scanLatest();
  });
}
function scanLatest() {
  if (
    mode !== 'camera' ||
    busy ||
    document.hidden ||
    (!inView && battery.docked) ||
    video.readyState < 2 ||
    latest < 0 ||
    latest === lastFrame
  )
    return;
  lastFrame = latest;
  lastInference = performance.now();
  readHands(lastInference);
}
async function readHands(time) {
  busy = true;
  let image;
  const id = session;
  try {
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale);
    if (!w || !h) return;
    // Retain a single immutable snapshot for inference and display. Use
    // the original canvas path if the browser can't snapshot a video.
    if (snapshot && scale === 1) {
      try {
        image = await createImageBitmap(video);
      } catch {
        snapshot = false;
      }
    }
    if (!image) {
      if (fresh === buffer) return;
      if (buffer.width !== w || buffer.height !== h) {
        buffer.width = w;
        buffer.height = h;
      }
      buffer.getContext('2d', { alpha: false }).drawImage(video, 0, 0, w, h);
      image = buffer;
    }
    if (id !== session) return;
    const muzzle = powerIndex() === 5 && enabled && !battery.locked && !battery.docked;
    const [data, face] = await Promise.all([
      tracker.detect(image, time, !muzzle && image !== buffer),
      muzzle ? sampleFace(image, time) : null,
    ]);
    if (data.lostFrame) return;
    if (data.frame) image = data.frame;
    if (id !== session || document.hidden) return;
    const result = fitter.update(data, time, width, height, w, h, fit);
    pose = result.pose;
    dual.observe(result.otherIndex,data,time,width,height,w,h,fit);
    if (dual.active) result.other = undefined;
    action.observe(result, time);
    if (muzzle && powerIndex() === 5)
      action.face = fitFace(face, action.face, time, width, height, w, h);
    fresh?.close?.();
    fresh = image;
    if (battery.locked || battery.docked || $('#dread').open) return;
    if (result.ring && pose) coverage.sample(image, result.ring[9], time);
    if (!quality.hidden || !$('#settings').hidden || dialog.open) snaps.reset();
    else if (snaps.update(result, time)) {
      select(choice + 1);
      noteUntil = performance.now() + 1040;
    }
  } catch (e) {
    if (id === session) {
      tracker?.dispose();
      tracker = tracking = null;
      stop('Hand tracking stopped. Start the camera again or try the demo.');
    }
  } finally {
    if (image !== fresh) image?.close?.();
    busy = false;
    if (id !== session) buffer.width = 0;
    else if (video.requestVideoFrameCallback && fresh !== buffer) scanLatest();
  }
}

const tau = Math.PI * 2;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sparks = Array.from({ length: 100 }, () => ({
  x: Math.random(),
  y: Math.random(),
  speed: Math.random(),
  phase: Math.random() * tau,
}));
// Only Guy’s light changes. The physical glass, camera and other rings
// retain their original colors, including during a mid-charge switch.
let gold = 0,
  halo,
  core,
  falloff,
  artFilter;
function updateHue() {
  const f = Math.round(battery.corruption * 1000) / 1000;
  projection?.setCorruption(battery.orange ? -3 : battery.blue ? -2 : battery.red ? -1 : f, damage.heat);
  if (battery.orange) {
    if (lighting === '#ff9425') return;
    gold = 0; lighting = '#ff9425';
    core = 'rgba(255,218,133,'; halo = 'rgba(255,102,8,'; falloff = halo + '0)';
    artFilter = 'none';
    document.body.style.setProperty('--corruption', 0);
    document.body.style.setProperty('--construct-tint', artFilter);
    return;
  }
  if (battery.blue) {
    if (lighting === '#79d7ff') return;
    gold = 0; lighting = '#79d7ff';
    core = 'rgba(187,242,255,'; halo = 'rgba(61,182,255,'; falloff = halo + '0)';
    artFilter = 'none';
    document.body.style.setProperty('--corruption', 0);
    document.body.style.setProperty('--construct-tint', artFilter);
    return;
  }
  if (battery.red || (choice === 6 && enabled && (charge > 0 || powering))) {
    if (lighting === '#ff3647') return;
    gold = 0;
    lighting = '#ff3647';
    core = 'rgba(255,94,102,';
    halo = 'rgba(255,4,30,';
    falloff = halo + '0)';
    artFilter = 'hue-rotate(-147deg) saturate(2.3) brightness(.91)';
    document.body.style.setProperty('--corruption', 0);
    document.body.style.setProperty('--construct-tint', artFilter);
    return;
  }
  if (lighting === '#ff9425' || lighting === '#ff3647' || lighting === '#79d7ff') halo = null;
  if (halo && gold === f) return;
  gold = f;
  lighting =
    '#' +
    [mix(66, 255, f), mix(255, 205, f), mix(138, 18, f)]
      .map((n) => Math.round(n).toString(16).padStart(2, '0'))
      .join('');
  core = `rgba(${mix(98, 255, f)},${mix(255, 234, f)},${mix(164, 86, f)},`;
  halo = `rgba(${mix(16, 255, f)},${mix(255, 188, f)},${mix(105, 3, f)},`;
  falloff = halo + '0)';
  artFilter = f
    ? `hue-rotate(${-91 * f}deg) saturate(${1 + 0.96 * f}) brightness(${1 + 0.29 * f})`
    : 'brightness(1.16) saturate(1.12)';
  document.body.style.setProperty('--corruption', f);
  document.body.style.setProperty('--construct-tint', artFilter);
}
function glow(x, y, r, strength) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, core + strength + ')');
  gradient.addColorStop(0.34, halo + strength * 0.4 + ')');
  gradient.addColorStop(1, falloff);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
// Load the current ring's exact rendered angles only when needed.
// Inspection and socket alignment continue to use the full GLB.
function picture(name) {
  const img = new Image();
  img.decoding = 'async';
  const fresh = /^(avarice-|rage-|fear(?:2011)?-|hope(?:2011)?-|hal-demo|emerald-360|(?:hero|front|side|rear)\.png)/.test(name);
  img.src = './assets/' + (fresh ? name.split('?')[0] + '?v=31' : name);
  return img;
}
const visuals = ['hal', 'guy', 'legacy', 'fear', 'rage', 'hope', 'hope2011', 'fear2011', 'avarice'].map((name, id) => ({
  name,
  id,
  prefix: id ? name + '-' : '',
}));
const modelId = () => battery.modelId;
const poseId = () => (battery.orange || battery.blue || battery.red ? 0 : battery.yellow ? 1 : ringId);
let worn, posters, demoViews;
function getFrames() {
  const item = visuals[modelId()];
  station.fidelity = fidelity;
  $('#graphics-note').hidden = !fidelity || !item.done || !!frame;
  // These rings vary by bearer. Never reuse the original shared Sinestro atlas.
  if (battery.orange || battery.blue || battery.yellow) {
    loadModel();
    posters[3] ??= picture(item.prefix + 'rear.png');
    if (mode === 'model') {
      for (const [i, key] of ['front','side','rear'].entries())
        posters[i+1] ??= picture(item.prefix + key + '.png');
    }
    return;
  }
  if (fidelity) loadModel();
  if (mode === 'camera' || mode === 'loading') {
    worn = item.worn ??= picture((item.prefix || 'emerald-') + '360.webp?v=16');
  }
  if (mode === 'demo')
    demoViews = item.demo ??= picture(item.name + (battery.converted ? '-demo.webp' : '-demo.png'));
  if (mode === 'model') {
    for (const [i, key] of ['front', 'side', 'rear'].entries())
      posters[i + 1] ??= picture(item.prefix + key + (modelId() ? '.webp' : '.png') + '?v=16');
    loadModel();
  }
}
function selectVisuals() {
  const item = visuals[modelId()];
  posters = item.posters ??= [
    picture(
      battery.orange || battery.blue || battery.yellow ? item.name + '-idle.png' : battery.converted ? item.name + '-idle.webp' : ringId ? item.name + '-idle.png' : 'hero.png',
    ),
  ];
  worn = item.worn;
  demoViews = item.demo;
  frame = item.frame;
  loadingModel = !item.done;
  lastView = '';
  station.select(ringId, frame?.model);
  getFrames();
  if (station.loaded && station.visible) loadModel();
}
let frame,
  loadingModel = true,
  pitch3d,
  yaw,
  zoom,
  drag;
const modelHint = $('#model-hint');
function viewHint() {
  modelHint.textContent = loadingModel
    ? 'Loading 3D model…'
    : frame
      ? 'Drag to rotate'
      : 'Still views · Drag to change angle';
}
async function loadModel() {
  const item = visuals[modelId()];
  if (item.done || item.pending) return;
  item.pending = true;
  loadingModel = true;
  viewHint();
  const which = modelId();
  item.loading ??= import('./ring.js?v=32').then((m) => m.initRing(which)).catch(() => null);
  const loaded = (item.frame = await item.loading);
  item.pending = false;
  item.done = true;
  if (modelId() !== which) return;
  frame = loaded;
  $('#graphics-note').hidden = !fidelity || !!frame;
  station.select(ringId, frame?.model);
  loadingModel = false;
  lastView = '';
  viewHint();
}

function zoomBy(factor) {
  zoom = clamp(zoom * factor, 0.63, 2.3);
}
$('#reset').onclick = () => {
  pitch3d = 0;
  yaw = 0;
  zoom = 1;
};
$('#more').onclick = () => zoomBy(1.18);
$('#less').onclick = () => zoomBy(1 / 1.18);
$('#return').onclick = () => {
  setMode('idle');
  $('#inspect').focus({ preventScroll: true });
};
$('#inspect').onclick = $('#ring-hit').onclick = () => {
  pitch3d = battery.blue ? .34 : poseId() === 2 ? -0.58 : poseId() === 1 ? -0.83 : -0.48;
  yaw = battery.blue ? .57 : poseId() === 2 ? -0.55 : poseId() === 1 ? 0.52 : -0.56;
  zoom = 1;
  drag = null;
  viewHint();
  setMode('model');
};
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'model') return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, pitch: pitch3d, yaw };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || mode !== 'model') return;
  pitch3d = drag.pitch + (e.clientY - drag.y) * 0.011;
  yaw = drag.yaw + (e.clientX - drag.x) * 0.011;
});
canvas.addEventListener('lostpointercapture', () => (drag = null));
canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'model') return;
    e.preventDefault();
    zoomBy(Math.exp(-e.deltaY * 0.0016));
  },
  { passive: false },
);
document.addEventListener('keydown', (e) => {
  if (
    e.target.closest('#station') ||
    !quality.hidden ||
    mode !== 'model' ||
    dialog.open ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key.startsWith('Arrow')) e.preventDefault();
  if (e.key === 'ArrowUp') pitch3d -= 0.12;
  if (e.key === 'ArrowDown') pitch3d += 0.12;
  if (e.key === 'ArrowLeft') yaw -= 0.12;
  if (e.key === 'ArrowRight') yaw += 0.12;
  if (['+', '='].includes(e.key)) zoomBy(1.15);
  if (e.key === '-') zoomBy(1 / 1.15);
});
let lastView = '';
station.needModel = loadModel;
station.updateFlow = (power) => frame?.animate?.(power);
selectVisuals();
const cached = document.createElement('canvas');
function modelImage(fallback, ...settings) {
  if (!frame) return posters[fallback]?.naturalWidth ? posters[fallback] : posters[0];
  const key =
    modelId() +
    ':' +
    settings.join(',') +
    ':' +
    (battery.yellow && !reduced.matches ? Math.floor(performance.now() / 48) : 0);
  if (lastView === key) return cached;
  try {
    const src = frame(...settings);
    if (cached.width !== src.width) cached.width = cached.height = src.width;
    else cached.getContext('2d').clearRect(0, 0, src.width, src.width);
    cached.getContext('2d').drawImage(src, 0, 0);
    lastView = key;
    return cached;
  } catch (e) {
    frame = null;
    $('#graphics-note').hidden = !fidelity;
    viewHint();
    return posters[fallback] || posters[0];
  }
}
// Optimised mode has no live mesh. Cache a mask for the current atlas cell,
// retaining the silver shank, black insignia and transparent finger cutout.
const streamTile = document.createElement('canvas'),
  field = document.createElement('canvas');
streamTile.width = streamTile.height = 96;
const fieldCtx = field.getContext('2d', { willReadFrequently: true });
const tileCtx = streamTile.getContext('2d');
const pixels = tileCtx.createImageData(96, 96);
let priorCell,
  priorPhase = -1,
  mask;
function flowOverlay(img, x, y, size, sx = 0, sy = 0, sw = img.naturalWidth) {
  if (!sw || !img.naturalWidth) return;
  const cell = img.src + ':' + sx + ':' + sy;
  const n = Math.min(384, sw);
  const phase = reduced.matches ? 0 : Math.floor(performance.now() / 48);
  if (priorCell !== cell) {
    field.width = field.height = n;
    fieldCtx.drawImage(img, sx, sy, sw, sw, 0, 0, n, n);
    mask = fieldCtx.getImageData(0, 0, n, n);
    for (let i = 0; i < mask.data.length; i += 4) {
      const d = mask.data;
      const warm = Math.min(d[i] - d[i + 2], d[i + 1] - d[i + 2]);
      d[i + 3] *= clamp((warm - 17) / 36) * clamp((d[i + 1] - 20) / 40);
    }
    priorCell = cell;
    priorPhase = -1;
  }
  if (phase !== priorPhase) {
    const t = phase * 0.064;
    for (let v = 0, i = 0; v < 96; v++) {
      const b = v * 0.068;
      const dy = b + 0.14 * Math.cos(4 * b + t * 0.8);
      for (let u = 0; u < 96; u++, i += 4) {
        const a = u * 0.068;
        const Y = dy + 0.32 * Math.sin(2.7 * a - t);
        const X = a + 0.26 * Math.cos(3.1 * Y + t * 0.7) + 0.11 * Math.sin(5.4 * a - t);
        const k = Math.sin(4 * Y + 2 * X - t * 1.3) + 0.52 * Math.sin(8 * Y - 2 * X + t * 0.6);
        const f =
          0.14 +
          0.16 * Math.sin(4 * X - 2 * Y - t) +
          0.55 * Math.exp(-5 * k * k) +
          0.72 * Math.exp(-75 * k * k);
        const d = pixels.data;
        d[i] = 255;
        d[i + 1] = 122 + f * 120;
        d[i + 2] = 4 + Math.max(0, f - 0.68) * 165;
        d[i + 3] = 95 + f * 150;
      }
    }
    tileCtx.putImageData(pixels, 0, 0);
    fieldCtx.putImageData(mask, 0, 0);
    fieldCtx.globalCompositeOperation = 'source-in';
    fieldCtx.drawImage(streamTile, 0, 0, n, n);
    fieldCtx.globalCompositeOperation = 'source-over';
    priorPhase = phase;
  }
  ctx.save();
  ctx.globalAlpha = battery.locked ? 0.24 + 0.38 * blink() : 0.84;
  ctx.drawImage(field, x - size * 0.5, y - size * 0.5, size, size);
  ctx.restore();
}

function drawModel(image, x, y, size) {
  if (image.width) ctx.drawImage(image, x - size * 0.5, y - size * 0.5, size, size);
}
const views = [
  [-0.48, -0.56, -0.03, 0.29],
  [-0.83, 0.52, -0.07, 0.13],
  [-0.58, -0.55, 0, 0.09],
];
function showcase() {
  const compact = innerWidth <= 620 || height < 540;
  const d = Math.min(height * (compact ? 0.5 : 0.545), width * 0.78);
  const x = width * 0.5,
    y = height * (compact ? 0.275 : 0.303);
  const size = d * (battery.red ? 1.32 : 1.056);
  ctx.save();
  ctx.translate(x, y);
  glow(0, 0, d * 0.54, 0.49);
  ctx.strokeStyle = lighting + '59';
  ctx.lineWidth = 1;
  for (const r of [0.46, 0.5]) {
    ctx.beginPath();
    ctx.arc(0, 0, d * r, 0, tau);
    ctx.stroke();
  }
  for (let i = 0; i < 144; i++) {
    ctx.rotate(tau / 144);
    ctx.fillStyle = lighting + (i % 12 ? '59' : 'ba');
    ctx.fillRect(-0.5, d * 0.47, 1, d * (i % 12 ? 0.011 : 0.029));
  }
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.arc(0, 0, d * 0.5, -0.15, 0.15);
    ctx.strokeStyle = lighting + 'cc';
    ctx.stroke();
    ctx.fillStyle = lighting;
    ctx.fillRect(d * 0.5 - 2, -2, 4, 4);
  }
  const shiftX = battery.blue ? -.044 : battery.red ? 0.024 : poseId() === 2 ? 0.046 : poseId() === 1 ? 0.005 : 0.04;
  const shiftY = battery.blue ? -.036 : battery.red ? 0.1 : poseId() === 2 ? 0.084 : poseId() === 1 ? 0.049 : 0.08;
  const image =
    (fidelity || battery.orange || battery.blue || battery.yellow) && frame ? modelImage(0, ...(battery.blue ? [.34, .57, 0, .08] : views[poseId()]), battery.yellow ? (fidelity ? 768 : 512) : 1024) : posters[0];
  if (gold && !battery.yellow) ctx.filter = artFilter;
  drawModel(image, size * shiftX, size * shiftY, size);
  if (battery.yellow && image === posters[0])
    flowOverlay(image, size * shiftX, size * shiftY, size);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'screen';
  const lx =
      (battery.blue ? (ringId === 2 ? .15 : .132) : battery.red ? -0.085 : poseId() === 2 ? -0.131 : poseId() === 1 ? 0.177 : -0.118) * size,
    ly = (battery.blue ? (ringId === 2 ? .065 : .056) : battery.red ? 0.026 : poseId() === 2 ? -0.074 : poseId() === 1 ? -0.145 : -0.041) * size;
  if (!battery.yellow)
    cracks(ctx, lx, ly, size * 0.87, gold, reduced.matches ? 0 : performance.now() * 0.001);
  if (poseId() === 1 || poseId() === 2) ctx.globalAlpha = 0.39 + gold * 0.55;
  const shimmer = battery.locked
    ? blink()
    : reduced.matches
      ? 1
      : 0.94 + 0.06 * Math.cos(performance.now() * 0.0018);
  glow(lx, ly, size * 0.2, 0.41 * shimmer);
  glow(lx, ly, size * 0.061, 0.83 * shimmer);
  glow(lx, ly, size * 0.026, 0.95 * shimmer);
  glow(lx, ly, size * 0.012, 0.96 * shimmer);
  ctx.translate(lx, ly);
  ctx.scale(1, 0.014);
  glow(0, 0, d * 0.37, 0.55 * shimmer);
  ctx.restore();
}
function inspect() {
  const size = Math.min(height * 0.93, width * 1.09) * zoom * (battery.red ? 1.095 : 1);
  const angle = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
  const fallback = angle < 0.28 ? 1 : angle < 0.86 ? 0 : angle < 2 ? 2 : 3;
  const src = modelImage(fallback, pitch3d, yaw, 0, 0, fidelity ? 1536 : drag ? 640 : 1024);
  if (gold && !battery.yellow) ctx.filter = artFilter;
  drawModel(src, width / 2, height * 0.455, size);
  if (battery.yellow && !frame) flowOverlay(src, width / 2, height * 0.455, size);
  ctx.filter = 'none';
  if ((battery.locked || gold) && Math.cos(yaw) * Math.cos(pitch3d) > 0.05) {
    const focal = battery.red
      ? (size * 12.81) / 64
      : ((poseId() === 2 ? 14.22 : poseId() === 1 ? 13.43 : battery.blue ? (ringId === 2 ? 15.1 : 13.8) : 12.55) / 42) * size;
    if (!battery.yellow)
      cracks(
        ctx,
        width * 0.5 + focal * Math.sin(yaw),
        height * 0.455 + focal * Math.sin(pitch3d) * Math.cos(yaw),
        size * 0.9,
        gold,
        reduced.matches ? 0 : performance.now() * 0.001,
      );
    glow(
      width * 0.5 + focal * Math.sin(yaw),
      height * 0.455 + focal * Math.sin(pitch3d) * Math.cos(yaw),
      size * 0.14,
      battery.locked ? blink() : gold * 0.91,
    );
  }
}
// Separate transparent WebGL layer lets the hand tracker and camera composite
// without reading a full 3D render back to the CPU on every frame.
let lastRender = -Infinity,
  visible = false,
  lastChoice = -1;
const fragments = Array.from({ length: 160 }, () => [
  Math.random() * tau,
  Math.random(),
  Math.random(),
]);
const wearArt = {};
for (const type of ['band', 'mitt', 'fist', 'helmet']) {
  const img = new Image();
  img.src = './assets/' + type + '.webp';
  wearArt[type] = img;
}
function goldSparks(size, time, strength) {
  if (reduced.matches || !gold) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 36 * gold; i++) {
    const [theta, speed, offset] = fragments[i];
    const t = (offset + time * (0.24 + speed * 0.42)) % 1;
    const r = size * (0.22 + speed * 0.2 + t * 0.112);
    const x = r * Math.cos(theta + 0.2 * t),
      y = r * Math.sin(theta + 0.2 * t) - t * size * 0.11;
    ctx.globalAlpha = strength * Math.sin(t * Math.PI) * 0.92;
    ctx.fillStyle = i % 3 ? '#ffc424' : '#fff6b2';
    ctx.beginPath();
    ctx.arc(x, y, 0.66 + 1.36 * speed, 0, tau);
    ctx.fill();
  }
  ctx.restore();
}
function wear(parts, seconds, build, fade) {
  if (gold)
    for (const part of parts) {
      ctx.save();
      ctx.translate(part.x, part.y);
      goldSparks(Math.max(part.sx, part.sy) * 2, seconds, build * (1 - fade));
      ctx.restore();
    }
  if (!parts.length) return;
  const gpu = projection?.canvas;
  if (gpu) {
    projection.wear(parts, width, height, seconds, build, fade, fidelity);
    gpu.style.transform = 'scale(' + width / gpu.width + ',' + height / gpu.height + ')';
    gpu.style.maskImage = 'none';
    gpu.hidden = false;
    visible = true;
    lastChoice = -1;
    return;
  }
  for (const part of parts) {
    const { type, x, y, angle, mirror, sx, sy } = part;
    const img = wearArt[type === 'mitt' && part.curl > 0.53 ? 'fist' : type];
    if (!img.naturalWidth) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(mirror * sx, sy);
    ctx.globalAlpha = build * (1 - fade);
    if (gold && !battery.yellow) ctx.filter = artFilter;
    ctx.drawImage(img, -1, type === 'mitt' ? -1.64 : -1, 2, 2);
    ctx.restore();
  }
}
let lastPhase;
function drawVessel(p, seconds, span, fade) {
  const size = Math.min(height * 0.62, width * 0.83, Math.max(180, span * 1.07));
  const x = clamp(p.x, size * 0.5, width - size * 0.5);
  const y = clamp(p.y - size * 0.66, size * 0.51, height - size * 0.51);
  const phase = charge;
  weave(ctx, p.x, p.y, x, y, size, phase, seconds, clamp(phase * 6) * (1 - fade), reduced.matches);
  const gpu = projection?.canvas;
  const now = performance.now();
  const reuse =
    gpu &&
    !gpu.hidden &&
    lastChoice === vesselIndex &&
    lastPhase === phase &&
    now - lastRender < (fidelity ? 16 : 45);
  if (reuse || projection?.vessel(phase, seconds, fidelity ? 640 : 384)) {
    if (!reuse) {
      lastRender = now;
      lastPhase = phase;
    }
    gpu.hidden = false;
    gpu.style.maskImage = 'none';
    gpu.style.transform =
      'translate(' + x + 'px,' + y + 'px) scale(' + size / gpu.width + ') translate(-50%,-50%)';
    visible = true;
    lastChoice = vesselIndex;
  } else if (vesselArt?.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - size / 2, y + size * (0.5 - phase), size, size * phase);
    ctx.clip();
    ctx.drawImage(vesselArt, x - size / 2, y - size / 2, size, size);
    ctx.restore();
  } else return;
  if (phase === 1 && powering && !battery.unlocked.has('rage')) {
    battery.unlocked.add('rage');
    battery.save();
    syncBrand();
  }
}
function drawPower(p, seconds, span, turn, dx, dy) {
  const index = powerIndex();
  if (!powering && launch.start != null) return;
  const formed = powering ? charge : transitionFrom;
  if (formed < 0.022) return;
  const fade = powering ? 0 : clamp(1 - charge / Math.max(0.001, transitionFrom));
  if (index === vesselIndex) return drawVessel(p, seconds, span, fade);
  const protect = barrier();
  const build = clamp((formed - 0.02) * (protect ? 4 : 1.08));
  const camera = mode === 'camera';
  const tool = camera && [7, 8, 10].includes(index);
  const placement = tool ? action.placement(index, performance.now(), width, height) : null;
  if (camera && index === 5 && action.helmet) {
    if (action.face) wear([action.face], seconds, build, fade);
    return;
  }
  if (camera && index === 3) {
    wear(
      [action.main, action.free].filter(Boolean).map((h) => wearable(h)),
      seconds,
      build,
      fade,
    );
    return;
  }
  if (camera && index === 10 && action.held) {
    if (action.free) wear([wearable(action.free, true)], seconds, build, fade);
    return;
  }
  if (tool && (!placement || (action.held && !action.free))) return;
  let side = span * 0.84 * (0.72 + 0.28 * Math.sin(build * Math.PI * 0.5));
  if (!camera && index === 1 && width < 500) side *= 0.91;
  const bright = Math.sin(Math.PI * (powering ? build : fade));
  const now = performance.now();
  const diameter = mode === 'demo' ? clamp(p.size * 1.08, 88, 164) / 2.1 : p.diameter;
  let originX = p.x + dx * Math.cos(p.angle) - dy * Math.sin(p.angle);
  let originY = p.y + dx * Math.sin(p.angle) + dy * Math.cos(p.angle);
  let rotation = mode === 'demo' ? 0 : Math.sin(p.angle) * 0.18;
  if (protect) {
    // Expand from above the lens to the on-camera silhouette.
    const target = coverage.fit(
      now,
      width,
      height,
      feedCanvas.width,
      feedCanvas.height,
      p,
      index === 2,
      mode === 'demo',
    );
    const grow = formed * formed * (3 - 2 * formed);
    const small = Math.max(span * 0.14, 32);
    side = mix(small, target.size, grow);
    originX = mix(originX, target.x, grow);
    originY = mix(originY - diameter * 0.85 - small * 0.5, target.y, grow);
    rotation = 0;
  }
  const gpu = projection?.canvas;
  if (
    gpu &&
    (lastChoice !== index ||
      gpu.hidden ||
      now - lastRender >= (fidelity ? 16 : bright > 0.01 ? 30 : 48))
  ) {
    projection.render(
      index,
      seconds,
      build,
      fade,
      tool ? (placement.yaw ?? 0) : protect ? 0 : Math.sin(turn),
      fidelity
        ? clamp(Math.ceil((Math.max(side, span) * 1.75) / 128) * 128, 512, 1024)
        : Math.min(512, Math.max(256, Math.ceil(span / 128) * 128)),
    );
    lastRender = now;
    lastChoice = index;
  }
  const tips = [
    [0, 0.44],
    [-0.18, 0.226],
    [0, 0],
    [0, 0.34],
    [-0.31, 0.296],
    [0, 0.28],
    [0, 0],
    [-0.21, 0.29],
    [-0.18, 0.29],
    [-0.215, 0.29],
    [-0.1, 0.39],
    [-0.261, 0.323],
    [0, 0.24],
    [0, 0.36],
    [0, 0.23],
    [0, 0.34],
    [0, 0.3],
    [0, 0.32],
    [0, 0.38],
    [0, 0.39],
    [0, 0.33],
    [0, 0.36],
    [0, 0.39],
    [0, 0.33],
    [0,.31],[0,.39],[0,.42],[0,.285],[0,.39],[0,.31],
    [0,.25],[0,.33],[0,.42],[0,.27],[0,.4],[0,.4],
    [0,.24],[0,.22],[0,.32],[0,.4],[0,.37],[0,.4],
  ];
  const { x: ax, y: ay } =
    tool && index === 10
      ? { x: 0, y: 0 }
      : (gpu?.pivot ?? { x: tips[index][0], y: tips[index][1] });
  // The anchor is inside each grip. Include the part of the mesh
  // behind it so the visible gap stays similar across different shapes.
  const overhang = [
    0.02, 0.06, 0, 0.04, 0.07, 0.03, 0, 0.11, 0.1, 0.1, 0.11, 0.07, 0.05, 0.04, 0.05, 0.04, 0.04,
    0.05, 0.04, 0.04, 0.06, 0.04, 0.05, 0.07,
    .04,.02,.1,.04,.05,.08,
    .05,.06,.03,.05,.03,.04,
    .05,.05,.05,.05,.05,.05,
  ][index];
  const clearance = protect ? 0 : diameter * 0.97 + 6;
  if (camera && !protect && !tool) {
    // Reserve space for a visible gap as well as the projection.
    if (ay > 0.12) rotation += direction * clamp((0.53 * height - originY) / height) * 2.42;
    const tx = -ax * direction * Math.cos(rotation) + ay * Math.sin(rotation);
    const ty = -ax * direction * Math.sin(rotation) - ay * Math.cos(rotation);
    const reach = Math.min(
      originX / Math.max(0.01, 0.475 - tx),
      (width - originX) / Math.max(0.01, 0.475 + tx),
      originY / Math.max(0.01, 0.475 - ty),
      (height - originY) / Math.max(0.01, 0.475 + ty),
    );
    side *= clamp((reach - clearance) / (side * (1 + overhang)), 0.4, 1);
  }
  let sign = direction;
  if (placement) {
    side = placement.side;
    originX = placement.x;
    originY = placement.y;
    rotation = placement.rotation;
    sign = placement.sign;
  }
  const gap = placement ? 0 : clearance + side * overhang;
  const offset = side + gap / Math.max(0.05, Math.hypot(ax, ay));
  const x = -ax * offset * sign,
    y = -ay * offset;
  let px = originX + x * Math.cos(rotation) - y * Math.sin(rotation);
  let py = originY + x * Math.sin(rotation) + y * Math.cos(rotation);
  ctx.save();
  if (powering) launch.capture(index, px, py, side, rotation, sign, Math.sin(turn), build);
  if (camera && index === 5) action.maskCenter = { x: px, y: py };
  if (powering && build > 0.76 && (index === 11 || index === 8)) {
    const tip = gpu?.contact ?? (index === 8 ? { x: 0.13, y: -0.22 } : { x: 0.29, y: -0.36 });
    const u = tip.x * sign * side,
      v = tip.y * side;
    usingTool = true;
    damage.track(
      index,
      {
        x: px + u * Math.cos(rotation) - v * Math.sin(rotation),
        y: py + u * Math.sin(rotation) + v * Math.cos(rotation),
      },
      now,
      !camera || !!action.held,
    );
  }
  // Shake the projection without moving its physical contact point.
  const jitter = (reduced.matches ? 0 : battery.red ? .74 : damage.heat ** 2) * Math.min(9, side * 0.032);
  px += jitter * Math.sin(39 * seconds) * Math.sin(13 * seconds);
  py += jitter * Math.sin(27 * seconds);
  ctx.translate(px, py);
  ctx.rotate(rotation);
  ctx.scale(sign, 1);
  if (battery.red && !reduced.matches) redFlare(ctx,side,seconds,build*(1-fade),index===25);
  glow(0, 0, side * 0.57, (0.12 + 0.29 * bright) * clamp(charge * 5));
  if (gpu) {
    // Occlude the middle of a held grip under the curled fingers.
    const hole =
      tool && action.held && action.free ? ((action.free.width * 0.2) / side) * gpu.width : 0;
    gpu.style.maskImage = hole
      ? 'radial-gradient(circle at ' +
        (ax + 0.5) * 100 +
        '% ' +
        (ay + 0.5) * 100 +
        '%,transparent ' +
        hole * 0.74 +
        'px, black ' +
        hole +
        'px)'
      : 'none';
    gpu.style.transform =
      'translate(' +
      px +
      'px,' +
      py +
      'px) rotate(' +
      rotation +
      'rad) scale(' +
      (sign * side) / gpu.width +
      ',' +
      side / gpu.height +
      ') translate(-50%,-50%)';
    gpu.hidden = false;
    visible = true;
  } else if (art[index].naturalWidth) {
    ctx.globalAlpha = clamp(build * 2) * (1 - fade);
    ctx.beginPath();
    ctx.arc(0, 0, side * 0.78 * build, 0, tau);
    ctx.arc(0, 0, side * 0.78 * fade, 0, tau, true);
    ctx.clip('evenodd');
    if (gold && !battery.yellow) ctx.filter = artFilter;
    drawModel(art[index], 0, 0, side);
    ctx.filter = 'none';
  }
  if (gold && build > 0.6) goldSparks(side, seconds, build * (1 - fade));
  if (!reduced.matches && bright > 0.01) {
    for (const [theta, f, r] of fragments) {
      const q = powering ? build : fade;
      const rad = side * (0.15 * f + 0.48 * q);
      ctx.globalAlpha = bright * (0.25 + 0.75 * f);
      ctx.fillStyle =
        battery.orange ? (r > .6 ? '#fff1c8' : '#ff8821') : battery.blue ? (r > .6 ? '#d3f6ff' : '#6cd3ff') : battery.red || (damage.heat && f < damage.heat * 0.17)
          ? r > 0.6
            ? '#ffac93'
            : '#ff1f32'
          : f < gold
            ? r > 0.6
              ? '#fff497'
              : '#ffbf16'
            : r > 0.6
              ? '#b6ffe0'
              : '#0bed99';
      ctx.beginPath();
      ctx.arc(
        rad * Math.cos(theta + q * 0.47),
        rad * Math.sin(theta + q * 0.47) - side * 0.063 * q,
        1.8 * r + 0.45,
        0,
        tau,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}
function renderRing(p, seconds) {
  const demo = mode === 'demo';
  const col = demo ? 0 : ((p.column % 32) + 32) % 32;
  const row = demo ? 4 : p.row + 4;
  const live = fidelity && !!frame;
  const limit = demo ? 0 : 0.6 - 0.34 * clamp(-p.face);
  const tilt = demo ? -0.12 : live ? clamp(p.tilt, -limit, limit) : (row - 4) * 0.15;
  const turn = live
    ? demo
      ? (demoX - 0.5) * 0.75
      : p.turn
    : demo
      ? Math.round((demoX - 0.5) * 9) / 12
      : (col * Math.PI) / 16;
  const size = demo
    ? clamp(p.size * 1.08, 88, 164) * (battery.red ? 1.4 : 1)
    : (p.diameter * (battery.red ? 64 : 42)) / 20;
  const light = battery.locked
    ? blink()
    : Math.max(0.49 * gold, clamp((recoveredUntil - performance.now()) / 1100), clamp(charge * 5));
  const baked = !live && !demo && worn?.naturalWidth === 5120;
  const readyDemo = !live && demo && demoViews?.naturalWidth === 1728;
  const front = demo ? 1 : clamp((Math.cos(turn) - 0.08) / 0.52);
  const d =
    readyDemo || baked || frame
      ? (size * (poseId() === 2 ? 15.22 : poseId() === 1 ? 14.43 : battery.blue ? (ringId === 2 ? 16.1 : 14.8) : 13.81)) / (battery.red ? 64 : 42)
      : 0;
  const dx = Math.sin(turn) * d * front,
    dy = Math.sin(tilt) * Math.cos(turn) * d * front;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);

  if (!demo) {
    // Contact shadow along the sides where the metal meets the finger.
    ctx.save();
    ctx.scale(1, 0.77);
    const shade = ctx.createRadialGradient(0, 0, size * 0.16, 0, 0, size * 0.365);
    shade.addColorStop(0, '#180c024a');
    shade.addColorStop(1, '#1b100000');
    ctx.fillStyle = shade;
    ctx.fillRect(-size * 0.39, -size * 0.39, size * 0.78, size * 0.78);
    ctx.restore();
  }
  if (front > 0) glow(0, 0, size * 0.62, front * (0.07 + light * 0.26));
  if (gold && !battery.yellow) ctx.filter = artFilter;
  if (baked) {
    ctx.drawImage(worn, col * 160, row * 160, 160, 160, -size / 2, -size / 2, size, size);
    if (battery.yellow) flowOverlay(worn, 0, 0, size, col * 160, row * 160, 160);
  } else if (readyDemo) {
    const idx = Math.min(8, Math.max(0, Math.round(turn * 12) + 4));
    ctx.drawImage(
      demoViews,
      idx * 192,
      !battery.locked && light > 0.5 ? 192 : 0,
      192,
      192,
      -size / 2,
      -size / 2,
      size,
      size,
    );
    if (battery.yellow)
      flowOverlay(demoViews, 0, 0, size, idx * 192, !battery.locked && light > 0.5 ? 192 : 0, 192);
  } else if ((battery.orange || battery.blue || battery.yellow) && !frame) {
    drawModel(front > .34 ? posters[0] : (posters[3] || posters[0]), 0, 0, size);
  } else if (frame || demo) {
    drawModel(
      modelImage(
        1,
        tilt,
        turn,
        0,
        live ? 0.08 + 0.45 * light : !battery.locked && light > 0.5 ? 0.53 : 0.08,
        live ? clamp(Math.ceil(size / 64) * 128, 384, 896) : 192,
        true,
      ),
      0,
      0,
      size,
    );
  }
  ctx.filter = 'none';
  if (front > 0 && !battery.yellow) cracks(ctx, dx, dy, size, front * gold, seconds);
  ctx.restore();
  if (charge > 0 && enabled) {
    const span = Math.min(p.size * 3.12, height * 0.665, width * (dual.active ? .58 : .91));
    drawPower(p, seconds, span, turn, dx, dy);
  }
  if (front === 0 || !light) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.translate(dx, dy);
  ctx.globalAlpha = front;
  if (light > 0) {
    const flicker = 0.92 + Math.sin(seconds * 15) * 0.08;
    ctx.globalCompositeOperation = 'screen';
    glow(0, 0, size * 0.68, light * 0.7 * flicker);
    glow(0, 0, size * 0.22, light);
    glow(0, 0, size * 0.085, light);
    glow(0, 0, size * 0.045, light);
    ctx.scale(1, 0.025);
    glow(0, 0, size * 0.95, light * 0.58);
  }
  ctx.restore();
}
function ambient(seconds) {
  for (const s of sparks) {
    const a = s.phase + seconds * s.speed;
    const x = s.x * width + Math.cos(a) * 8;
    const y = ((s.y + 1 - ((seconds * 0.03 * s.speed) % 1)) % 1) * height;
    const fade = Math.sin((Math.PI * y) / height);
    ctx.globalAlpha = (0.35 + 0.25 * Math.cos(a * 2)) * fade;
    ctx.fillStyle = lighting;
    ctx.fillRect(x, y, 1 + s.speed, 1 + s.speed);
  }
  ctx.globalAlpha = 1;
}
let lastTime = 0,
  lastPaint = -Infinity;
function tick(now) {
  if (!width || !height) {
    requestAnimationFrame(tick);
    return;
  }
  syncCommands();
  const elapsed = Math.max(0, now - lastTime);
  battery.advance(Math.min(elapsed, 500));
  const touching =
    mode === 'demo' ? { x: demoX * width, y: demoY * height } : mode === 'camera' ? pose : null;
  const ripe = damage.temper(
    ringId === 0 && !battery.converted && !battery.docked && !document.hidden,
    elapsed,
    touching,
    width,
    height,
  );
  if (ripe && !discovered) {
    discovered = true;
    syncAnomaly();
  }
  updateHue();
  if (
    !document.hidden &&
    guy &&
    !battery.converted &&
    battery.path === 'will' &&
    battery.stain >= 1 &&
    !battery.docked &&
    !station.returnAt &&
    !$('#dread').open
  )
    askFear();
  if (powering && enabled && !document.hidden && (mode === 'camera' || mode === 'demo'))
    battery.use(powerIndex(), Math.min(elapsed, 500));
  lastTime = now;
  damage.canvas.hidden = !inView || battery.docked;
  if (!inView && (mode === 'idle' || mode === 'model' || battery.docked)) {
    requestAnimationFrame(tick);
    return;
  }
  // With a stationary unpowered ring, no pixels have changed between
  // two detector results. Keep servicing input, but don't redraw duplicates.
  if (
    mode === 'camera' &&
    !dual.active && launch.start == null &&
    !fresh &&
    !powering &&
    !charge &&
    !gold &&
    !battery.locked &&
    !battery.docked &&
    now > recoveredUntil &&
    !damage.hits.length &&
    !pose?.closed &&
    now - lastInference < 600 &&
    now - lastPaint < 100
  ) {
    if (!video.requestVideoFrameCallback) latest = video.currentTime;
    scanLatest();
    requestAnimationFrame(tick);
    return;
  }
  lastPaint = now;
  visible = false;
  usingTool = false;
  ctx.clearRect(0, 0, width, height);
  const seconds = reduced.matches ? 0 : now * 0.001;
  // Commit the camera snapshot together with its own landmarks.
  if (mode === 'camera') {
    if (fresh) {
      const { width: w, height: h } = fresh;
      if (feedCanvas.width !== w || feedCanvas.height !== h) {
        feedCanvas.width = w;
        feedCanvas.height = h;
      }
      feedCanvas.getContext('2d', { alpha: false }).drawImage(fresh, 0, 0);
      fresh.close?.();
      fresh = null;
    }
    if (!video.requestVideoFrameCallback) latest = video.currentTime;
    scanLatest();
  }
  if (mode === 'camera' && now - lastInference > 600) {
    pose = null;
    dual.fit.reset();
    action.reset();
    fitter.reset();
    snaps.reset();
  }
  if (mode !== 'camera' && mode !== 'demo') voice.hidden = dismiss.hidden = true;
  if (mode !== 'camera') ambient(seconds);
  else effects.draw(ctx, width, height, feedCanvas, coverage, pose, now, charge, lighting);
  if (!battery.locked && !damage.canvas.hidden) {
    damage.canvas.style.opacity =
      choice === 6 && enabled ? String(1 - 0.86 * clamp(charge * 2)) : '';
    damage.draw(now);
  }
  if (mode === 'idle') showcase();
  if (mode === 'model') inspect();
  const demo = mode === 'demo';
  if (demo || mode === 'camera') {
    const auto = demo && previewEnd > now;
    const commanded = voiceUntil > now && (demo || !!pose);
    const index = powerIndex();
    if (waitForRelease && (demo ? !holding : !pose?.closed)) waitForRelease = false;
    const closed =
      !document.hidden &&
      !battery.locked &&
      !battery.docked &&
      !waitForRelease &&
      !$('#dread').open &&
      !battery.resisting &&
      !!(demo
        ? commanded || auto || holding
        : enabled
          ? action.update(
              index,
              commanded ? { ...pose, closed: true } : pose,
              charge,
              now,
              width,
              height,
            )
          : pose?.closed);
    const canWear = index === 5 && !action.helmet && action.face && closed && charge >= 0.94;
    dismiss.hidden =
      demo || !(canWear || action.helmet || action.mitts || (index === 10 && action.held));
    const dismissLabel = canWear ? 'Wear helmet' : 'Dismiss';
    if (dismiss.textContent !== dismissLabel) dismiss.textContent = dismissLabel;
    updateMic(closed);

    if (closed !== powering) {
      powering = closed;
      transitionFrom = charge;
      transitionAt = now;
      if (closed) {
        launch.reset();
        if (charge === 0) action.maskCenter = null;
        if (charge === 0) coverage.target = null;
        if (charge < 0.1) direction = (demo ? demoX : pose.x / width) > 0.55 ? -1 : 1;
        sound.energize(choice);
      } else {
        const flying = (demo || !!pose) && !battery.docked && !battery.locked && launch.release(now);
        sound.release(!flying && enabled && charge > 0.06);
        if (flying) {
          sound.cue('wind');
          transitionFrom = 0;
        }
      }
    }
    const duration = enabled
      ? index === vesselIndex
        ? 3000
        : barrier()
          ? 3200
          : sound.formationTime(choice)
      : 600;
    charge = clamp(
      transitionFrom + (now - transitionAt) * (closed ? 1 / duration : -1 / (enabled ? 800 : 350)),
    );
    document.body.classList.toggle(
      'rupture',
      index === vesselIndex && closed && enabled && charge > 0.025 && charge < 0.99 && !reduced.matches,
    );
    let text;
    if (demo) {
      const weight = 1 - Math.exp(-elapsed / 58);
      demoX = mix(demoX, targetX, weight);
      demoY = mix(demoY, targetY, weight);
      renderRing(
        {
          x: width * demoX,
          y: height * demoY,
          size: Math.min(width * 0.3, height * 0.227),
          angle: 0,
        },
        seconds,
      );
      text =
        auto && choice !== 6
          ? names[choice] + '  ·  Move to aim'
          : 'Move to aim  ·  Hold to project';
      if (dual.active) text = 'Second ring · Hold Space or use two touches';
      if (holding) text = throwable(index) ? 'Release to launch' : 'Release to dismiss';
    } else if (pose) {
      renderRing(pose, seconds);
      text = closed
        ? charge < 1
          ? barrier() && charge > 0.27
            ? 'Expanding…'
            : 'Forming…'
          : 'Open your hand to release'
        : 'Close your fist and hold';
    } else {
      text = 'Show your ring hand.';
      if (enabled && action.helmet && action.face && charge > 0) wear([action.face], seconds, 1, 0);
      if (enabled && charge > 0 && (action.mitts || action.held) && action.free) {
        const h = action.free;
        drawPower(
          { x: h.x, y: h.y, size: h.width, diameter: h.width * 0.3, angle: h.angle },
          seconds,
          Math.min(h.width * 3.12, height * 0.665, width * 0.91),
          0,
          0,
          0,
        );
      }
    }
    if (!demo && enabled && (pose || action.helmet || action.held || action.mitts))
      text = action.hint(index, charge) || text;
    if (!voice.hidden) {
      if (mic.error) text = mic.error;
      else if (mic.stream)
        text = demo
          ? auto
            ? 'Mic live · Tap mic to stop'
            : 'Speaking live · Release to stop'
          : 'Speaking live · Open your hand to stop';
      else if (mic.pending) text = 'Allow microphone access to speak';
      else if (mic.armed) text = demo ? 'Hold to speak' : 'Hold your ring fist closed to speak';
      else text = 'Enable mic · Start at low volume';
    }
    if (
      mode === 'camera' &&
      pose &&
      (pose.x < 0 || pose.x > width || pose.y < 0 || pose.y > height)
    )
      text = 'Move your hand toward the center';
    if (!enabled && (demo || pose)) text = 'Constructs off  ·  Ring only';
    if (mode === 'camera' && now < noteUntil && choice !== 6) text = names[choice] + ' selected';
    if (battery.resisting)
      text = battery.red
        ? 'Speak the Blue Lantern oath'
        : 'Recite the original oath at the lantern';
    if (now < recoveredUntil)
      text = waitForRelease ? 'Fully charged · Open your ring hand' : 'Ring fully charged';
    if (usingTool && index === 8)
      text = demo || action.held ? 'Swing or tap to smash' : 'Grab the hammer or tap to smash';
    if (usingTool && index === 11 && damage.hits.length)
      text = demo ? 'Aim or tap to repair' : 'Hold the drill tip over a crack';
    if (battery.docked)
      text = battery.manual ? 'Ring charging…' : 'Ring connected · Recite the oath below';
    if (hint.textContent !== text) hint.textContent = text;
  }
  if (launch.draw(ctx, now, width, height, projection, art, reduced.matches)) visible = true;
  else if (projection?.canvas.style.opacity) projection.canvas.style.opacity = '';
  if (dual.active && (demo || mode==='camera') && !document.hidden &&
      !battery.docked && !battery.resisting && !$('#dread').open) {
    dual.draw(ctx,now,elapsed,width,height,demo,enabled,reduced.matches,fidelity);
  } else if(dual.active) dual.reset();
  if (!usingTool) damage.clearTool();
  if (projection && !visible && !projection.canvas.hidden) projection.canvas.hidden = true;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// A bearer keeps their own ring while the station previews a target Corps.
const slotButtons = [$('#emerald'), $('#gardner'), $('#legacy')];
const originalThumbnails = slotButtons.map((el) => el.querySelector('img').src);
function pair(slot, choice = 0) {
  const open = slot >= 0;
  $('#pair').setAttribute('aria-expanded', open);
  $('#offhand').hidden = !open;
  const model = open ? visuals[battery.modelFor(slot)] : null;
  dual.equip(slot, choice, slotButtons[slot]?.querySelector('img'), model);
  action.reset();
  snaps.reset();
  if (mode === 'demo') targetX = open ? 0.26 : 0.5;
  if (!open) return;
  const rings = $('#pair-ring'),
    powers = $('#pair-power');
  rings.replaceChildren();
  slotButtons.forEach((el, i) => {
    if (i !== ringId) rings.add(new Option(el.title, i));
  });
  rings.value = slot;
  powers.replaceChildren(...dual.names.map((n, i) => new Option(n, i)));
  powers.value = choice;
}
$('#pair').onclick = () => pair(dual.active ? -1 : (ringId + 1) % 3);
$('#pair-ring').onchange = (e) => {
  pair(Number(e.target.value));
  if (mode === 'demo') e.target.blur();
};
$('#pair-power').onchange = (e) => {
  pair(dual.slot, Number(e.target.value));
  if (mode === 'demo') e.target.blur();
};
const lanternButtons = [...document.querySelectorAll('#lanterns button')];
function syncBrand() {
  syncAnomaly();
  const fear = battery.yellow,
    red = battery.red, blue = battery.blue, orange = battery.orange;
  names = sets[battery.groupFor(ringId)];
  document.body.classList.toggle('legacy', poseId() === 2);
  document.body.classList.toggle('gardner', poseId() === 1 || red || blue || orange);
  document.body.classList.toggle('avarice', orange);
  document.body.classList.toggle('hope', blue);
  document.body.classList.toggle('rage', red);
  slotButtons.forEach((button, i) => {
    const key = battery.slots[i],
      name = ['Hal Jordan', 'Guy Gardner', '2011'][i];
    const duplicate =
      key !== 'will' && battery.slots.indexOf(key) !== battery.slots.lastIndexOf(key);
    const label =
      key === 'will'
        ? name
        : duplicate
          ? ['Hal', 'Guy', '2011'][i] + (key === 'avarice' ? ' · Orange' : key === 'hope' ? ' · Blue' : key === 'rage' ? ' · Red' : ' · Gold')
          : key === 'avarice' ? 'Orange Lantern' : key === 'hope' ? 'Blue Lantern' : key === 'fear'
            ? 'Sinestro'
            : 'Red Lantern';
    button.lastChild.textContent = label;
    button.title = label === name ? name : name + ' · ' + label;
    button.setAttribute('aria-label', button.title);
    button.querySelector('img').src =
      key === 'avarice' ? './assets/avarice-idle.png?v=32' : key === 'hope' || key === 'fear' ? './assets/' + key + (i === 2 ? '2011' : '') + '-idle.png?v=31' : key === 'will' ? originalThumbnails[i] : './assets/' + key + '-idle.webp?v=31';
  });
  if (dual.active) pair(dual.slot,dual.choice);
  lanternButtons.forEach((button) => {
    const key = button.dataset.corps;
    button.hidden = !battery.available(key);
    button.setAttribute('aria-pressed', battery.target === key);
  });
  $('#lanterns').hidden = lanternButtons.filter((b) => !b.hidden).length < 2;
  $('#pledge').hidden = !battery.requiresOath || battery.docked;
  const link = $('.modelbar a');
  link.download = ringId === 2 ? 'Hal-Jordan-2011.glb' : guy ? 'Gardner.glb' : 'Hal-Jordan.glb';
  link.href =
    ringId === 2
      ? './models/GildedEmerald.glb?v=16'
      : guy
        ? './assets/Gardner.glb'
        : './assets/Emerald.glb?v=31';
  cards.forEach((card, i) => {
    card.lastChild.textContent = names[i];
    card.querySelector('.item').style.background =
      'url(' + art[powerIndex(i)].src + ') center / contain no-repeat';
  });
  document.body.classList.toggle('purifying', battery.purifying);
  $('[data-corps="will"]').lastChild.textContent =
    ringId === 1 && battery.unlocked.has('fear') ? 'Hal’s lantern' : 'Green';
  $('#purify').hidden = !battery.converted || blue || orange;
  $('#transform-now').hidden = !battery.canTransform;
  $('#purify').textContent = battery.purifying
    ? 'Cancel purification'
    : red
      ? 'Purify at the Blue lantern'
      : 'Purify ring at Hal’s lantern';
  $('#station-title').textContent = battery.purifying
    ? red
      ? 'Blue Lantern · Hope'
      : 'Hal’s lantern'
    : battery.converted && battery.target === 'will' ? 'Transform to Green' : 'Charge rings';
  const mark = orange ? './assets/avarice.svg' : blue ? './assets/hope.svg?v=31' : red ? './assets/rage.svg' : fear ? './assets/fear.svg?v=22' : './assets/mark.svg';
  const label = orange ? 'Orange Lantern' : blue ? 'Blue Lantern' : red ? 'Red Lantern' : fear ? 'Sinestro Corps' : 'Green Lantern';
  document.body.classList.toggle('sinestro', fear);
  document.body.classList.toggle('resisting', battery.resisting);
  document.title = label + (fear ? '' : ' Corps') + ' — Sector 2814';
  $('.brand').lastChild.textContent = label;

  for (const img of document.querySelectorAll('.brand img, #depleted img, dialog .eyebrow img'))
    img.src = mark;
  $('dialog .eyebrow').lastChild.textContent = label;
  const icon = $('link[rel=icon]');
  const nextIcon = icon.cloneNode();
  nextIcon.href = mark;
  icon.replaceWith(nextIcon);
  $('meta[name=theme-color]').content = orange ? '#241003' : blue ? '#031426' : red ? '#29060c' : fear ? '#281f06' : '#060b09';
  $('h1').textContent = orange ? "What's mine is mine" : blue ? 'In fearful day'  : red
    ? 'With blood and rage'
    : fear
      ? 'In blackest day'
      : guy
        ? 'In the blackest night'
        : 'In The brightest day';
  $('#oath-title').textContent =
    battery.target === 'avarice' ? 'Orange Lantern oath' : battery.target === 'hope'
      ? 'Blue Lantern oath'
      : battery.resisting
        ? 'Speak the original oath to reclaim your ring'
        : battery.target === 'rage'
          ? 'Red Lantern oath'
          : battery.target === 'fear'
            ? 'Sinestro Corps oath'
            : blue ? 'Green Lantern oath' : 'The oath';
  $('#oath').setAttribute('aria-label', $('#oath-title').textContent);
  $('#quick-charge').hidden = battery.requiresOath;
  pitch.textContent =
    battery.target === 'hope'
      ? red ? 'Speak the Blue Lantern oath to restore your ring.' : blue ? defaultPitch : 'Speak the Blue Lantern oath to join the Blue Lantern Corps.'
      : battery.resisting
        ? 'Return to the lantern and speak the original oath.'
        : defaultPitch;
  if (orange) {
    link.href = './assets/Avarice.glb?v=32';
    link.download = 'Orange-Lantern.glb';
  }
  if (blue) {
    link.href = ringId === 2 ? './assets/Hope2011.glb?v=31' : './assets/Hope.glb?v=31';
    link.download = ringId === 2 ? 'Blue-Lantern-2011.glb' : 'Blue-Lantern.glb';
  }
  if (red) {
    link.href = './assets/Rage.glb?v=31';
    link.download = 'Red-Lantern.glb';
  }
  if (fear) {
    const link = $('.modelbar a');
    link.download = ringId === 2 ? 'Sinestro2011.glb' : 'Sinestro.glb';
    link.href = './assets/' + link.download + '?v=31';
  }
  updateHue();
}
function askFear() {
  if (dialog.open) dialog.close();
  sleeping = false;
  talk.classList.remove('sleeping');
  menu(false);
  panel(false);
  resetPower();
  holding = false;
  previewEnd = 0;
  waitForRelease = true;
  damage.reset();
  challenge(answerFear);
  sound.warn();
}
async function answerFear(yes) {
  if (!$('#dread').open) return;
  sound.stopWarning();
  endChallenge();
  fullscreen(full);
  station.release();
  battery.chooseFear(yes);
  syncBrand();
  station.select(ringId, frame?.model);
  await dockRing();
}
function chooseLamp(key) {
  if (!battery.available(key))
    return notice(
      battery.red && !battery.cleansed[ringId]
        ? 'Only the Blue lantern can purify this ring.'
        : 'That lantern has not found you yet.',
    );
  if (key !== battery.target) {
    station.release();
    battery.choose(key);
    station.select(ringId, frame?.model);
    syncBrand();
  }
  $('#charge-link').click();
}
for (const button of lanternButtons) button.onclick = () => chooseLamp(button.dataset.corps);
$('#pledge').onclick = () => {
  if (!battery.docked) return dockRing();
  if (!battery.oath.active) battery.oath.start();
};
async function dockRing() {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  if (full) fullscreen(false);
  if (station.returnAt) station.release();
  station.prepare();
  $('#station').scrollIntoView({ block: 'center', behavior: 'instant' });
  station.connect();
  syncCommands();
}
$('#purify').onclick = () => {
  if (!battery.converted || battery.blue || battery.orange) return;
  station.release();
  battery.choose(battery.purifying ? battery.current : battery.red ? 'hope' : 'will');
  syncBrand();
  station.select(ringId, frame?.model);
  if (battery.purifying) dockRing();
  else station.focus();
};
const corpsNames = {
  will: 'Green',
  fear: 'Sinestro',
  rage: 'Red',
  hope: 'Blue',
  avarice: 'Orange',
};
function advise(query) {
  const name = names[choice] || 'Unknown signal';
  const pairName = dual.active ? ' and ' + dual.names[dual.choice] : '';
  let response;
  if (query === 'time remaining') {
    const indices = dual.active ? [powerIndex(), dual.index] : [powerIndex()];
    response =
      'About ' +
      battery.secondsLeft(indices) +
      ' seconds of continuous use with ' +
      name +
      pairName +
      '.';
  } else if (query === 'which construct') {
    response = 'Selected ' + name + pairName + '.';
  } else if (query === 'list lanterns') {
    response =
      'Available lanterns include ' +
      Object.keys(corpsNames)
        .filter((k) => battery.available(k))
        .map((k) => corpsNames[k])
        .join(', ') +
      '.';
  } else if (query === 'what should i do') {
    if (battery.locked || battery.left < 15)
      response = 'Low reserve. Say quick charge at your current lantern.';
    else if (battery.red && !battery.cleansed[ringId])
      response = 'Purify at Blue once to open other transfers for this ring.';
    else if (battery.canTransform)
      response =
        'Dock and recite the ' + corpsNames[battery.target] + ' oath or say transform now.';
    else if (throwable(powerIndex()))
      response =
        'Hold ' +
        name +
        ' to form it. ' +
        ([20, 28].includes(powerIndex())
          ? 'Sweep sideways and release to throw.'
          : 'Open your fist or say launch.');
    else if (dual.active)
      response =
        'Close either fist to project. In demo hold Space for ' + dual.names[dual.choice] + '.';
    else if (battery.left === 100 && !battery.unlocked.has('avarice'))
      response = 'Power is full. Charging again may attract something hungry.';
    else response = 'Try dual wield. Choose a second ring and close each fist independently.';
  } else {
    response =
      slotButtons[ringId].title +
      (dual.active ? ' paired with ' + slotButtons[dual.slot].title : '') +
      '. ' +
      Math.ceil(battery.left) +
      ' percent remaining. ' +
      name +
      pairName +
      ' selected.';
  }
  $('#answer').textContent = response;
  $('#advisor').hidden = false;
  $('#ask').setAttribute('aria-expanded', 'true');
  notice(response);
  if (!battery.oath.active) sound.answer(response);
}
$('#ask').onclick = () => {
  if ($('#advisor').hidden) return advise('system status');
  $('#advisor').hidden = true;
  $('#ask').setAttribute('aria-expanded', 'false');
  sound.stopReply();
};
for (const button of document.querySelectorAll('[data-query]'))
  button.onclick = () => advise(button.dataset.query);
let noticeTimer;
function notice(message) {
  clearTimeout(noticeTimer);
  const el = $('#feedback');
  el.hidden = !message;
  el.textContent = message;
  noticeTimer = setTimeout(() => (el.hidden = true), 3200);
}
function voiceGuide() {
  menu(false);
  $('#title').textContent = 'Voice guide';
  const body = $('#details');
  body.replaceChildren();
  function row(title, copy) {
    const p = document.createElement('p'),
      heading = document.createElement('strong');
    heading.textContent = title;
    p.append(heading, document.createElement('br'), copy);
    body.append(p);
  }
  row(
    'Speak one command at a time',
    'Say “scroll down” to read more or “close” to go back. If prompted, allow microphone access and tap the page once.',
  );
  for (const [title, ...list] of voiceGroups) {
    row(
      title,
      list
        .map(([name]) => name)
        .filter((n) => !(battery.blue || battery.orange) || !['purify ring', 'cancel purification'].includes(n))
        .filter((n) => !['blue ring','blue lantern'].includes(n) || battery.unlocked.has('hope') || (battery.red && n === 'blue lantern'))
        .filter((n) => !n.startsWith('orange ') || battery.available('avarice'))
        .filter((n) => !['red ring', 'red lantern'].includes(n) || battery.available('rage'))
        .join('  ·  '),
    );
    if (title === 'Constructs') {
      row(
        'Summon by name or number',
        'Say “construct one” through “construct six” for your current ring. Say “hold construct” to keep it active until “release”. Aim in demo mode. In camera mode show your hand to place the ring.',
      );
      sets.forEach((list, i) =>
        (i !== 6 || battery.unlocked.has('avarice')) && (i !== 4 || battery.unlocked.has('rage')) && (i !== 5 || battery.unlocked.has('hope')) &&
          row(['Hal Jordan', 'Guy Gardner', '2011', 'Sinestro Corps', 'Red Lantern', 'Blue Lantern', 'Orange Lantern'][i], list.join('  ·  ')),
      );
    }
    if (title === 'Charging')
      row(
        'At the lantern',
        '“Charge ring” docks for a spoken oath. “Quick charge” works within your current Corps. Say “pause charging” or “disconnect” while reciting.',
      );
    if (title === 'Settings')
      row(
        'Listening',
        '“Pause commands” leaves the mic listening for “resume commands”. “Voice commands off” stops command listening until you tap the mic again.',
      );
    if (title === 'Megaphone')
      row(
        'While broadcasting',
        'Start commands with “ring”, for example “ring volume down”. You can always say “release”.',
      );
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$('#voice-help').onclick = voiceGuide;
let sleeping = false;
function scrollStage() {
  if (!full) stage.scrollIntoView({ block: 'center', behavior: 'instant' });
}
function enterMode(next) {
  if (mode !== next) {
    if (mode !== 'idle') stop();
    $({ demo: '#demo', model: '#inspect', camera: '#start' }[next]).click();
  }
  scrollStage();
}
function readjust(key, value) {
  const input = $('#' + key);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function voiceClose() {
  if (dialog.open) return dialog.close();
  if (!quality.hidden) return menu(false);
  if (!$('#settings').hidden) return panel(false);
  if (battery.docked) return station.release();
  if (full) return $('#expand').click();
  if (mode !== 'idle') return stop();
  scrollStage();
}
function execute(words) {
  if (document.hidden) return;
  const s = commandName(words);
  if (s === 'voice commands off') {
    if (wanted) talk.click();
    return;
  }
  if (sleeping) {
    if (s === 'resume commands') {
      sleeping = false;
      talk.classList.remove('sleeping');
      notice('Voice commands resumed');
    }
    return;
  }
  if ($('#dread').open) {
    if (s === 'yes' || s === 'no') answerFear(s === 'yes');
    return;
  }
  // Don't interpret an amplified conversation as a series of commands.
  if (
    mic.stream &&
    !/^ring /i.test(words) &&
    ![
      'release',
      'mic off',
      'volume up',
      'volume down',
      'mute sound',
      'stop camera',
      'exit demo',
      'voice commands off',
    ].includes(s)
  )
    return;

  if (s === 'pause commands') {
    sleeping = true;
    talk.classList.add('sleeping');
    notice('Paused · Say “resume commands”');
    return;
  }
  if (s === 'resume commands') return;
  if (s === 'close') return voiceClose();
  if (s === 'scroll down' || s === 'scroll up') {
    const area = dialog.open ? dialog : document.scrollingElement;
    area.scrollBy({
      top: area.clientHeight * 0.72 * (s === 'scroll up' ? -1 : 1),
      behavior: reduced.matches ? 'instant' : 'smooth',
    });
    return;
  }
  if (s === 'voice guide') return voiceGuide();
  if (
    [
      'system status',
      'time remaining',
      'what should i do',
      'which construct',
      'list lanterns',
    ].includes(s)
  )
    return advise(s);
  if (s === 'single ring') {
    pair(-1);
    return notice('Single ring');
  }
  if (
    [
      'dual wield',
      'switch second ring',
      'hold second',
      'release second',
      'next second construct',
    ].includes(s) ||
    s.startsWith('second construct ')
  ) {
    if (s === 'release second') {
      dual.command = false;
      dual.wait = true;
      return;
    }
    if (!dual.active) pair((ringId + 1) % 3);
    else if (s === 'switch second ring') pair(3 - ringId - dual.slot);
    const index = slots.indexOf(s.slice(7));
    if (index >= 0) pair(dual.slot, index);
    if (s === 'next second construct') pair(dual.slot, (dual.choice + 1) % 6);
    if (s === 'hold second') {
      if (!enabled) $('#toggle').click();
      if (mode !== 'camera' && mode !== 'demo') enterMode('demo');
      dual.wait = false;
      dual.command = true;
    }
    return notice(
      'Second ring · ' + slotButtons[dual.slot].title + ' · ' + dual.names[dual.choice],
    );
  }
  if (dialog.open) dialog.close();
  if (s === 'help' || s === 'gesture guide') {
    menu(false);
    info(s === 'gesture guide');
    dialog.scrollTop = 0;
    return;
  }
  if (s === 'go home') {
    if (full) $('#expand').click();
    station.release();
    if (mode !== 'idle') stop();
    menu(false);
    panel(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (
    (s === 'stop camera' && (mode === 'camera' || mode === 'loading')) ||
    (s === 'exit demo' && mode === 'demo')
  )
    return stop();
  if (['green lantern', 'yellow lantern', 'red lantern', 'blue lantern', 'orange lantern'].includes(s))
    return chooseLamp(
      {
        'orange lantern': 'avarice',
        'blue lantern': 'hope',
        'green lantern': 'will',
        'yellow lantern': 'fear',
        'red lantern': 'rage',
      }[s],
    );
  if (s === 'show lantern') return $('#charge-link').click();
  if (s === 'back to ring') return $('#back-to-ring').click();
  if (s === 'disconnect') return station.release();
  if (s === 'cancel purification') {
    if (battery.purifying) $('#purify').click();
    return;
  }
  if (s === 'pause oath') {
    if (battery.oath.active) battery.oath.stop();
    return;
  }
  if (s === 'transform now') {
    if (!battery.canTransform) return notice('Choose a different available lantern first.');
    $('#charge-link').click();
    $('#transform-now').click();
    return;
  }
  if (s === 'quick charge') {
    if (battery.requiresOath) {
      station.focus();
      return;
    }
    $('#charge-link').click();
    $('#quick-charge').click();
    return;
  }
  if (s === 'start oath' || s === 'charge ring') {
    if (!battery.docked) return dockRing();
    if (station.returnAt) return;
    if (!battery.manual && !battery.oath.active) battery.oath.start();
    return;
  }
  if (s === 'purify ring') {
    if (battery.orange) return notice('Choose another lantern to transform.');
    if (battery.blue) return notice('Blue rings are immune to purification.');
    if (!battery.converted) return notice('This ring already belongs to the Green Lantern Corps.');
    if (!battery.purifying) return $('#purify').click();
    if (!battery.docked) return dockRing();
    return;
  }
  if (s === 'charge') {
    sound.report('level', battery.left);
    return notice('Ring charge · ' + Math.ceil(battery.left) + '%');
  }
  if (s === 'mute sound' || s === 'enable sound') {
    if (sound.isMuted() !== (s === 'mute sound')) $('#audio').click();
    return;
  }
  if (s === 'full screen' || s === 'exit full screen') {
    if (!full && s === 'full screen') fullscreen(true);
    else if (full && s === 'exit full screen') $('#expand').click();
    return;
  }
  if (s === 'open settings' || s === 'close settings') {
    if (!full && s === 'open settings') window.scrollTo({ top: 0, behavior: 'instant' });
    return menu(s === 'open settings');
  }
  if (s === 'fidelity' || s === 'optimized') {
    const value = s === 'fidelity' ? 'fidelity' : 'optimised';
    quality.querySelector('[value=' + value + ']').click();
    menu(false);
    notice(s === 'fidelity' ? 'Fidelity graphics' : 'Optimised graphics');
    return;
  }
  if (s === 'release' || s === 'release both') {
    if (s === 'release both') { dual.command = false; dual.wait = true; }
    voiceUntil = previewEnd = 0;
    holding = false;
    action.dismiss();
    waitForRelease = true;
    return;
  }
  if (s === 'yes' || s === 'no' || mode === 'loading') return;
  if (s === 'show constructs') {
    if (full) $('#expand').click();
    return $('.choices').scrollIntoView({ block: 'center' });
  }
  if (
    s === 'switch ring' ||
    s === 'hal jordan' ||
    s === 'guy gardner' ||
    s === 'twenty eleven' ||
    s === 'orange ring' || s === 'blue ring' || s === 'yellow ring' ||
    s === 'red ring'
  ) {
    if (s === 'orange ring' || s === 'blue ring' || s === 'red ring' || s === 'yellow ring') {
      const key = s === 'orange ring' ? 'avarice' : s === 'blue ring' ? 'hope' : s === 'red ring' ? 'rage' : 'fear',
        index = battery.slots.indexOf(key);
      if (index < 0) return chooseLamp(key);
      switchRing(index);
      scrollStage();
      return;
    }
    switchRing(
      s === 'switch ring'
        ? (ringId + 1) % 3
        : s === 'hal jordan'
          ? 0
          : s === 'twenty eleven'
            ? 2
            : 1,
    );
    scrollStage();
    return;
  }
  if (s === 'inspect ring') return enterMode('model');
  if (s === 'try demo') return enterMode('demo');
  if (s === 'activate ring') return enterMode('camera');
  if (s === 'save model') return $('.modelbar a').click();
  const modelActions = { 'zoom in': '#more', 'zoom out': '#less', 'front view': '#reset' };
  if (
    Object.hasOwn(modelActions, s) ||
    ['side view', 'back view', 'rotate left', 'rotate right', 'rotate up', 'rotate down'].includes(
      s,
    )
  ) {
    enterMode('model');
    if (modelActions[s]) return $(modelActions[s]).click();
    if (s === 'side view' || s === 'back view') {
      pitch3d = 0;
      yaw = s === 'side view' ? Math.PI / 2 : Math.PI;
      return;
    }
    if (s === 'rotate left' || s === 'rotate right') yaw += s === 'rotate left' ? -0.5 : 0.5;
    else pitch3d += s === 'rotate up' ? -0.4 : 0.4;
    return;
  }
  if (s === 'close fit') return panel(false);
  const fingers = { 'index finger': 5, 'middle finger': 9, 'ring finger': 13, 'little finger': 17 };
  if (
    Object.hasOwn(fingers, s) ||
    [
      'ring fit',
      'reset fit',
      'bigger ring',
      'smaller ring',
      'position up',
      'position down',
    ].includes(s)
  ) {
    if (mode !== 'camera') return notice('Say “start camera” to adjust ring fit.');
    scrollStage();
    menu(false);
    panel(true);
    if (s === 'reset fit') return $('#restore').click();
    if (fingers[s]) return readjust('finger', fingers[s]);
    if (s === 'ring fit') return;
    const key = s.startsWith('position') ? 'position' : 'size';
    return readjust(key, fit[key] + (['bigger ring', 'position up'].includes(s) ? 5 : -5));
  }
  if (s === 'volume up' || s === 'volume down') {
    readjust('volume', +volume.value + (s === 'volume up' ? 5 : -5));
    return notice('Megaphone · ' + volume.value + '%');
  }
  if (s === 'mic on' || s === 'mic off') {
    if (s === 'mic off') {
      mic.reset();
      micOff = true;
    } else if (powerIndex() === 1 && !mic.armed) micButton.click();
    else if (powerIndex() !== 1) notice('Select Megaphone first.');
    return;
  }
  if (battery.docked || battery.resisting || battery.locked) return $('#charge-link').click();
  if (s === 'constructs on' || s === 'constructs off') {
    if (enabled !== (s === 'constructs on')) $('#toggle').click();
    return;
  }
  if (s === 'wear helmet') {
    if (powerIndex() === 5 && action.face && charge >= 0.94) action.helmet = true;
    else notice('Form the muzzle and show your face.');
    return;
  }
  if (s === 'grab tool') {
    if ([7, 8, 10].includes(powerIndex()) && action.free && action.floating && charge > 0.72) {
      action.held = {
        time: performance.now(),
        angle: action.free.angle,
        reach: height * 0.64,
        byVoice: true,
      };
      action.opening = null;
    } else notice('Form the tool and show your free hand.');
    return;
  }
  if (s === 'smash' || s === 'repair') {
    const box = stage.getBoundingClientRect(),
      now = performance.now();
    if (powerIndex() === 8 && s === 'smash' && powering) {
      damage.smash(
        {
          x: box.left + box.width * (mode === 'demo' ? targetX : 0.5),
          y: box.top + box.height * (mode === 'demo' ? targetY : 0.5),
        },
        now,
      );
    } else if (powerIndex() === 11 && s === 'repair' && powering) {
      const hit = damage.hits.find((h) => !h.repairing);
      if (hit) damage.repair(damage.locate(hit, box), now, true);
    } else notice(s === 'smash' ? 'Form the hammer first.' : 'Form the drill first.');
    return;
  }
  if (s.startsWith('aim ') || s === 'center ring') {
    if (mode !== 'demo') enterMode('demo');
    if (s === 'center ring') {
      targetX = 0.5;
      targetY = 0.54;
    }
    if (s === 'aim up' || s === 'aim down')
      targetY = clamp(targetY + (s === 'aim up' ? -0.1 : 0.1), 0.12, 0.73);
    if (s === 'aim left' || s === 'aim right')
      targetX = clamp(targetX + (s === 'aim left' ? -0.12 : 0.12), 0.08, 0.92);
    return;
  }
  if (s === 'hold construct') {
    if (!enabled) $('#toggle').click();
    if (mode !== 'demo' && mode !== 'camera') enterMode('demo');
    action.dismissed = false;
    voiceUntil = Infinity;
    waitForRelease = false;
    return notice('Holding · Say “release” to stop');
  }
  const aliases = {
    axe: 'war axe',
    'battle ax': 'war axe',
    ax: 'war axe',
    star: battery.blue ? 'guiding star' : 'throwing star',
    dove: 'peace dove',
    heart: 'healing heart',
    lotus: 'lotus bloom',
    tree: 'tree of life',
    'light house': 'lighthouse',
    snake: 'cobra',
    sickle: 'scythe',
    car: 'hot rod',
    jet: 'twin jets',
    jets: 'twin jets',
    orb: 'energy orb',
    wall: 'brick wall',
    blades: 'twin blades',
    sword: 'blade',
    finger: 'the finger',
    mittens: 'oven mitts',
    mitts: 'oven mitts',
    gloves: 'oven mitts',
    glove: 'oven mitts',
  };
  const name = aliases[s] || s;
  let number;
  if (s === 'construct seven' && !anomaly.hidden) number = 6;
  else if (slots.includes(s)) number = slots.indexOf(s);
  else if (s === 'next' || s === 'next construct') number = choice + 1;
  else if (s === 'previous' || s === 'previous construct') number = choice - 1;
  else if (s === 'surprise me') number = choice + 1 + Math.floor(Math.random() * 5);
  else {
    const group = sets.findIndex((list) => list.some((n) => n.toLowerCase() === name));
    if (group < 0) return;
    if (!names.some((n) => n.toLowerCase() === name)) {
      const slot = battery.slots.findIndex((_, i) => battery.groupFor(i) === group);
      if (slot < 0) return notice('That construct needs a different ring.');
      switchRing(slot);
    }
    number = names.findIndex((n) => n.toLowerCase() === name);
  }
  if (!enabled) $('#toggle').click();
  select(number);
  if (mode !== 'camera' && mode !== 'demo') enterMode('demo');
  if (!full) stage.scrollIntoView({ block: 'center', behavior: 'instant' });
  voiceUntil = performance.now() + 5200;
  waitForRelease = false;
  if (choice !== 6) notice(names[choice] + (mode === 'camera' && !pose ? ' · Show your hand' : ''));
}
const talk = $('#talk');
let wanted = true,
  paused = false;
try {
  wanted = localStorage.getItem('lantern-voice') !== 'off';
} catch {}
// The oath recognizer handles its own small vocabulary while reciting.
battery.oath.onCommand = (words) => {
  if (wanted && !sleeping) execute(words);
};
const commands = new Commands(sets.flat(), execute, (enabled, message) => {
  if (!enabled && !paused) wanted = false;
  talk.setAttribute('aria-pressed', String(wanted));
  talk.title = message || (wanted ? 'Voice commands paused' : 'Enable voice commands');
  talk.setAttribute('aria-label', wanted ? 'Turn voice commands off' : 'Enable voice commands');
  talk.classList.toggle('listening', enabled && !!commands.pump);
  if (message && !$('#dread').open) notice(message);
});
mic.commandStream = () => commands.stream;
function syncCommands() {
  const suspended = document.hidden || battery.oath.active;
  paused = suspended;
  if (!wanted || suspended) {
    if (commands.enabled) commands.stop();
  } else if (!commands.enabled) commands.start();
}
talk.onclick = () => {
  sleeping = false;
  talk.classList.remove('sleeping');
  wanted = !wanted;
  try {
    localStorage.setItem('lantern-voice', wanted ? 'on' : 'off');
  } catch {}
  talk.setAttribute('aria-pressed', String(wanted));
  if (!wanted) {
    if (battery.oath.active) battery.oath.stop();
    notice('Voice commands off');
  }
  syncCommands();
};
for (const event of ['pointerdown', 'keydown'])
  document.addEventListener(event, activateAudio, { once: true, capture: true });
document.addEventListener('visibilitychange', syncCommands);
window.addEventListener('pagehide', () => {
  paused = true;
  commands.stop();
});
window.addEventListener('pageshow', syncCommands);
syncBrand();
talk.setAttribute('aria-pressed', String(wanted));
syncCommands();
