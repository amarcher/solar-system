import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 960, height: 600 },
    permissions: ['geolocation'],
  });
  const errors = [],
    requests = [];
  page.setDefaultTimeout(6500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
  });
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.pathname.includes('sky-coast')) requests.push(url.href);
    return url.origin === baseURL ? r.continue() : r.abort();
  });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return getContext.call(
        this,
        type,
        type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
      );
    };
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      scene.onBeforeRender = (_, s, eye) => {
        let u;
        s.traverse((o) => {
          if (o.material?.uniforms?.shores) u = o.material.uniforms;
        });
        if (!u) return;
        window.site = u;
        window.disc = scene.getObjectByName('Sky Moon').position.clone().project(eye);
      };
    });
  });
  await page.clock.setFixedTime(new Date('2026-01-03T05:00:00Z'));
  await page.goto('/planets/earth', { waitUntil: 'networkidle' });
  assert.equal(requests.length, 0);
  const button = (name) => page.getByRole('button', { name });
  await button('Explore scenes at Earth').click();
  await button('Local sky').click();
  await page.waitForFunction(() => window.site);
  async function locate(latitude, longitude) {
    await page.mouse.move(60, 380);
    await page.context().setGeolocation({ latitude, longitude });
    await page.locator('.observer-picker__toggle').click();
    await button('Use my location').click();
    await page.waitForFunction(
      ([lat, lon]) =>
        Math.abs(site.offset.value - (lat * 0.19 + Math.sin((lon * Math.PI) / 180) * 8)) < 0.0001,
      [latitude, longitude],
    );
    await page.locator('.observer-picker__toggle').click();
  }
  await locate(0, -150);

  await button('Find in sky').click();
  await button(/^Find Moon,/).click();
  await button('Fly to Moon in the Orrery').waitFor();
  await page.waitForTimeout(1200);
  await page.mouse.move(280, 360);
  await page.mouse.down();
  await page.mouse.move(280, 388, { steps: 12 });
  await page.mouse.up();
  await page.mouse.move(50, 360);
  await page.locator('.app[data-sky-idle]').waitFor();
  await page.waitForTimeout(650);
  await page.screenshot({ path: '/tmp/silverreal.png' });
  async function sample() {
    return page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let previous,
        peak = 0,
        changed = 0,
        x = 0,
        total = 0;
      for (let frame = 0; frame < 45; frame++) {
        await new Promise(requestAnimationFrame);
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 960, 600);
        const pixels = ctx.getImageData(0, 390, 960, 180).data;
        let flux = 0,
          diff = 0;
        for (let i = 1; i < pixels.length; i += 4) {
          const value = Math.max(0, pixels[i] - 90);
          x += value * (((i - 1) / 4) % 960);
          flux += value;
          if (previous) diff += Math.abs(pixels[i] - previous[i]);
        }
        peak = Math.max(peak, diff / 172800);
        changed += diff / 172800;
        total += flux;
        previous = pixels;
      }
      return {
        moon: (1 + disc.x) * 480,
        reflection: x / total,
        peak,
        changed,
        light: site.illumination.value,
      };
    });
  }
  const moving = await sample();
  console.log('playing', moving);
  assert.ok(moving.light > 0.95 && Math.abs(moving.moon - moving.reflection) < 20);
  assert.ok(moving.changed > 0.5 && moving.peak < 6);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(280, 360);
  await page.mouse.down();
  await page.mouse.move(300, 360, { steps: 10 });
  await page.mouse.up();
  await page.mouse.move(50, 360);
  await page.locator('.app[data-sky-idle]').waitFor();
  await page.waitForTimeout(500);
  const still = await sample();
  console.log('reduced motion after pan', still);
  assert.ok(Math.abs(moving.moon - still.moon) > 60);
  assert.ok(Math.abs(still.moon - still.reflection) < 20);
  assert.ok(still.changed < moving.changed * 0.15);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
