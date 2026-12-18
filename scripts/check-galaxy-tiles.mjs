// Hold each detail request until the same crop has rendered from the
// wide image. Check for genuine extra structure and matching backgrounds.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      reducedMotion: 'reduce',
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1024, height: 720 },
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text());
    });
    const pending = new Map();
    await p.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== baseURL) return r.abort();
      if (/fornax-(core|spiral)\.webp/.test(url.pathname)) {
        pending.set(url.pathname, r);
        return;
      }
      return r.continue();
    });
    await p.goto('/?atlas=fornax-a&image=roman', { waitUntil: 'domcontentloaded' });
    await p.locator('.atlas footer').waitFor();
    for (const name of ['core', 'spiral']) {
      const b = p.getByRole('button', { name: 'Explore next galaxy detail' });
      if (touch) await b.tap();
      else await b.click();
      await p.waitForTimeout(300);
      await p.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        window.capture = async () => {
          await new Promise(requestAnimationFrame);
          ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, innerWidth, innerHeight);
          return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
        };
        window.before = await capture();
      });
      await pending.get('/scenes/fornax-' + name + '.webp').continue();
      await p.waitForTimeout(650);
      const result = await p.evaluate(async () => {
        const frame = await capture();
        let changes = 0,
          delta = 0,
          base = 0,
          detail = 0;
        for (let i = 1; i < frame.length - 4; i += 4) {
          if (Math.abs(frame[i] - before[i]) > 5) changes++;
          delta += frame[i] - before[i];
          base += Math.abs(before[i + 4] - before[i]);
          detail += Math.abs(frame[i + 4] - frame[i]);
        }
        return { changes, shift: (delta * 4) / frame.length, gain: detail / base };
      });
      console.log({ touch, name, ...result });
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/detail-' + name + touch + '.jpg', quality: 97 });
      assert.ok(result.changes > 5000 && Math.abs(result.shift) < 3 && result.gain > 1.15);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
