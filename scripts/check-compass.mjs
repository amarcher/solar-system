import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 720 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    const cdp = await p.context().newCDPSession(p);
    const finger = (type, point) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
    const center = async (el) => {
      const b = await el.boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    for (const [path, id] of [
      ['/', 'earth-night'],
      ['/', 'kraken'],
      ['/', 'io-plains'],
      ['/', 'titan'],
      ['/', 'tide-lineup'],
      ['/planets/jupiter', 'tide-lineup'],
      ['/planets/saturn', 'kraken'],
    ]) {
      await p.goto(path, { waitUntil: 'networkidle' });
      const compass = p.locator('.overview__strip > [data-previews]');
      const shot = p.locator('[data-shortcut="' + id + '"]');
      const start = await center(compass);
      const hold = async () => {
        if (touch) await finger('touchStart', start);
        else await compass.hover();
        await shot.waitFor();
        const end = await center(shot);
        if (touch) {
          for (let i = 1; i <= 12; i++)
            await finger('touchMove', {
              x: start.x + ((end.x - start.x) * i) / 12,
              y: start.y + ((end.y - start.y) * i) / 12,
            });
        } else await p.mouse.move(end.x, end.y, { steps: 14 });
        await p.locator('[data-shortcut][data-selected]').waitFor();
        assert.ok(await shot.getAttribute('data-selected'));
      };
      await hold();
      if (touch) {
        await finger('touchMove', { x: 120, y: 180 });
        await finger('touchEnd');
        await shot.waitFor({ state: 'detached' });
        assert.equal(new URL(p.url()).pathname, path);
        assert.equal(await p.locator('dialog[open]').count(), 0);
        await hold();
      }
      if(path==='/'){
        await shot.locator('video[data-ready]').waitFor();
        assert.equal(await p.locator('[data-shortcut] video').count(),1);
        assert.ok(await shot.evaluate(el=>Math.min(el.getBoundingClientRect().width,el.getBoundingClientRect().height)>=44));
      }
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/shortcut-' + touch + id + '.jpg', quality: 94 });
      if (touch) await finger('touchEnd');
      else await shot.click();
      if(id==='earth-night'){
        await p.waitForURL('**/planets/earth?shot=night');
        assert.equal(await p.locator('dialog[open]').count(),0);
        continue;
      }
      await p.waitForURL((url) => url.searchParams.get('scene') === id);
      await p.locator('.pilot').waitFor({ state: 'attached' });
      assert.equal(await p.locator('dialog.scene-picker[open],dialog.world-scenes[open]').count(), 0);
      console.log({ touch, path, id });
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
