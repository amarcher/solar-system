import { ringPoint } from './ring-point.mjs';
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
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
      viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 702 },
    });
    const errors = [];
    p.setDefaultTimeout(7000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          const id = location.pathname.split('/')[2];
          const ring = scene.getObjectByName('planet-axis-' + id)?.getObjectByName('rings');
          if (!ring) return;
          window.ringView = { ring, eye };
        };
      });
    });
    for (const [id, km, name] of [
      ['saturn', 119775, 'Cassini Division'],
      ['uranus', 51149, 'Epsilon ring'],
    ]) {
      await p.goto('/planets/' + id);
      await p.waitForFunction(() => window.ringView);
      await p.waitForTimeout(1300);
      await p.mouse.move(165, 300);
      await p.mouse.wheel(0, touch ? -150 : -220);
      await p.waitForTimeout(800);
      const { x, y } = await p.evaluate(ringPoint, km);
      if (touch) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      await p.waitForTimeout(400);
      const tag = p.locator('.ring-caption');
      const label = await tag.textContent();
      console.log(touch ? 'Touch' : 'Mouse', id, x, y, label);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/pick-' + id + touch + '.jpg', quality: 96 });
      assert.equal(label, name);
      const bounds = await tag.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= p.viewportSize().width);
      assert.equal(await tag.evaluate((el) => getComputedStyle(el).opacity), '1');
      assert.ok(p.url().endsWith('/planets/' + id));
      assert.equal(await p.locator('dialog[open]').count(), 0);
      await p.waitForFunction(() => document.querySelector('.ring-caption').style.opacity === '0');
      if (!touch) {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x - 50, y + 60, { steps: 10 });
        await p.mouse.up();
        await p.waitForTimeout(200);
        assert.equal(await tag.evaluate((el) => el.style.opacity), '0');
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
