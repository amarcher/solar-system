import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4324';
try {
  for (const name of ['neptune', 'uranus']) {
    const mobile = name === 'uranus';
    const page = await browser.newPage({
      baseURL,
      reducedMotion: 'reduce',
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1120, height: 720 },
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript((mobile) => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value) => {
            if (mobile) throw Error('denied');
            window.copy = value;
          },
        },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, camera) => {
          const obj = scene.getObjectByName('Seasonal planet') || scene.getObjectByName('Voyager 2 position');
          if (!obj) return;
          const data = scene.getObjectByName('Encounter triton') || obj;
          const u = data.material.uniforms;
          const img = (u.photo || u.globe)?.value?.image?.src;
          if (img)
            window.state = {
              img,
              transform: [
                ...obj.matrixWorld.elements,
                ...data.matrixWorld.elements,
                ...camera.projectionMatrix.elements,
              ],
            };
        };
      });
    }, mobile);
    const press = (name) => page.getByRole('button', { name, exact: true })[mobile ? 'tap' : 'click']();
    const shot = async (label) => {
      await page.waitForFunction(
        (id) => window.state?.img.includes(id),
        mobile ? (process.env.EARTH_RINGS ? 'earth' : 'saturn') : 'triton',
      );
      await page.waitForTimeout(650);
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/share-' + name + '-' + label + '.jpg', quality: 95 });
      return page.evaluate(() => state);
    };
    await page.goto('/planets/' + name + '?' + (mobile ? 'seasons' : 'encounter') + '=1&utm_source=test', {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: 'Copy view link' }).waitFor();
    if (mobile) {
      await press('Compare Saturn');
      if (process.env.EARTH_RINGS) {
        await press('Compare Earth');
        await press('Give Earth rings');
      }
      await press('Next season');
      await press('Follow planet');
      if (process.env.UPRIGHT) await press('Straighten the axis');
    } else {
      await press('Whole path');
      await press('Closest to Neptune');
      await press('Closest to Triton');
      await page.mouse.move(490, 360);
      await page.mouse.down();
      await page.mouse.move(681, 308, { steps: 6 });
      await page.mouse.up();
      await page.mouse.wheel(0, -70);
    }
    const before = await shot('before');
    await press('Copy view link');
    const link = mobile
      ? await page.getByLabel('View link', { exact: true }).inputValue()
      : await page.evaluate(() => window.copy);
    assert.ok(link.includes('moment=') && !link.includes('utm_source'));
    await page.goto(link, { waitUntil: 'networkidle' });
    const after = await shot('after');
    assert.equal(before.img, after.img);
    if (mobile && process.env.EARTH_RINGS) {
      assert.ok(link.includes('ringed-'));
      await page.getByRole('button', { name: 'Remove imaginary rings' }).waitFor();
    }
    if (mobile && process.env.UPRIGHT) {
      assert.ok(link.includes('upright-follow'));
      await page.getByRole('button', { name: 'Restore natural tilt' }).waitFor();
    }
    const delta = Math.max(...before.transform.map((x, i) => Math.abs(x - after.transform[i])));
    assert.ok(delta < 0.000001, String(delta));
    await press('Resume motion');
    await page.waitForTimeout(450);
    assert.notDeepEqual(after.transform, await page.evaluate(() => state.transform));
    await press(mobile ? 'Back to Uranus' : 'Back to Neptune');
    await page.waitForFunction(() => !location.search.includes('moment='));
    assert.deepEqual(errors, []);
    console.log(link, delta);
    await page.close();
  }
} finally {
  await browser.close();
}
