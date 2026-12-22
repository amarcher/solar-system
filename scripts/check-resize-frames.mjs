// Run with a built preview. Use "node node_modules/playwright-core/cli.js install webkit" first.
import { webkit, chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = process.env.CHROME ? await chromium.launch({ channel: 'chrome' }) : await webkit.launch();
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1186, height: 882 },
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  });
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort(),
  );
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Hold the next animation callbacks while the browser continues to deliver
  // resize events and paint. This isolates the gap before the next draw.
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) =>
      request(function step(t) {
        if (window.holdFrame) request(step);
        else cb(t);
      });
  });
  await page.goto('/?scene=kraken');
  const canvas = page.locator('[data-solar-canvas] canvas').first();
  await canvas.waitFor();
  await page.waitForTimeout(4000);
  const crop = { x: 330, y: 220, width: 440, height: 280 };
  const frames = [];
  async function sample(name) {
    const image = await page.screenshot({ clip: crop, scale: 'css' });
    if (process.env.SHOTS) {
      await mkdir(process.env.SHOTS, { recursive: true });
      await writeFile(process.env.SHOTS + '/' + name + '.png', image);
    }
    frames.push(image.toString('base64'));
  }
  // An arrival backdrop alone could hide a discarded buffer.
  const buffer = () => canvas.evaluate((c) => [c.width, c.height]);
  const startingSize = await buffer();
  const heldSizes = [];
  await sample('before');
  await page.evaluate(() => {
    window.holdFrame = true;
  });
  for (const width of [1100, 1024, 960]) {
    await page.setViewportSize({ width, height: 720 });
    await page.waitForFunction(
      (w) => document.querySelector('[data-solar-canvas] canvas').style.width === w + 'px',
      width,
      { polling: 50, timeout: 3000 },
    );
    heldSizes.push(await buffer());
    await sample('held-' + width);
  }
  await page.evaluate(() => {
    window.holdFrame = false;
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  await page.waitForFunction(() => {
    const c = document.querySelector('[data-solar-canvas] canvas');
    return c.width >= 960 && c.width * 720 === c.height * 960;
  });
  await sample('resumed');
  const means = await page.evaluate(async (frames) => {
    const ctx = document.createElement('canvas').getContext('2d');
    return Promise.all(
      frames.map(async (data) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        ctx.drawImage(image, 0, 0, 64, 48);
        const pixels = ctx.getImageData(0, 0, 64, 48).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
        return Math.round(sum / (64 * 48 * 3));
      }),
    );
  }, frames);
  console.log('Kraken Mare mean RGB before, during three resizes and after', means);
  assert.deepEqual(errors, []);
  for (const size of heldSizes) assert.deepEqual(size, startingSize);
  assert.ok(
    means.every((value) => value > 30),
    'Lost the bright landscape during resize',
  );
} finally {
  await browser.close();
}
