// Sweep a paused, fixed viewpoint through the illuminated and shaded sky.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.now = 0;
    performance.now = () => now;
  });
  await page.goto(new URL('/?scene=kraken', base).href, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    for (let i = 0; i < 65; i++) {
      window.now += 75;
      await new Promise(requestAnimationFrame);
    }
  });
  await page.keyboard.press('Space');
  const samples = {};
  for (const [name, x, y] of [
    ['sea', 0, 0],
    ['sun', -43, 100],
    ['across', 265, 0],
    ['away', 260, 0],
    ['restore', -525, 0],
  ]) {
    if (x) {
      await page.mouse.move(550, 250);
      await page.mouse.down();
      await page.mouse.move(550 + x, 250 + y, { steps: 10 });
      await page.mouse.up();
    }
    await page.evaluate(async () => {
      for (let i = 0; i < 24; i++) {
        window.now += 80;
        await new Promise(requestAnimationFrame);
      }
    });
    samples[name] = await page.evaluate(async (name) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1100;
      canvas.height = 700;
      const ctx = canvas.getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 1100, 700);
      const pixels = ctx.getImageData(390, 315, 320, 168).data.filter((_, i) => i % 4 === 1);
      if (name === 'sun') window.sunlight = pixels;
      let mean = 0,
        delta = 0;
      for (let i = 0; i < pixels.length; i++) {
        mean += pixels[i];
        if (window.sunlight) delta += Math.abs(pixels[i] - sunlight[i]);
      }
      return { mean: mean / pixels.length, delta: delta / pixels.length };
    }, name);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/kraken-sky-' + name + '.jpg', quality: 97 });
  }
  console.log(samples);
  assert.ok(samples.sun.mean > Math.max(samples.across.mean, samples.away.mean) + 20);
  assert.ok(samples.restore.delta < 1, 'The cloud field moved when reversing the turn');
} finally {
  await browser.close();
}
