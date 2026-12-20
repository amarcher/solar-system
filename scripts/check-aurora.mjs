import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: mobile ? { width: 390, height: 844 } : { width: 960, height: 600 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|webgl/i.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          const a = s.getObjectByName('ganymede-aurora');
          if (a?.parent.material.map) window.ribbon = a;
        };
      });
    });
    await p.goto('/planets/jupiter/moons/ganymede?scene=orbit');
    await p.waitForFunction(() => window.ribbon);
    await p.waitForTimeout(1800);
    const frames = [];
    for (const visible of [true, false, true]) {
      await p.evaluate((v) => {
        ribbon.visible = v;
      }, visible);
      await p.waitForTimeout(120);
      frames.push((await p.screenshot()).toString('base64'));
    }
    const result = await p.evaluate(async (frames) => {
      const [first, off, again] = await Promise.all(
        frames.map(async (src) => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, c.width, c.height).data;
        }),
      );
      const changes = [0, 0];
      let drift = 0;
      for (let i = 2; i < first.length; i += 4) {
        if (first[i] - off[i] > 20) changes[Number(i >= first.length / 2)]++;
        if (Math.abs(again[i] - first[i]) > 20) drift++;
      }
      return { changes, drift, time: ribbon.material.uniforms.seconds.value };
    }, frames);
    console.log(mobile ? 'touch' : 'desktop', result);
    assert.equal(result.time, 0);
    assert.ok(result.changes.every((n) => n > 50));
    assert.ok(result.drift < 10);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.waitForFunction(() => ribbon.material.uniforms.seconds.value > 0.3, null, { timeout: 5000 });
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
