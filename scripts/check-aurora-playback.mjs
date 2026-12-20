import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const compare of [true, false]) {
    const p = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 810 },
      serviceWorkers: 'block',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|webgl/i.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      localStorage.setItem('graphics-quality', 'detailed');
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          const a = s.getObjectByName('ganymede-aurora');
          if (a?.parent.material.map) window.ribbon = a;
        };
      });
      // Read the lit globe immediately after the composer's fullscreen pass.
      // Reading after compositing can itself return black on a discarded buffer.
      window.stats = { frames: 0, dark: [], lost: 0 };
      document.addEventListener('webglcontextlost', () => window.stats.lost++, true);
      const proto = WebGL2RenderingContext.prototype;
      const row = new Uint8Array(128 * 4);
      for (const name of ['drawArrays', 'drawElements']) {
        const draw = proto[name];
        proto[name] = function (...args) {
          draw.apply(this, args);
          if (
            !window.sampling ||
            !this.canvas.matches('[data-solar-canvas] canvas') ||
            this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)
          )
            return;
          this.readPixels(
            this.drawingBufferWidth / 2 - 64,
            this.drawingBufferHeight / 2,
            128,
            1,
            this.RGBA,
            this.UNSIGNED_BYTE,
            row,
          );
          const frame = ++window.stats.frames;
          if (!row.some((value, i) => i % 4 !== 3 && value > 10)) window.stats.dark.push(frame);
        };
      }
    });
    await p.goto('/planets/jupiter/moons/ganymede?scene=orbit' + (compare ? '&compare=aurora' : ''), {
      waitUntil: 'networkidle',
    });
    await p.waitForFunction((count) => window.ribbon?.count === count, compare ? 6 : 4);
    await p.mouse.move(720, 405);
    await p.mouse.wheel(0, -565);
    await p.waitForTimeout(900);
    const result = await p.evaluate(async () => {
      const clock = window.ribbon.material.uniforms.seconds;
      const start = clock.value;
      window.sampling = true;
      for (let i = 0; i < 780; i++) await new Promise(requestAnimationFrame);
      window.sampling = false;
      return { ...window.stats, elapsed: clock.value - start };
    });
    console.log({ compare, ...result, errors });
    await p.close();
    assert.deepEqual(errors, []);
    assert.equal(result.lost, 0);
    assert.ok(result.elapsed > 0 && result.frames >= 750, 'Expected animated, postprocessed playback');
    assert.deepEqual(result.dark, [], 'Globe went black during playback');
  }
} finally {
  await browser.close();
}
