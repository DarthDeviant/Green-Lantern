// The entire interface is covered by a single accessible question. Echo the text
// at each visible label's coordinates without replacing or cloning its controls.
const $ = (s) => document.querySelector(s);
const dread = $('#dread'),
  echoes = $('.echoes');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const slots = [];
export function challenge(answer) {
  if (dread.open) return;
  const question = $('#question').textContent;
  const walker = document.createTreeWalker($('.shell'), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent.trim() || node.parentNode.closest('script,style,svg,[hidden]')) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    const echo = document.createElement('span');
    echo.textContent = question;
    echo.style.cssText =
      'top:' +
      r.top +
      'px;left:' +
      r.left +
      'px;font-size:' +
      Math.min(39, Math.max(11, r.height * 0.64)) +
      'px;animation-delay:-' +
      Math.random() * 5 +
      's';
    echoes.append(echo);
  }
  for (const id of ['#talk', '#audio']) {
    const marker = document.createComment('control');
    $(id).before(marker);
    slots.push([marker, $(id)]);
    $('#fear-controls').append($(id));
  }
  dread.oncancel = (e) => e.preventDefault();
  $('#accept').onclick = () => answer(true);
  $('#resist').onclick = () => answer(false);
  dread.showModal();
  $('#question').tabIndex = -1;
  $('#question').focus({ preventScroll: true });
}
export function endChallenge() {
  dread.close();
  echoes.replaceChildren();
  for (const [marker, button] of slots.splice(0)) marker.replaceWith(button);
}

export function blast(yellow, red = false, atStation = false, blue = false, orange = false) {
  const c = document.createElement('canvas');
  c.id = 'blast';
  c.setAttribute('aria-hidden', 'true');
  const w = (c.width = innerWidth),
    h = (c.height = innerHeight);
  (document.fullscreenElement || document.querySelector('.expanded') || document.body).append(c);
  const g = c.getContext('2d'),
    color = orange ? '#ff8f19' : blue ? '#78d8ff' : red ? '#ff1029' : yellow ? '#ffce03' : '#14ff65';
  const box = $(!atStation && (yellow || red) ? '#ring-hit' : '#charger').getBoundingClientRect();
  const x = box.width && box.left > 0 ? box.x + box.width / 2 : w * 0.5;
  const y =
    box.width && box.bottom > 0 && box.top < h
      ? Math.min(h * 0.74, box.y + box.height * 0.5)
      : h * 0.44;
  const start = performance.now(),
    radius = Math.hypot(w, h);
  const sparks = Array.from({ length: 150 }, () => [
    Math.random() * 6.283,
    Math.random() * 0.76 + 0.23,
    Math.random() * 3,
  ]);
  function paint(now) {
    const t = Math.max(0, (now - start) / (reduced.matches ? 560 : 1380));
    if (t >= 1) {
      c.remove();
      return;
    }
    const r = reduced.matches ? radius * 0.7 : radius * (0.021 + t ** 1.55);
    g.clearRect(0, 0, w, h);
    const light = g.createRadialGradient(x, y, 0, x, y, r * 1.32);
    light.addColorStop(0, '#ffffec');
    light.addColorStop(0.16, color + 'cb');
    light.addColorStop(0.68, color + '31');
    light.addColorStop(0.751, color + 'b8');
    light.addColorStop(0.768, '#ffffd9');
    light.addColorStop(0.79, color + '85');
    light.addColorStop(1, color + '00');
    g.globalAlpha = (1 - t) ** 1.36 * (reduced.matches ? 0.47 : 1);
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    if (!reduced.matches)
      for (const [a, s, b] of sparks) {
        const u = Math.cos(a) * s * r * 1.4,
          v = Math.sin(a) * s * r * 1.4;
        g.beginPath();
        g.moveTo(x + 0.82 * u, y + 0.82 * v);
        g.lineTo(x + u, y + v);
        g.lineWidth = b;
        g.strokeStyle = b > 2 ? color : '#fffce4';
        g.stroke();
      }
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
