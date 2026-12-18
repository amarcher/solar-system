import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mode of ['delayed', 'failed', 'saveData']) {
    const page = await browser.newPage({
      baseURL: base.href,
      viewport: { width: 960, height: 600 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|three\.js/i.test(m.text())) errors.push(m.text());
    });
    let release;
    const ready = new Promise((resolve) => {
      release = resolve;
    });
    let requests = 0;
    await page.route('**/*', async (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== base.origin) return r.abort();
      if (url.pathname.endsWith('/hubble/jupiter-2019.png')) {
        requests++;
        if (mode === 'failed') return r.abort();
        await ready;
      }
      return r.continue();
    });
    await page.addInitScript((save) => {
      if (save) Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (gl, scene) => {
          const mesh = scene
            .getObjectByName('planet-axis-jupiter')
            ?.children.find((m) => m.userData.destination?.id === 'jupiter');
          if (!mesh?.material.map) return;
          const u = gl.properties.get(mesh.material).uniforms;
          window.state = {
            base: mesh.material.map.image.width,
            blend: u?.opalMix?.value ?? 0,
            width: u?.opalClouds?.value?.image.width ?? 0,
          };
        };
      });
      window.readClouds = async () => {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 600;
        const ctx = c.getContext('2d');
        await new Promise((r) => requestAnimationFrame(r));
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 960, 600);
        return Array.from(ctx.getImageData(400, 150, 160, 140).data.filter((_, i) => i % 4 === 1));
      };
    }, mode === 'saveData');
    if (mode === 'delayed') {
      await page.goto('/');
      await page.waitForFunction(() => window.state?.base);
      await page.waitForLoadState('networkidle');
      assert.equal(requests, 0);
    }
    await page.goto('/?scene=io-transit', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.state?.base === 2048);
    await page.waitForTimeout(450);
    const before = await page.evaluate(() => window.readClouds());
    assert.ok(before.reduce((n, v) => n + v, 0) / before.length > 30, 'missing base globe');
    assert.equal(await page.evaluate(() => window.state.blend), 0);
    release();
    await page.waitForLoadState('networkidle');
    if (mode === 'delayed')
      await page.waitForFunction(() => window.state.blend === 1 && window.state.width === 3600);
    const after = await page.evaluate(() => window.readClouds());
    const delta = after.reduce((n, v, i) => n + Math.abs(v - before[i]), 0) / after.length;
    console.log(mode, requests, await page.evaluate(() => window.state), delta);
    assert.equal(requests, mode === 'saveData' ? 0 : 1);
    assert.ok(mode === 'delayed' ? delta > 3 : delta < 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
