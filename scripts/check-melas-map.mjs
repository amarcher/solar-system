import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL: 'http://localhost:4318',
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1000, height: 700 },
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(11000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = (_, scene, camera) => {
            const grid = scene.getObjectByName('surface-tiles-mars');
            if (!grid?.visible || !camera.isPerspectiveCamera) return;
            const pt = grid.worldToLocal(camera.getWorldPosition(camera.position.clone())).normalize();
            window.coords = [
              360 + (Math.atan2(-pt.z, pt.x) * 180) / Math.PI,
              (-Math.asin(pt.y) * 180) / Math.PI,
            ];
          };
      });
      navigator.clipboard.writeText = async (text) => (window.copied = text);
    });
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (!(await b.isVisible()) && ['More', 'Fly', 'Back'].includes(name)) await p.keyboard.press('m');
      await (mobile ? b.tap() : b.click());
    };
    await p.goto('/planets/mars?scene=orbit&terrain=1', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.coords);
    await p.waitForTimeout(1300);
    await press('More');
    await press('Melas Chasma route map');
    const plate = p.locator('.melas-map canvas');
    await plate.waitFor();
    const box = await plate.boundingBox();
    for (const x of [56, 120]) {
      const position = { x: ((x + 0.5) / 256) * box.width, y: (104.5 / 192) * box.height };
      await (mobile ? plate.tap({ position }) : plate.click({ position }));
    }
    await p.screenshot({ path: '/tmp/chart-' + mobile + '.png' });
    await press('Copy view link');
    await p.waitForFunction(() => window.copied);
    const link = await p.evaluate(() => window.copied);
    console.log(link, await p.locator('.melas-map output').innerText());
    const [a, b] = new URL(link).searchParams.get('melas').split('-').map(Number);
    assert.ok(Math.abs((a % 256) - 56) <= 1 && Math.abs((b % 256) - 120) <= 1);
    const coords = (i) => [284 + ((i % 256) + 0.5) / 128, 10 + (Math.floor(i / 256) + 0.5) / 128];
    await press('Fly this route');
    await plate.waitFor({ state: 'detached' });
    if (mobile) {
      await p.waitForTimeout(650);
      const pos = await p.evaluate(() => coords);
      assert.ok(pos.every((x, i) => Math.abs(x - coords(a)[i]) < 0.00001));
      await press('Fly');
    }
    await p.waitForFunction(
      (target) => window.coords.every((x, i) => Math.abs(x - target[i]) < 0.00001),
      coords(b),
    );
    await p.waitForTimeout(400);
    const pos = await p.evaluate(() => coords);
    console.log('arrived', pos);
    assert.ok(pos.every((x, i) => Math.abs(x - coords(b)[i]) < 0.00001));
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
