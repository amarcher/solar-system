import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

// Compare the actual projection and lens from the two rendered cameras.

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      permissions: ['geolocation'],
      geolocation: { latitude: 40.73, longitude: -73.95 },
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_renderer, _scene, camera) => {
          if (camera.isPerspectiveCamera) window.view = [camera.zoom, ...camera.quaternion.toArray()];
        };
      });
    });
    await page.clock.setFixedTime(new Date('2026-12-17T05:30:00Z'));
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
    const press = (name) => button(name)[touch ? 'tap' : 'click']();
    const shot = async (name) => {
      await page.waitForTimeout(400);
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/moment-' + name + touch + '.jpg', quality: 95 });
    };
    const same = async (view) => {
      await page.waitForTimeout(485);
      const current = await page.evaluate(() => window.view);
      console.log('camera', view, current);
      assert.ok(Math.abs(Math.abs(current.slice(1).reduce((n, v, i) => n + v * view[i + 1], 0)) - 1) < 1e-11);
      assert.ok(Math.abs(current[0] - view[0]) < 1e-5);
    };
    try {
      await page.goto('/planets/earth', { waitUntil: 'networkidle' });
      await press('Explore scenes at Earth');
      await press('Local sky');
      await press(/Greenwich/);
      await press('Use my location');
      await press(/40.7N/);
      await press('Time controls');
      await page.getByRole('radio', { name: 'Paused' }).click();
      const before = await page.locator('.time-controls__display').innerText();
      await press('Time controls');
      await press('Find in sky');
      await press(/^Find Jupiter,/);
      await page.waitForTimeout(1100);
      if (!touch) {
        await page.mouse.move(132, 269);
        await page.mouse.wheel(
          0,
          (Math.log(1400) / Math.log(0.95)) * (process.platform === 'darwin' ? 10 : 30),
        );
        await page.waitForTimeout(1500);
        await page.mouse.down();
        await page.mouse.move(199, 291, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(1200);
      }
      await shot('start');
      const original = await page.evaluate(() => window.view);
      if (!touch) assert.ok(original[0] > 20);
      await press('Find in sky');
      await press('Save this sky');
      await button(/^Restore sky 1/).waitFor();
      await shot('album');
      const peak = await page.locator('.sky-album img').evaluate(async (img) => {
        await img.decode();
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.drawImage(img, 0, 0, 300, 150);
        return ctx
          .getImageData(0, 0, 300, 150)
          .data.reduce((n, v, i) => (i % 4 === 3 ? n : Math.max(n, v)), 0);
      });
      assert.ok(peak > 30, 'Empty thumbnail ' + peak);
      await press('Find in sky');
      await press('Fly to Jupiter in the Orrery');
      await page.waitForURL('**/planets/jupiter');
      await page.waitForTimeout(touch ? 500 : 2300);
      await shot('away');
      await press('Time controls');
      await page.getByLabel('Jump to date').fill('2028-03-04');
      await press('Time controls');
      await press('Explore scenes at Jupiter');
      await shot('return');
      await press('Restore my launch moment');
      await button('Find in sky').waitFor();
      await same(original);
      await shot('home');
      await press('Time controls');
      assert.equal(await page.locator('.time-controls__display').innerText(), before);
      assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
      await press('Time controls');
      await press(/40.7N/);
      await page.getByRole('spinbutton', { name: 'Lat', exact: true }).fill('34');
      await press(/34.0N/);
      await press('Find in sky');
      await press(
        await button(/^Find [A-Z].*?,/)
          .last()
          .getAttribute('aria-label'),
      );
      await page.waitForTimeout(700);
      await press('Find in sky');
      await press('Save this sky');
      await button(/^Restore sky 2/).waitFor();
      await shot('two');
      await press(/^Restore sky 2/);
      await same(original);
      await button(/40.7N/).waitFor();
      await press('Find in sky');
      await press('Remove sky 1');
      assert.equal(await button(/^Restore sky /).count(), 1);
      const persisted = await page.evaluate(() =>
        JSON.stringify([history.state, location.href, localStorage, sessionStorage]),
      );
      assert.doesNotMatch(persisted, /40\.73|-73\.95|image\/jpeg/);
      await page.goto('/planets/earth', { waitUntil: 'networkidle' });
      await press('Explore scenes at Earth');
      await press('Local sky');
      await press('Find in sky');
      await button('Save this sky').waitFor();
      assert.equal(await button(/^Restore sky /).count(), 0);
      assert.deepEqual(errors, []);
      console.log('Sky moments passed', touch);
    } catch (e) {
      console.error(
        page.url(),
        errors,
        await page
          .locator('button:visible')
          .evaluateAll((a) => a.map((b) => b.ariaLabel || b.textContent).slice(-17)),
      );
      await page.screenshot({ path: '/tmp/moment-fail.jpg' });
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
