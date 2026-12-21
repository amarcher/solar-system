// Read the white site marker against actual WebGL world positions, independent
// of the cached light/shadow vectors used to draw the diagram.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [site, scene, mobile] of [
    ['europa', 'europa', false],
    ['io', 'io-plains', true],
    ['ganymede', 'ganymede-grooves', false],
    ['callisto', 'callisto-basin', true],
  ]) {
    const page = await browser.newPage({
      baseURL,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1260, height: 760 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript((site) => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, root, eye) => {
          const bodies = {};
          root.traverseVisible((m) => {
            if (m.userData.destination && m.geometry?.type === 'SphereGeometry')
              bodies[m.userData.destination.id] = m;
          });
          if (!bodies[site] || !bodies.jupiter) return;
          const center = bodies[site].getWorldPosition(eye.position.clone());
          const axis = bodies.jupiter
            .getWorldPosition(eye.position.clone())
            .sub(center)
            .normalize();
          window.cosine = eye.position.clone().sub(center).normalize().dot(axis);
        };
      });
    }, site);
    await page.goto('/?scene=' + scene, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Number.isFinite(window.cosine));
    const map = page.locator('.local-tide');
    assert.equal(await map.count(), 0);
    const press = async (label) => {
      const button = page.getByRole('button', { name: label, exact: true });
      if (mobile) await button.tap();
      else await button.click();
    };
    if (!(await page.getByRole('button', { name: 'More', exact: true }).isVisible()))
      await page.keyboard.press('m');
    await press('More');
    await press('Show the local tide');
    await map.waitFor();
    const check = async () => {
      await page.waitForTimeout(500);
      const value = await map.locator('canvas').evaluate((canvas) => {
        const x = window.cosine;
        const y = Math.sqrt(1 - x * x);
        const pixel = canvas.getContext('2d').getImageData(216 + 127 * x, 256 - 127 * y, 1, 1).data;
        return { x, pixel: [...pixel] };
      });
      assert.deepEqual(value.pixel, [255, 255, 255, 255]);
      return value.x;
    };
    const start = await check();
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + '/after' + scene + (mobile ? 'phone' : '') + '.png',
      });
    for (const [name, expected] of [
      ['near side', 1],
      ['dividing line', 0],
      ['far side', -1],
    ]) {
      await press('Visit the ' + name);
      await page.waitForFunction((x) => Math.abs(window.cosine - x) < 0.001, expected);
      const actual = await check();
      assert.ok(Math.abs(actual - expected) < 0.001);
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + '/' + site + '-' + expected + '.png',
        });
    }
    for (const expected of [0, 1, start]) {
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction((x) => Math.abs(window.cosine - x) < 0.001, expected);
    }
    if (site === 'europa') {
      await page.keyboard.press('f');
      for (const key of 'eeeeewww') await page.keyboard.press(key);
      await page.waitForFunction((x) => Math.abs(window.cosine - x) > 0.055, start);
      const end = await check();
      console.log('Europa flight cosine', start, end);
      assert.ok(Math.abs(start - end) > 0.02);
    }
    if (mobile) await map.tap();
    else await map.click();
    await map.waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    console.log(site, 'passed', start);
    await page.close();
  }
} finally {
  await browser.close();
}
