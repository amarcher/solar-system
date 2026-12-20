import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: mobile ? { width: 390, height: 844 } : { width: 960, height: 600 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|webgl/i.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          const a = s.getObjectByName('ganymede-aurora');
          if (a?.parent.material.map) window.ribbon = a;
        };
      });
    });
    await p.goto('/?story=ganymede-aurora');
    const open = p.getByRole('button', { name: 'Open Ganymede’s aurora model' });
    await open.locator('img').evaluate((img) => img.decode());
    if (process.env.FRAMES) await p.screenshot({ path: process.env.FRAMES + '-story-' + mobile + '.jpg' });
    if (mobile) await open.tap();
    else await open.click();
    await p.waitForURL('**/planets/jupiter/moons/ganymede?scene=orbit');
    await p.waitForFunction(() => window.ribbon);
    await p.waitForTimeout(1800);
    const frames = [];
    for (const visible of [true, false, true]) {
      await p.evaluate((v) => {
        ribbon.visible = v;
      }, visible);
      await p.waitForTimeout(120);
      frames.push((await p.screenshot()).toString('base64'));
    }
    const button = (name) => p.getByRole('button', { name, exact: true });
    for (const [name, count] of [
      ['Compare without an ocean', 6],
      ['Hide gold trace', 4],
    ]) {
      if (!(await button('More').isVisible())) {
        if (mobile) await p.touchscreen.tap(32, 90);
        else await p.keyboard.press('m');
      }
      const press = async (name) => (mobile ? button(name).tap() : button(name).click());
      await press('More');
      await press(name);
      await p.waitForFunction((n) => ribbon.count === n, count, { timeout: 4000 });
      await p.waitForTimeout(600);
      assert.equal(new URL(p.url()).searchParams.get('compare'), count === 6 ? 'aurora' : null);
      if (process.env.FRAMES)
        await p.screenshot({ path: process.env.FRAMES + '-' + mobile + '-' + count + '.jpg', quality: 95 });
      frames.push((await p.screenshot()).toString('base64'));
    }
    const result = await p.evaluate(async (frames) => {
      const [first, off, again, model, restored] = await Promise.all(
        frames.map(async (src) => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, c.width, c.height).data;
        }),
      );
      const changes = [0, 0],
        gold = [0, 0],
        left = [0, 0];
      let drift = 0;
      for (let i = 2; i < first.length; i += 4) {
        const half = Number(i >= first.length / 2);
        if (model[i - 2] - first[i - 2] > 50 && model[i - 2] - model[i] > 30) gold[half]++;
        if (restored[i - 2] - first[i - 2] > 50 && restored[i - 2] - restored[i] > 30) left[half]++;
        if (first[i] - off[i] > 20) changes[Number(i >= first.length / 2)]++;
        if (Math.abs(again[i] - first[i]) > 20) drift++;
      }
      return { changes, gold, left, drift, time: ribbon.material.uniforms.seconds.value };
    }, frames);
    console.log(mobile ? 'touch' : 'desktop', result);
    assert.equal(result.time, 0);
    assert.ok(result.changes.every((n) => n > 50));
    assert.ok(result.drift < 10);
    assert.ok(result.gold.every((n) => n > 10));
    assert.ok(result.left.every((n) => n < 5));
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.waitForFunction(() => ribbon.material.uniforms.seconds.value > 0.3, null, { timeout: 5000 });
    let release;
    const wait = new Promise((resolve) => {
      release = resolve;
    });
    await p.route('**/scenes/ganymede-stis.jpg', async (route) => {
      await wait;
      await route.continue();
    });
    await p.goto('/planets/jupiter/moons/ganymede?scene=orbit&compare=aurora');
    await p.waitForFunction(
      () => window.ribbon?.count === 6 && ribbon.material.uniforms.magnification.value > 2.95,
    );
    const press = async (name) => (mobile ? button(name).tap() : button(name).click());
    if (!(await button('More').isVisible())) {
      if (mobile) await p.touchscreen.tap(32, 90);
      else await p.keyboard.press('m');
    }
    await press('More');
    await press('Hubble’s image of Ganymede’s auroras');
    const plate = p.locator('img[src$="ganymede-stis.jpg"]');
    const pending = p.locator('dialog.jupiter-photo[aria-busy="true"]');
    await pending.waitFor();
    assert.equal(await pending.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    if (process.env.FRAMES) await p.screenshot({ path: process.env.FRAMES + '-pending-' + mobile + '.jpg' });
    release();
    await pending.waitFor({ state: 'hidden' });
    await plate.waitFor();
    await plate.evaluate((img) => img.decode());
    assert.equal(await plate.evaluate((img) => img.naturalWidth), 1400);
    if (process.env.FRAMES) await p.screenshot({ path: process.env.FRAMES + '-stis-' + mobile + '.jpg' });
    await press('Zoom in');
    await press('Full image');
    await press('Return to scene');
    await plate.waitFor({ state: 'detached' });
    assert.equal(await p.evaluate(() => ribbon.count), 6);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
