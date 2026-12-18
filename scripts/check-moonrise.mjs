import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
      viewport: phone ? { width: 390, height: 844 } : { width: 960, height: 600 },
      permissions: ['geolocation'],
    });
    const errors = [],
      requests = [];
    page.setDefaultTimeout(6500);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.pathname.includes('sky-coast')) requests.push(url.href);
      return url.origin === baseURL ? r.continue() : r.abort();
    });
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, s, eye) => {
          let u;
          s.traverse((o) => {
            if (o.material?.uniforms?.shores) u = o.material.uniforms;
          });
          if (!u) return;
          window.site = u;
          const moon = scene.getObjectByName('Sky Moon');
          if (window.track) {
            const p = moon.position.clone().project(eye);
            window.framesLog.push({
              alt: moon.userData.altitude,
              visible: moon.visible,
              x: p.x,
              y: p.y,
              zoom: eye.zoom,
              orientation: eye.quaternion.toArray(),
              level: u.illumination.value,
            });
          }
        };
      });
    });
    await page.clock.setFixedTime(new Date('2026-01-05T04:00:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    assert.equal(requests.length, 0);
    const button = (name) => page.getByRole('button', { name });
    await button('Explore scenes at Earth').click();
    await button('Local sky').click();
    await page.waitForFunction(() => window.site);
    async function locate(latitude, longitude) {
      await page.mouse.move(60, 380);
      await page.context().setGeolocation({ latitude, longitude });
      await page.locator('.observer-picker__toggle').click();
      await button('Use my location').click();
      await page.waitForFunction(
        ([lat, lon]) =>
          Math.abs(site.offset.value - (lat * 0.19 + Math.sin((lon * Math.PI) / 180) * 8)) < 0.0001,
        [latitude, longitude],
      );
      await page.locator('.observer-picker__toggle').click();
    }
    await locate(0, -150);

    await button('Find in sky').click();
    await page.screenshot({ path: '/tmp/rise-menu' + phone + '.png' });
    await page.evaluate(() => {
      window.framesLog = [];
      window.track = true;
    });
    const rise = button('Watch moonrise');
    await (phone ? rise.tap() : rise.click());
    await page.mouse.move(48, 200);
    await page.waitForFunction(() => window.framesLog.at(-1)?.zoom > 1);
    if (!phone) {
      await page.waitForFunction(() => window.framesLog.at(-1).alt > -0.12);
      await page.screenshot({ path: '/tmp/rise-contact.png' });
      await page.waitForTimeout(21400);
    } else await page.waitForTimeout(4800);
    await page.screenshot({ path: '/tmp/rise-end' + phone + '.png' });
    const results = await page.evaluate(() => {
      window.track = false;
      const f = framesLog.filter((x) => x.zoom > 1);
      return {
        first: f[0],
        end: f.at(-1),
        count: f.length,
        partial: f.filter((x) => x.visible && x.alt < 0).length,
        stable: f.every((x) => x.orientation.every((v, i) => Math.abs(v - f[0].orientation[i]) < 0.0001)),
      };
    });
    console.log(phone, results, errors);
    assert.ok(results.stable && results.count > 30);
    if (phone) {
      assert.ok(results.first.visible && results.first.alt > 2);
      assert.equal(results.first.alt, results.end.alt);
    } else {
      assert.ok(!results.first.visible && results.partial > 0);
      assert.ok(results.end.visible && results.end.alt > 7 && results.end.level > 0.6);
      assert.ok(Math.abs(results.end.y) < 0.95);
    }
    await page.mouse.move(55, 250);
    await button('Time controls').click();
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    assert.ok(await page.getByRole('radio', { name: '2 min/s', exact: true }).isVisible());
    await button('Time controls').click();
    await button('Find in sky').click();
    await button('Restore time').click();
    await button('Time controls').click();
    const time = await page.locator('.time-controls__display').innerText();
    console.log(time);
    assert.match(time, /04:00 UTC/);
    assert.equal(
      await page.getByRole('radio', { name: '1x', exact: true }).getAttribute('aria-checked'),
      'true',
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
