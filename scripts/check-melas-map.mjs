import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4318';
const summit = !!process.env.OLYMPUS;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1000, height: 700 },
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && /shader error|failed to compile/i.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(summit ? 30000 : 11000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = (_, scene, camera) => {
            const grid = scene.getObjectByName('surface-tiles-mars');
            if (!grid?.visible || !camera.isPerspectiveCamera) return;
            const sky = scene.getObjectByName('Martian sky');
            if (sky?.visible) window.projectedSun = camera.position.clone().add(sky.material.uniforms.sun.value).project(camera).toArray();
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
    if (summit) {
      await p.getByLabel('Mars region').selectOption('olympus');
      await p.getByText('Δ 2.60 km').waitFor();
    } else
      for (const x of [56, 120]) {
        const position = { x: ((x + 0.5) / 256) * box.width, y: (104.5 / 192) * box.height };
        await (mobile ? plate.tap({ position }) : plate.click({ position }));
      }
    await p.screenshot({ path: (summit ? '/tmp/olympus-chart-' : '/tmp/chart-') + mobile + '.png' });
    await press('Copy view link');
    await p.waitForFunction(() => window.copied);
    const link = await p.evaluate(() => window.copied);
    console.log(link, await p.locator('.melas-map output').innerText());
    const [a, b] = new URL(link).searchParams
      .get(summit ? 'olympus' : 'melas')
      .split('-')
      .map(Number);
    if (summit) assert.deepEqual([a, b], [34904, 30768]);
    else assert.ok(Math.abs((a % 256) - 56) <= 1 && Math.abs((b % 256) - 120) <= 1);
    const coords = (i) =>
      summit
        ? [225.75 + ((i % 256) + 0.5) / 128, -19.125 + (Math.floor(i / 256) + 0.5) / 128]
        : [284 + ((i % 256) + 0.5) / 128, 10 + (Math.floor(i / 256) + 0.5) / 128];
    await press('Fly this route');
    await plate.waitFor({ state: 'detached' });
    if (mobile) {
      await p.waitForTimeout(650);
      const pos = await p.evaluate(() => coords);
      assert.ok(pos.every((x, i) => Math.abs(x - coords(a)[i]) < 0.00001));
      await press('Fly');
    }
    if (process.env.MARS_SKY) {
      await p.waitForTimeout(500);
      await press('More');
      await press('Look at the Sun');
      await p.waitForFunction(() => {
        const sun = window.projectedSun;
        return sun && Math.abs(sun[0]) < .04 && sun[1] > .1 && sun[1] < .65;
      });
      await p.waitForTimeout(300);
      const sun = await p.evaluate(() => window.projectedSun);
      console.log('Sun position in clip space', sun);
      assert.ok(sun && Math.abs(sun[0]) < .08 && sun[1] > .1 && sun[1] < .7);
      await p.screenshot({path:'/tmp/sky-'+summit+'-'+mobile+'.png'});
    }
    if (summit) {
      await p.waitForTimeout(1300);
      await p.screenshot({ path: '/tmp/olympus-flight-' + mobile + '.jpg' });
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
