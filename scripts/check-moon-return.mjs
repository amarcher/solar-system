// Compare the saved site with the rendered, deforming mesh in pixel space.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL || 'http://localhost:4396';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const cases = [{ id: 'io', phone: false, flex: true }, { id: 'io', phone: true, flex: true }];
  if (process.argv.includes('--all'))
    for (const id of ['moon', 'io', 'europa', 'ganymede', 'callisto'])
      cases.push({ id, phone: false, flex: false });
  for (const { id, phone, flex } of cases) {
    const p = await browser.newPage({
      baseURL, viewport: phone ? { width: 390, height: 844 } : { width: 1060, height: 702 },
      isMobile: phone, hasTouch: phone,
    });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    await p.addInitScript(id => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_, scene, camera) => {
          const pin = scene.getObjectByName('Return to departure site');
          const terrain = scene.getObjectByName('surface-tiles-' + id);
          if (!camera.isPerspectiveCamera || !pin || !terrain) return;
          const body = terrain.parent;
          window.eye = body.worldToLocal(camera.position.clone()).normalize();
          window.visible = pin.visible;
          if (!pin.visible || !window.departed) return;
          const actual = body.localToWorld(departed.clone().multiplyScalar(body.geometry.parameters.radius)).project(camera);
          const projected = pin.position.clone().project(camera);
          const error = Math.hypot((actual.x - projected.x) * innerWidth / 2, (actual.y - projected.y) * innerHeight / 2);
          window.sample = { x: (1 + projected.x) * innerWidth / 2, y: (1 - projected.y) * innerHeight / 2,
            error, stretch: body.scale.x };
        };
      });
    }, id);
    const tap = (x, y) => phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
    const press = async name => {
      const button = p.getByRole('button', { name, exact: true });
      if (phone) await button.tap();
      else await button.click();
    };
    const parent = id === 'moon' ? 'earth' : 'jupiter';
    const path = flex ? '/?scene=io-plains' : '/planets/' + parent + '?pilot=1&moon=' + id + '&land=1';
    await p.goto(path, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.eye);
    await p.waitForTimeout(1200);
    if (phone) {
      await tap(55, 55);
      await press('Hover');
    } else if (flex) await p.keyboard.press('f');
    await p.waitForTimeout(500);
    await p.evaluate(() => { window.departed = eye.clone(); });
    if (flex) {
      if (phone) await tap(55, 55);
      else await p.keyboard.press('m');
      await press('More');
      await press('Watch Io flex');
      await p.locator('.io-orbit-guide').waitFor();
    } else await p.keyboard.press('ArrowUp');
    await p.waitForFunction(() => window.sample && visible);
    await p.waitForTimeout(1200);
    const samples = await p.evaluate(async () => {
      const readings = [];
      for (let i = 0; i < 60; i++) {
        await new Promise(requestAnimationFrame);
        if (visible) readings.push(sample);
      }
      return readings;
    });
    const maxError = Math.max(...samples.map(s => s.error));
    console.log({ id, phone, flex, frames: samples.length, maxError });
    assert.equal(samples.length, 60);
    assert.ok(maxError < 1);
    const stretch = samples.map(s => s.stretch);
    if (flex) assert.ok(Math.max(...stretch) - Math.min(...stretch) > .001);
    if (flex && !phone) {
      await p.keyboard.press('c');
      await p.waitForFunction(() => !visible);
      await p.keyboard.press('c');
      await p.waitForFunction(() => visible);
      for (const [a, b] of [[150, 500], [500, 150]]) {
        await p.mouse.move(a, 180);
        await p.mouse.down();
        await p.mouse.move(b, 180, { steps: 15 });
        await p.mouse.up();
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(() => visible), b === 150);
      }
    }
    if (flex && process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + (phone ? '/phone.png' : '/desktop.png') });
    const { x, y } = await p.evaluate(() => sample);
    if (!flex) assert.ok(Math.hypot(x - 530, y - 351) < 1, 'Site out of center on ' + id);
    await tap(x, y);
    await p.locator('.io-orbit-guide').waitFor({ state: 'detached' });
    await p.waitForTimeout(2000);
    const drift = await p.evaluate(() => eye.angleTo(departed));
    console.log({ drift });
    assert.ok(drift < .0001);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
