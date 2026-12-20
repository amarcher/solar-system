// Track the real model transforms and shader inputs in the rendered scene.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1160, height: 780 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.stack || e.message));
    p.on('console', (e) => {
      if (/Shader Error|GL_INVALID|React error/.test(e.text())) errors.push(e.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.samples = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (gl, scene, c) => {
          const planet = scene.getObjectByName('Seasonal planet');
          if (!planet || !planet.material.uniforms.mapped.value) return;
          const sun = scene.getObjectByName('Seasonal Sun');
          const v = () => scene.position.clone();
          const pos = planet.getWorldPosition(v());
          const ray = sun.getWorldPosition(v()).sub(pos).normalize();
          const axis = planet.getWorldQuaternion(planet.quaternion.clone());
          const { sunDir, globe } = planet.material.uniforms;
          const rings = scene.getObjectByName('Seasonal rings');
          const point = pos.clone().project(c);
          samples.push({
            height: sunDir.value.y,
            ray: ray.toArray(),
            spin: planet.material.uniforms.spin.value,
            natural: !!scene.getObjectByName('Natural pole reference'),
            ringAlignment: rings
              ? Math.abs(
                  v()
                    .set(0, 0, 1)
                    .applyQuaternion(rings.getWorldQuaternion(rings.quaternion.clone()))
                    .dot(v().set(0, 1, 0).applyQuaternion(axis)),
                )
              : 1,
            alignment: ray.dot(sunDir.value.clone().applyQuaternion(axis)),
            pole: v().set(0, 1, 0).applyQuaternion(axis).toArray(),
            x: point.x,
            y: point.y,
            z: point.z,
            map: globe.value.image.src,
            rings: !!rings,
          });
          window.where = (index) => {
            const q = scene
              .getObjectByName('Season target ' + index)
              .getWorldPosition(v())
              .project(c);
            return [((1 + q.x) * innerWidth) / 2, ((1 - q.y) * innerHeight) / 2];
          };
        };
      });
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => button(name)[touch ? 'tap' : 'click']();
    const shot = async (id) => {
      await p.waitForTimeout(400);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/orbit-' + touch + '-' + id + '.jpg', quality: 96 });
    };
    const click = async (index) => {
      const [x, y] = await p.evaluate((i) => where(i), index);
      if (touch) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
    };
    const last = () => p.evaluate(() => samples.at(-1));
    try {
      await p.goto(touch ? '/planets/uranus?seasons=1' : '/planets/uranus', { waitUntil: 'networkidle' });
      if (!touch) {
        await press('Explore scenes at Uranus');
        await press('A year on Uranus');
      }
      await p.waitForFunction(() => samples.length >= 4);
      if (!touch) {
        await p.waitForTimeout(process.env.FULL_YEAR ? 38000 : 1600);
        const frames = await p.evaluate(() => samples);
        const start = frames[0],
          end = frames.at(-1);
        assert.ok(frames.length > 10);
        const alignment = Math.min(...frames.map((f) => f.alignment));
        const excursion = Math.max(...frames.map((f) => f.height)) - Math.min(...frames.map((f) => f.height));
        console.log('Playback', frames.length, alignment, excursion);
        assert.ok(alignment > 0.99999);
        assert.ok(excursion > (process.env.FULL_YEAR ? 1.97 : 0.008));
        assert.ok(frames.every((f) => f.pole.every((x, i) => Math.abs(start.pole[i] - x) < 0.00001)));
        assert.ok(end.rings);
        await p.mouse.move(600, 220);
      }
      await click(2);
      await p.waitForFunction(() => samples.at(-1).height > 0.99);
      await shot('summer');
      const hold = await last();
      await p.waitForTimeout(400);
      assert.deepEqual(await last(), hold);
      await click(4);
      await button('Whole orbit').waitFor();
      await p.waitForTimeout(touch ? 100 : 1100);
      await shot('follow');
      assert.ok(Math.abs((await last()).x) < 0.02);
      const bounds = await p.locator('footer[data-year]').boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= p.viewportSize().width);
      const compareTilt = async (world, direct) => {
        const initial = await last();
        if (direct) await click(6);
        else await press('Straighten the axis');
        await p.waitForFunction(() => samples.at(-1).natural && Math.abs(samples.at(-1).height) < 1e-7);
        const upright = await last();
        const sameRay = (ray) => ray.every((v, i) => Math.abs(v - initial.ray[i]) < 1e-10);
        assert.ok(sameRay(upright.ray));
        assert.equal(upright.spin, initial.spin);
        assert.ok(upright.ringAlignment > 0.99999 && upright.alignment > 0.99999);
        await shot(world + '-upright');
        await press('Restore natural tilt');
        await p.waitForFunction(
          (y) => !samples.at(-1).natural && Math.abs(samples.at(-1).height - y) < 1e-7,
          initial.height,
        );
        assert.ok(sameRay((await last()).ray));
        console.log('Solar latitude sine', world, initial.height, upright.height, (await last()).height);
      };
      await compareTilt('uranus', false);
      await press('Compare Saturn');
      await p.waitForFunction(() => samples.at(-1).map.includes('saturn'));
      await shot('saturn');
      assert.ok(Math.abs((await last()).height - 0.45) < 0.005);
      await compareTilt('saturn', false);
      await press('Compare Earth');
      await p.waitForFunction(() => samples.at(-1).map.includes('earth'));
      await shot('earth');
      assert.ok(!(await last()).rings);
      assert.ok(Math.abs((await last()).height - 0.398) < 0.005);
      await compareTilt('earth', true);
      await press('Straighten the axis');
      await p.waitForFunction(() => Math.abs(samples.at(-1).height) < 1e-7);
      if (!touch && process.env.FULL_YEAR) {
        await press('Resume motion');
        const i = await p.evaluate(() => samples.length);
        await p.waitForTimeout(38000);
        const year = await p.evaluate((i) => samples.slice(i), i);
        const max = Math.max(...year.map((f) => Math.abs(f.height)));
        assert.ok(max < 1e-7 && year.every((f) => f.alignment > 0.99999));
        let turns = 0;
        for (let n = 1; n < year.length; n++) turns += (year[n - 1].spin - year[n].spin + 3) % 3;
        assert.ok(turns > 3, 'Did not complete the upright orbit');
        console.log('Upright Earth over a year', year.length, max);
        await p.mouse.move(600, 220);
        await p.locator('footer[data-year] input').press('Home');
        await press('Next reference date');
        await press('Next reference date');
      }
      await press('Next reference date');
      await press('Next reference date');
      await p.waitForTimeout(250);
      assert.ok(Math.abs((await last()).height) < 1e-7);
      await press('Next reference date');
      await press('Next reference date');
      await press('Compare Uranus');
      await button('Straighten the axis').waitFor();
      await press('Whole orbit');
      await press('Next season');
      await p.waitForTimeout(1200);
      await shot('equinox');
      assert.ok(Math.abs((await last()).height) < 0.001);
      await press('Next season');
      await shot('winter');
      assert.ok((await last()).height < -0.99);
      await press('Back to Uranus');
      await button('Explore scenes at Uranus').waitFor();
      assert.equal(new URL(p.url()).search, '');
      assert.deepEqual(errors, []);
      for (const world of ['Earth', 'Saturn']) {
        const route = '/planets/' + world.toLowerCase();
        await p.goto(route + (touch ? '?seasons=1' : ''));
        if (!touch) {
          await press('Explore scenes at ' + world);
          await press('A year on ' + world);
        }
        await p.waitForFunction((id) => samples.at(-1)?.map.includes(id), world.toLowerCase());
        await press('Straighten the axis');
        await p.waitForFunction(() => samples.at(-1).natural && Math.abs(samples.at(-1).height) < 1e-7);
        await press('Back to ' + world);
        await button('Explore scenes at ' + world).waitFor();
        assert.equal(new URL(p.url()).pathname, route);
        assert.equal(new URL(p.url()).search, '');
      }
      assert.deepEqual(errors, []);
      console.log('Seasons passed', touch);
    } catch (e) {
      console.log(touch, p.url(), errors, await last());
      await p.screenshot({ path: '/tmp/season-fail.jpg' });
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
