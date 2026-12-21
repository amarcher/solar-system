// Run against a built preview. Read the terrain canvas on the first live
// frame, before the browser discards the WebGL buffer. No DOM or HUD.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';

const base = new URL(process.env.BASE_URL ?? 'http://localhost:4326');
const directory = process.argv[2] ?? 'public/scenes/arrival';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const name of ['coast', 'dunes', 'reduced-dunes']) {
    for (const portrait of [false, true]) {
      const page = await browser.newPage({
        viewport: portrait ? { width: 540, height: 1080 } : { width: 1440, height: 810 },
        reducedMotion: name === 'reduced-dunes' ? 'reduce' : 'no-preference',
      });
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort(),
      );
      await page.addInitScript(() => {
        const request = window.requestAnimationFrame.bind(window);
        let covered = false;
        window.requestAnimationFrame = (render) =>
          request((time) => {
            render(time);
            if (document.querySelector('[data-solar-canvas] > [data-titan-entry]')) {
              covered = true;
              return;
            }
            if (!covered || window.arrival) return;
            const canvas = document.querySelector('[data-solar-canvas] canvas');
            if (!canvas) return;
            const sample = new OffscreenCanvas(1, 1).getContext('2d');
            sample.drawImage(canvas, 0, 0, 1, 1);
            if (sample.getImageData(0, 0, 1, 1).data[0] > 40)
              window.arrival = canvas.toDataURL('image/webp', 0.89);
          });
      });
      const scene = name === 'coast' ? 'kraken' : 'titan';
      await page.goto(new URL('/?scene=' + scene, base).href, { waitUntil: 'domcontentloaded' });
      const frame = await page.waitForFunction(() => window.arrival);
      const url = await frame.jsonValue();
      if (!url.startsWith('data:image/webp;base64,')) throw Error('WebP encoding unavailable');
      const file = directory + '/' + name + (portrait ? '-portrait' : '') + '.webp';
      await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
      await page.close();
    }
  }
} finally {
  await browser.close();
}
