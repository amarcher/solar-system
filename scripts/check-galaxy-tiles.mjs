// Hold each detail request until the same crop has rendered from the
// wide image. Check for genuine extra structure and matching backgrounds.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const lmc = !!process.env.LMC;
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
      if (
        lmc
          ? /lmc-(cluster|nebula)\.webp/.test(url.pathname)
          : /fornax-(core|spiral)\.webp/.test(url.pathname)
      ) {
        pending.set(url.pathname, r);
        return;
      }
      return r.continue();
    });
    await p.goto(lmc ? '/?atlas=lmc&image=roman' : '/?atlas=fornax-a&image=roman', {
      waitUntil: 'domcontentloaded',
    });
    await p.locator('.atlas footer').waitFor();
    if (lmc && process.env.SHOTS) await p.screenshot({ path: '/tmp/p393/wide' + touch + '.png' });
    for (const name of lmc ? ['cluster', 'nebula'] : ['core', 'spiral']) {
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
        window.changes = [];
        let previous = before;
        window.sampling = true;
        const sample = async () => {
          const data = await capture();
          let sum = 0;
          for (let i = 1; i < data.length; i += 4) sum += data[i] - previous[i];
          changes.push(Math.abs((4 * sum) / data.length));
          previous = data;
          if (sampling) sample();
        };
        sample();
      });
      await pending.get((lmc ? '/scenes/lmc-' : '/scenes/fornax-') + name + '.webp').continue();
      await p.waitForTimeout(lmc ? 1300 : 650);
      const result = await p.evaluate(async () => {
        window.sampling = false;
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
        return {
          changes,
          largestStep: Math.max(...window.changes),
          shift: (delta * 4) / frame.length,
          gain: detail / base,
        };
      });
      console.log({ touch, name, ...result });
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/detail-' + name + touch + '.jpg', quality: 97 });
      assert.ok(result.changes > 5000 && result.gain > 1.15);
      if (lmc) {
        assert.ok(result.largestStep < 3, 'Abrupt detail change');
        assert.ok(Math.abs(result.shift) < 12, 'Large accumulated exposure change');
      } else assert.ok(Math.abs(result.shift) < 3);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
