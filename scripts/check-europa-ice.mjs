import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const base = new URL(process.argv[2] ?? 'http://localhost:4318');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|three\.|GL_INVALID/i.test(m.text()))
      errors.push(m.text().slice(0, 350));
  });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.time = 0;
    performance.now = () => window.time;
  });
  await page.goto(new URL('/?scene=europa', base).href, { waitUntil: 'networkidle' });
  await page.locator('.pilot').waitFor({ state: 'attached' });
  const run = async (count, record = false, label = '') => {
    const { frames, metrics } = await page.evaluate(
      async ([count, record, save]) => {
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 600;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const source = document.querySelector('[data-solar-canvas] canvas');
        const frames = [],
          metrics = [];
        let previous;
        for (let i = 0; i < count; i++) {
          window.time += 1000 / 30;
          await new Promise(requestAnimationFrame);
          if (!record) continue;
          ctx.drawImage(source, 0, 0, 960, 600);
          const pixels = ctx.getImageData(0, 450, 960, 150).data;
          let jumps = 0,
            contrast = 0,
            mean = 0,
            n = 0;
          for (let y = 0; y < 150; y += 2)
            for (let x = 0; x < 956; x += 2) {
              const k = 4 * (y * 960 + x) + 1;
              if (previous && Math.abs(previous[k] - pixels[k]) > 28) jumps++;
              contrast += Math.abs(pixels[k] - pixels[k + 16]);
              mean += pixels[k];
              n++;
            }
          if (previous) metrics.push([mean / n, contrast / n, (100 * jumps) / n]);
          previous = pixels;
          if (save) frames.push(canvas.toDataURL('image/jpeg', 0.96).split(',')[1]);
        }
        return { frames, metrics };
      },
      [count, record, !!folder],
    );
    if (folder)
      await Promise.all(
        frames.map((frame, i) => writeFile(folder + '/' + label + i + '.jpg', Buffer.from(frame, 'base64'))),
      );
    if (record) return metrics[0].map((_, i) => metrics.reduce((s, m) => s + m[i], 0) / metrics.length);
  };
  await run(120);
  await page.keyboard.press('f');
  await run(28);
  const flight = await run(150, true);
  console.log('Foreground green channel mean, 4px contrast, % jumps >28', flight);
  await page.keyboard.press('f');
  await run(38);
  const hover = await run(12, true, 'hover');
  console.log('Hover', hover);
  assert.ok(flight[1] > 3 && flight[2] < 4.4, 'Lost surface texture or excessive brightness jumps in flight');
  assert.ok(hover[1] > 5 && hover[2] < 0.1, 'Ice should sharpen and settle in hover');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
