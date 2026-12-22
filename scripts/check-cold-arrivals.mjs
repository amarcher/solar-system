// Run against a production build. Freeze each network boundary independently
// so even a fast machine has to paint the opening view before React starts.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = new URL(process.env.BASE_URL ?? 'http://localhost:4331').origin;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const scene of [
    'europa',
    'io-plains',
    'ganymede-grooves',
    'callisto-basin',
    'tide-lineup',
    'eclipse',
    'kraken',
    'titan',
    'reduced-dunes',
  ]) {
    for (const portrait of [false, true]) {
      const reduced = scene === 'reduced-dunes';
      const id = reduced ? 'titan' : scene;
      const image = scene === 'kraken' ? 'coast' : scene === 'titan' ? 'dunes' : scene;
      const frame = '/scenes/arrival/' + image + (portrait ? '-portrait' : '') + '.webp';
      const page = await browser.newPage({
        baseURL,
        serviceWorkers: 'block',
        viewport: portrait ? { width: 390, height: 844 } : { width: 960, height: 540 },
        reducedMotion: reduced ? 'reduce' : 'no-preference',
      });
      page.setDefaultTimeout(10000);
      const main = Promise.withResolvers();
      const cover = Promise.withResolvers();
      const pilot = Promise.withResolvers();
      const requested = new Set();
      await page.route('**/*', async (route) => {
        const { origin, pathname } = new URL(route.request().url());
        if (origin !== baseURL) return route.abort();
        if (pathname.startsWith('/assets/main-') && pathname.endsWith('.js')) await main.promise;
        if (pathname.includes('/PilotScene')) await pilot.promise;
        if (pathname.startsWith('/scenes/arrival/')) {
          requested.add(pathname);
          await cover.promise;
        }
        return route.continue();
      });
      const capture = async () => (await page.screenshot()).toString('base64');
      try {
        await page.goto('/?scene=' + id, { waitUntil: 'commit' });
        await page.waitForFunction(() => {
          const root = document.querySelector('#root:empty');
          return root && getComputedStyle(root).backgroundImage.includes('data:image/webp');
        });
        const first = await capture();
        main.resolve();
        await page.locator('[data-solar-canvas] > :is([data-flight-entry], [data-titan-entry])').waitFor();
        const mounted = await capture();
        assert.deepEqual([...requested], [frame]);
        cover.resolve();
        await page.evaluate(async (path) => {
          const img = new Image();
          img.src = path;
          await img.decode();
        }, frame);
        const full = await capture();
        const [handoff, sharpen, contrast] = await page.evaluate(
          async (frames) => {
            const [a, b, c] = await Promise.all(
              frames.map(async (bytes) => {
                const img = new Image();
                img.src = 'data:image/png;base64,' + bytes;
                await img.decode();
                const ctx = new OffscreenCanvas(36, 36).getContext('2d');
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, 36, 36);
                return ctx.getImageData(0, 0, 36, 36).data.filter((_, i) => i % 4 !== 3);
              }),
            );
            const delta = (x, y) => x.reduce((sum, v, i) => sum + Math.abs(v - y[i]), 0) / x.length;
            return [delta(a, b), delta(b, c), Math.max(...a) - Math.min(...a)];
          },
          [first, mounted, full],
        );
        console.log(frame, handoff.toFixed(2), sharpen.toFixed(2), contrast);
        assert.ok(contrast > 40 && handoff < 3 && sharpen < 10, frame);
      } finally {
        main.resolve();
        cover.resolve();
        pilot.resolve();
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
