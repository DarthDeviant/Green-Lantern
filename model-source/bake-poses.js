// Select the ring on the served app page before importing this module.
import { initRing } from '../ring.js';
const classes = document.body.classList;
const id = classes.contains('legacy') ? 2 : Number(classes.contains('gardner'));
const name = ['hal', 'guy', 'legacy'][id];
const render = await initRing(id);
function save(canvas, filename) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
const poses = [
  [-0.48, -0.56, -0.03, 0.29],
  [-0.83, 0.52, -0.07, 0.13],
  [-0.58, -0.55, 0, 0.09],
];
save(render(...poses[id], 768), id ? name + '-idle.png' : 'hero.png');
const demo = document.createElement('canvas');
demo.width = 192 * 9;
demo.height = 384;
const ctx = demo.getContext('2d');
for (let row = 0; row < 2; ++row) {
  for (let col = -4; col <= 4; ++col) {
    const view = render(-0.12, col / 12, 0, row ? 0.53 : 0.08, 192, true);
    ctx.drawImage(view, 192 * (col + 4), 192 * row);
  }
}
save(demo, name + '-demo.png');
