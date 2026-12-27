// Run with a built preview. Use "node node_modules/playwright-core/cli.js install webkit" first.
import { webkit, chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const xrPreview = !!process.env.XR_PREVIEW;
const selector = xrPreview ? '.ar-page canvas' : '[data-solar-canvas] canvas';
const browser = process.env.CHROME
  ? await chromium.launch({
      channel: 'chrome',
      args: process.env.SOFTWARE_RENDERING ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
    })
  : await webkit.launch();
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
  // Keep this a headset-capable launch preview. A screen-only visitor
  // now gets the destination image and a link to the live web scene.
  if (xrPreview) await page.addInitScript(() => {
    const xr = new EventTarget();
    xr.isSessionSupported = async mode => mode === 'immersive-vr';
    Object.defineProperty(navigator, 'xr', { value: xr });
  });
  await page.goto(xrPreview ? '/ar?scene=kraken' : '/?scene=kraken');
  const canvas = page.locator(selector).first();
  await canvas.waitFor();
  await page.waitForTimeout(4000);
  // Keep the Sun in the crop but exclude the headset launch panel.
  const crop = xrPreview
    ? { x: 0, y: 0, width: 960, height: 480 }
    : { x: 330, y: 220, width: 440, height: 280 };
  const measure = (data) =>
    page.evaluate(
      async ({ data, xrPreview }) => {
        const ctx = document.createElement('canvas').getContext('2d');

        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        if (xrPreview) {
          // Count warm, bright pixels. The empty gradient can have nearly the same
          // mean as the scene, but never contains the Sun.
          ctx.drawImage(image, 0, 0, 300, 150);
          const pixels = ctx.getImageData(0, 0, 300, 150).data;
          let warm = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (pixels[i] > 180 && pixels[i] > pixels[i + 2] * 1.4) warm++;
          return warm;
        }
        ctx.drawImage(image, 0, 0, 64, 48);
        const pixels = ctx.getImageData(0, 0, 64, 48).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
        return Math.round(sum / (64 * 48 * 3));
      },
      { data, xrPreview },
    );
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
  const heldSizes = [];
  // Software rendering can spend several seconds compiling the scene.
  // Wait for an actual image only before the hold. Never retry a held sample.
  const deadline = Date.now() + 30000;
  do {
    frames.length = 0;
    await sample('before');
    if (!xrPreview || (await measure(frames[0])) > 30) break;
    await page.waitForTimeout(250);
  } while (Date.now() < deadline);
  const startingSize = await buffer();
  await page.evaluate(() => {
    window.holdFrame = true;
  });
  for (const width of [1100, 1024, 960]) {
    await page.setViewportSize({ width, height: 720 });
    await page.waitForFunction(
      ([selector, w]) => document.querySelector(selector).style.width === w + 'px',
      [selector, width],
      { polling: 50, timeout: 3000 },
    );
    heldSizes.push(await buffer());
    await sample('held-' + width);
  }
  await page.evaluate(() => {
    window.holdFrame = false;
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  await page.waitForFunction((selector) => {
    const c = document.querySelector(selector);
    return c.width >= 960 && c.width * 720 === c.height * 960;
  }, selector);
  await sample('resumed');
  const values = await Promise.all(frames.map(measure));
  console.log(xrPreview ? 'WebXR preview warm pixels' : 'Kraken Mare mean RGB', values);
  assert.deepEqual(errors, []);
  for (const size of heldSizes) assert.deepEqual(size, startingSize);
  assert.ok(
    values.every((value) => value > 30),
    xrPreview ? 'Lost the Sun during resize' : 'Lost the bright landscape during resize',
  );
} finally {
  await browser.close();
}
