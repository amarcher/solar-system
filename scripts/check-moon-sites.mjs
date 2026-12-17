import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [planet, moon, offset, mobile] of [
    ['jupiter', 'io', -0.1, false],
    ['jupiter', 'ganymede', 0.1, true],
    ['jupiter', 'callisto', -0.1, false],
    ['jupiter', 'europa', -0.1, false],
    ['jupiter', 'europa', 0.1, true],
    ['earth', 'moon', 0.07, false],
  ]) {
    const width = mobile ? 390 : 1100,
      height = mobile ? 844 : 720;
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
    );
    await p.addInitScript((id) => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          let globe, parent;
          scene.traverse((m) => {
            if (
              m.userData.destination?.id === (id === 'moon' ? 'earth' : 'jupiter') &&
              m.geometry?.type === 'SphereGeometry'
            )
              parent = m;
            if (m.userData.destination?.id === id && m.geometry?.type === 'SphereGeometry') globe = m;
          });
          if (!globe) return;
          const origin = eye.position.clone(),
            center = globe.getWorldPosition(origin.clone());
          const radius = globe.geometry.parameters.radius * globe.getWorldScale(origin.clone()).x;
          window.eyeSite = globe.worldToLocal(origin.clone()).normalize().toArray();
          if (parent) {
            const up = origin.clone().sub(center).normalize();
            const towardParent = parent.getWorldPosition(origin.clone()).sub(center).normalize();
            const ray = parent.getWorldPosition(origin.clone()).sub(origin).normalize();
            window.parentBelow =
              parent.getWorldPosition(origin.clone()).sub(origin).dot(up) <
              -parent.geometry.parameters.radius * parent.getWorldScale(origin.clone()).x;
            if (ray.dot(up) < 0) ray.projectOnPlane(up).normalize();
            window.miss = (eye.getWorldDirection(origin.clone()).angleTo(ray) * 180) / Math.PI;
            window.altitude = (Math.asin(up.dot(towardParent)) * 180) / Math.PI;
          }
          window.height = origin.distanceTo(center) / radius;
          window.predict = (x, y) => {
            const ray = origin
              .clone()
              .set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0.5)
              .unproject(eye)
              .sub(origin)
              .normalize();
            const delta = center.clone().sub(origin),
              along = delta.dot(ray);
            const distance = along - Math.sqrt(radius ** 2 - delta.lengthSq() + along ** 2);
            return globe.worldToLocal(origin.clone().addScaledVector(ray, distance)).normalize().toArray();
          };
        };
      });
    }, moon);
    await p.goto('http://localhost:4318/planets/' + planet + '/moons/' + moon + '?scene=orbit');
    await p.waitForFunction(() => window.predict);
    await p.waitForTimeout(1700);
    const x = Math.round(width / 2 + offset * Math.min(width, height)),
      y = Math.round(height * 0.5);
    const target = await p.evaluate(([x, y]) => window.predict(x, y), [x, y]);
    assert.ok(target.every(Number.isFinite));
    if (mobile) await p.touchscreen.tap(x, y);
    else await p.mouse.click(x, y);
    const land = p.getByRole('button', { name: /^Land on/i }).first();
    await land.waitFor();
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/' + moon + mobile + name + '.jpg', quality: 94 });
    };
    await shot('pin');
    assert.ok(await p.evaluate(() => window.height > 1.2));
    if (mobile) await land.tap();
    else if (moon === 'moon') {
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Land here');
      await field.press('Enter');
    } else await land.click();
    await p.waitForFunction(() => window.height < 1.02);
    await p.waitForTimeout(2000);
    await shot('site');
    const angle = () =>
      p.evaluate(
        (expected) =>
          (180 / Math.PI) *
          Math.acos(
            Math.min(
              1,
              expected.reduce((sum, x, i) => sum + x * window.eyeSite[i], 0),
            ),
          ),
        target,
      );
    const error = await angle();
    const altitude = await p.evaluate(() => window.altitude);
    console.log({ moon, mobile, target, error, altitude });
    // In the synchronous mesh frame -X points to the parent.
    assert.ok(Math.abs(altitude - (Math.asin(-target[0]) * 180) / Math.PI) < 0.3);
    assert.ok(error < 0.3);
    await p.waitForTimeout(750);
    assert.ok(Math.abs((await angle()) - error) < 0.01);
    if (!mobile) {
      // Deliberately pan off target. The turn must preserve our chosen site.
      await p.mouse.move(460, 300);
      await p.mouse.down();
      await p.mouse.move(770, 280, { steps: 14 });
      await p.mouse.up();
      await p.waitForTimeout(200);
      const before = await p.evaluate(() => window.miss);
      assert.ok(before > 20);
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Look back at ' + planet);
      await field.press('Enter');
      await p.waitForTimeout(1600);
      const after = await p.evaluate(() => window.miss);
      console.log({ planet, before, after });
      if (await p.evaluate(() => window.parentBelow)) {
        assert.match(await p.locator('.pilot-panel [role=status]').innerText(), /below the local horizon/);
        assert.ok(Math.abs(after - before) < 0.1);
        await p.keyboard.press('Escape');
      } else assert.ok(after < 0.1);
      assert.ok(Math.abs((await angle()) - error) < 0.01);
      await shot('turned');
    }
    if (planet === 'jupiter') {
      await p.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async (text) => {
              window.copied = text;
            },
          },
        }),
      );
      await p.evaluate(() => document.activeElement?.blur());
      if (!(await p.getByRole('button', { name: 'More', exact: true }).isVisible()))
        await p.keyboard.press('m');
      await p.getByRole('button', { name: 'More', exact: true }).click();
      await p.getByRole('button', { name: 'Copy view link' }).click();
      await p.getByRole('button', { name: 'Link copied' }).waitFor();
      const link = await p.evaluate(() => window.copied);
      assert.equal(new URL(link).pathname, '/planets/jupiter/moons/' + moon);
      console.log('Shared site', link);
      await p.goto(link);
      await p.waitForFunction(() => window.height < 1.02);
      await p.waitForTimeout(1700);
      assert.ok(Math.abs((await angle()) - error) < 0.01);
      await shot('shared');
    }
    await p.keyboard.press('f');
    await p.waitForTimeout(1600);
    assert.ok((await angle()) > error + 0.01);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
