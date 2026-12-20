import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1160, height: 760 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [],
      movies = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(5500);
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.pathname.endsWith('.mp4')) movies.push(url.pathname);
      return url.origin === baseURL ? r.continue() : r.abort();
    });
    const hint = page.locator('.overview__hint');
    const cdp = await page.context().newCDPSession(page);
    async function finger(type, button) {
      const b = await button?.boundingBox();
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: b ? [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] : [],
      });
    }
    for (const [path, first] of [
      ['/', 'earth-night'],
      ['/planets/jupiter', 'resonance'],
      ['/planets/saturn', 'kraken'],
    ]) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const compass = page.locator('.overview__strip > [data-previews]');
      if (touch) await finger('touchStart', compass);
      else await compass.hover();
      await hint.waitFor();
      assert.equal(await hint.innerText().then((s) => s.trim()), await compass.getAttribute('aria-label'));
      await hint.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
      assert.equal(await hint.locator('img').first().getAttribute('src'), '/scenes/' + first + '.webp');
      if (process.env.SHOTS)
        await page.screenshot({
          path: '/tmp/hint-' + touch + '-' + first + '-' + path.length + '.jpg',
          quality: 95,
        });
      if (touch) {
        if (path === '/') {
          await page.waitForTimeout(4100);
          assert.ok(await hint.isVisible());
          await finger('touchCancel');
          await hint.waitFor({ state: 'detached' });
          await finger('touchStart', compass);
          await hint.waitFor();
        }
        for (const b of await page.locator('.overview__strip > button').all()) {
          await finger('touchMove', b);
          await page.waitForFunction(
            (label) => document.querySelector('.overview__hint')?.textContent === label,
            await b.getAttribute('aria-label'),
          );
        }
        await finger('touchEnd');
        await hint.waitFor({ state: 'detached' });
        await finger('touchStart', compass);
        await hint.waitFor();
        await finger('touchEnd');
        await page.waitForTimeout(250);
        assert.equal(await page.locator('dialog[open],.overview__strip > [aria-expanded=true]').count(), 0);
        if (path === '/') {
          await page.waitForFunction(() => document.querySelector('.overview[data-idle]'));
          await page.touchscreen.tap(25, 100);
          await page.waitForFunction(() => document.querySelector('.overview:not([data-idle])'));
        }
        await compass.tap();
      } else {
        await page.mouse.move(40, 40);
        await hint.waitFor({ state: 'detached' });
        await page.keyboard.press('Tab');
        await compass.focus();
        await hint.waitFor();
        await page.keyboard.press('Enter');
      }
      await page.locator('dialog[open]').waitFor();
      await hint.waitFor({ state: 'hidden' });
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'detached' });
      console.log(touch ? 'Touch' : 'Mouse and keyboard', path, 'passed');
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(movies, []);
    await page.close();
  }
} finally {
  await browser.close();
}
