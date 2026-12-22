// Test the actual browser composition, including the interval before WebGL.
// Hold the script and then the ephemeris independently on a built preview.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL ?? 'http://localhost:4331');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [width, height, reducedMotion] of [
    [1150, 720, 'no-preference'],
    [390, 844, 'no-preference'],
    [768, 768, 'reduce'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion, serviceWorkers: 'block' });
    const main = Promise.withResolvers();
    const astronomy = Promise.withResolvers();
    page.setDefaultTimeout(10000);
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname.startsWith('/assets/main-') && url.pathname.endsWith('.js')) await main.promise;
      if (url.pathname.startsWith('/assets/astronomy-')) await astronomy.promise;
      return route.continue();
    });
    try {
      await page.goto(base.href, { waitUntil: 'commit' });
      await page.waitForFunction(() => {
        const root = document.querySelector('#root[data-first-light]:empty');
        return root && getComputedStyle(root).backgroundImage.includes('data:image/webp');
      });
      const client = await page.context().newCDPSession(page);
      const frames = [];
      client.on('Page.screencastFrame', ({ sessionId, data }) => {
        frames.push(data);
        void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      });
      await client.send('Page.startScreencast', { format: 'jpeg', maxWidth: 320, maxHeight: 320 });
      await page.waitForTimeout(150);
      assert.ok(frames.length);
      main.resolve();
      await page.locator('[data-solar-canvas] canvas').waitFor();
      await page.locator('[data-solar-canvas] > [data-first-light]').waitFor({ state: 'detached' });
      const status = page.locator('[role=status][data-home]');
      await status.waitFor();
      if (reducedMotion === 'reduce') {
        await page.waitForFunction(() => {
          const status = document.querySelector('[role=status][data-home]');
          return status && Number(getComputedStyle(status).opacity) > 0.9;
        });
        const spinner = await status.locator('span').boundingBox();
        assert.ok(spinner.y > height * 0.6, 'Slow-load status overlaps the Sun');
      } else {
        await page.waitForTimeout(400);
        assert.equal(await status.evaluate(el => getComputedStyle(el).opacity), '0');
      }
      const liveSun = frames.length;
      astronomy.resolve();
      await status.waitFor({ state: 'detached' });
      await page.waitForTimeout(800);
      await client.send('Page.stopScreencast');
      assert.ok(liveSun > 1 && frames.length > liveSun);
      const minimum = await page.evaluate(async frames => {
        const ctx = new OffscreenCanvas(80, 80).getContext('2d', { willReadFrequently: true });
        let minimum = 255;
        for (const data of frames) {
          const img = new Image();
          img.src = 'data:image/jpeg;base64,' + data;
          await img.decode();
          ctx.drawImage(img, 0, 0, 80, 80);
          // The Sun should stay centered and luminous throughout the transfer.
          const pixels = ctx.getImageData(39, 39, 2, 2).data;
          minimum = Math.min(minimum, ...pixels.filter((_, index) => index % 4 === 0));
        }
        return minimum;
      }, frames);
      console.log(width, height, frames.length, 'minimum red at center', minimum);
      assert.ok(minimum > 120, 'Sun disappeared during startup');
    } finally {
      main.resolve();
      astronomy.resolve();
      await page.close();
    }
  }
} finally {
  await browser.close();
}
