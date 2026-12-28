// A separate 16:9 capture surface. Only camera pixels and effect layers cross
// into the window. The microphone, controls and other browser tabs stay out.
export class CallOutput {
  constructor(stage, button, start, shortcut) {
    Object.assign(this, { stage, button, start, shortcut });
    this.last = -Infinity;
    window.addEventListener('pagehide', () => this.close());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.ctx) {
        this.ctx.resetTransform();
        this.ctx.clearRect(0, 0, 1280, 720);
      }
    });
  }
  settings(dialog) {
    dialog.querySelector('#title').textContent = 'Video call filter';
    const body = dialog.querySelector('#details');
    body.innerHTML = `
      <p>Send the ring and constructs to FaceTime, Zoom or Meet on your Mac. The output window shows only the video, with the mirror effect reversed.</p>
      <ol class="call-steps">
        <li>Open the output below and allow camera access. Use your physical camera in the browser.</li>
        <li>In <a href="https://obsproject.com/download" target="_blank" rel="noopener noreferrer">OBS Studio</a>, add <b>macOS Screen Capture</b>. Choose <b>Window Capture</b> and select <b>Lantern Camera Output</b>. Crop the title bar if needed.</li>
        <li>Click <b>Start Virtual Camera</b>. Allow the camera extension in macOS if prompted. In FaceTime’s Video menu or your calling app’s camera settings, choose <b>OBS Virtual Camera</b>.</li>
      </ol>
      <p>Keep this tab visible and both windows open. Use your usual call microphone. Turn off voice commands for private conversations.</p>
      <button class="pill primary" id="open-output"></button>
      <p role="status" id="output-error" hidden></p>`;
    const toggle = body.querySelector('#open-output');
    toggle.textContent = this.ctx ? 'Close output' : 'Open camera output';
    toggle.onclick = () => {
      if (this.ctx) {
        this.close();
        dialog.close();
        return;
      }
      const view = window.open('', '_blank', 'popup=yes,width=1280,height=720');
      if (!view) {
        const note = body.querySelector('#output-error');
        note.hidden = false;
        note.textContent = 'Allow pop-ups for this site, then try again.';
        return;
      }
      // Reset any model/demo session before assigning the new window.
      const problem = this.start();
      if (problem) {
        view.close();
        const note = body.querySelector('#output-error');
        note.hidden = false;
        note.textContent = problem;
        return;
      }
      dialog.close();
      const doc = view.document;
      doc.title = 'Lantern Camera Output';
      doc.body.style.cssText = 'background:black;margin:0;overflow:hidden;cursor:none';
      const target = doc.createElement('canvas');
      target.width = 1280;
      target.height = 720;
      target.style.cssText = 'display:block;width:100vw;height:100vh;object-fit:contain';
      doc.body.append(target);
      this.view = view;
      this.ctx = target.getContext('2d', { alpha: false });
      this.stage.classList.add('broadcasting');
      this.button.querySelector('span').textContent = 'Output on';
      view.addEventListener('pagehide', () => {
        if (this.view === view) this.close(false);
      });
      view.addEventListener('keydown', (e) => {
        if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
        if (e.key === 'Escape') this.close();
        else this.shortcut(e.key.toLowerCase());
      });
    };
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  close(closeWindow = true) {
    const view = this.view;
    this.ctx = this.view = null;
    this.stage.classList.remove('broadcasting');
    this.button.querySelector('span').textContent = 'Set up ↗';
    if (closeWindow && view && !view.closed) view.close();
  }
  draw(now, w, h, feed, overlay, projection, fractures) {
    if (!this.ctx || now - this.last < 32) return;
    if (this.view.closed) return this.close();
    if (!feed.width || !feed.height || !w || !h || document.hidden) return;
    this.last = now;
    const c = this.ctx,
      k = Math.max(w / feed.width, h / feed.height);
    const scale = Math.max(1280 / w, 720 / h);
    c.setTransform(scale, 0, 0, scale, (1280 - w * scale) / 2, (720 - h * scale) / 2);
    c.drawImage(
      feed,
      (w - feed.width * k) / 2,
      (h - feed.height * k) / 2,
      feed.width * k,
      feed.height * k,
    );
    c.translate(w, 0);
    c.scale(-1, 1);
    c.drawImage(overlay, 0, 0, w, h);
    const layer = projection?.canvas;
    if (layer && !layer.hidden && layer.width && layer.height) {
      c.save();
      const m = new DOMMatrix(getComputedStyle(layer).transform);
      c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      c.globalAlpha = Number(layer.style.opacity || 1);
      if (layer.gripMask && layer.style.maskImage !== 'none') {
        const { x, y, r } = layer.gripMask;
        this.grip ??= document.createElement('canvas');
        const grip = this.grip;
        if (grip.width !== layer.width || grip.height !== layer.height) {
          grip.width = layer.width;
          grip.height = layer.height;
        }
        const g = grip.getContext('2d');
        g.globalCompositeOperation = 'copy';
        g.drawImage(layer, 0, 0);
        g.globalCompositeOperation = 'destination-out';
        const mask = g.createRadialGradient(x, y, r * 0.74, x, y, r);
        mask.addColorStop(0, 'black');
        mask.addColorStop(1, 'transparent');
        g.fillStyle = mask;
        g.fillRect(x - r, y - r, r * 2, r * 2);
        c.drawImage(grip, 0, 0);
      } else c.drawImage(layer, 0, 0);
      c.restore();
    }
    if (fractures.isConnected && !fractures.hidden && fractures.width && fractures.height) {
      c.save();
      c.globalAlpha = Number(fractures.style.opacity || 1);
      c.drawImage(fractures, 0, 0, w, h);
      c.restore();
    }
  }
}
