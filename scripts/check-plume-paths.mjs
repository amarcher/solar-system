import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const phone of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: phone ? { width: 390, height: 844 } : { width: 1120, height: 694 },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const errors = [];
    await p.route('**/*', r => new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort());
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, camera) => {
          const blue = scene.getObjectByName('Pillan plume path');
          if (!blue) return;
          window.plumeScene = scene;
          // Both guides and the eruption must render through the ground camera.
          if (camera.layers.isEnabled(10)) {
            const gold = scene.getObjectByName('Prometheus plume path');
            const vent = blue.parent.parent;
            window.commonPass = [vent, blue, gold].every((m) => m.layers.test(camera.layers));
          }
        };
      });
    });
    await p.goto('/?scene=io-plains', { waitUntil: 'networkidle' });
    const reveal = () => (phone ? p.touchscreen.tap(90, 290) : p.mouse.click(200, 290));
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      await (phone ? b.tap() : b.click());
    };
    await p.waitForTimeout(800);
    assert.equal(await p.evaluate(() => !!window.plumeScene), false);
    await reveal();
    await press('More');
    await press('Compare plume heights');
    await p.waitForFunction(() => window.commonPass);
    const clocks = () =>
      p.evaluate(() =>
        ['Prometheus', 'Pillan'].map(
          (name) => plumeScene.getObjectByName(name + ' plume path').material.uniforms.elapsed.value,
        ),
      );
    if (!phone) {
      await p.waitForFunction(
        () => plumeScene.getObjectByName('Pillan plume path').material.uniforms.elapsed.value > 60,
      );
      await p.keyboard.press('Space');
    }
    await p.waitForTimeout(300);
    const frozen = await clocks();
    assert.equal(frozen[0], frozen[1]);
    await p.waitForTimeout(450);
    assert.deepEqual(await clocks(), frozen);
    if (phone) {
      await reveal();
      await press('Resume');
    } else await p.keyboard.press('Space');
    await p.waitForTimeout(600);
    const resumed = await clocks();
    assert.ok(resumed[0] > frozen[0]);
    assert.equal(resumed[0], resumed[1]);
    if (!(await p.getByRole('button', { name: 'More', exact: true }).isVisible())) await reveal();
    await press('More');
    await press('Hide plume paths');
    await p.waitForFunction(
      () =>
        !plumeScene.getObjectByName('Pillan plume path') && !plumeScene.getObjectByName('Prometheus plume path'),
    );
    assert.deepEqual(errors, []);
    console.log({ phone, frozen, resumed });
    await p.close();
  }
} finally {
  await browser.close();
}
