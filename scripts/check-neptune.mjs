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
      window.maxOffset = 0;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (renderer, scene, camera) => {
          const route = scene.getObjectByName('Voyager 2 position');
          const body =
            scene.getObjectByName('Encounter neptune') || scene.getObjectByName('Encounter triton');
          if (!body) return;
          if (!route) {
            const point = body.getWorldPosition(body.position.clone()).project(camera);
            window.maxOffset = Math.max(maxOffset, Math.hypot(point.x, point.y));
          }
          const project = (obj) => {
            const point = obj.getWorldPosition(obj.position.clone()).project(camera);
            return [((1 + point.x) * innerWidth) / 2, ((1 - point.y) * innerHeight) / 2];
          };
          window.where = (id) => project(scene.getObjectByName('Encounter ' + id));
          body.onAfterRender = () => {
            if (!body.material.uniforms.mapped.value) return;
            // Check the value the compiled shader saw. A correct JS uniform
            // can be disconnected after React updates the material props.
            const gl = renderer.getContext(),
              program = gl.getParameter(gl.CURRENT_PROGRAM);
            const light = gl.getUniform(program, gl.getUniformLocation(program, 'sun'));
            const sun = body.material.uniforms.sun.value;
            const gpu = sun.clone().fromArray(light);
            const mismatch = sun.distanceTo(gpu);
            const distance = route ? route.position.length() : camera.position.distanceTo(body.position);
            samples.push({
              id: body.name,
              route: !!route,
              km: distance * 400000,
              mismatch,
              z: gpu.transformDirection(body.modelViewMatrix).z,
            });
          };
        };
      });
    });
    const press = async (name) => {
      await p.mouse.move(30, 24);
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const shot = async (id) => {
      await p.waitForTimeout(320);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/nav-' + touch + '-' + id + '.jpg', quality: 95 });
      return p.evaluate(() => samples.at(-1));
    };
    const tap = async (id) => {
      const [x, y] = await p.evaluate((id) => where(id), id);
      if (touch) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
    };
    try {
      await p.goto('/planets/neptune' + (touch ? '?encounter=1' : ''), { waitUntil: 'networkidle' });
      if (!touch) {
        await press('Explore scenes at Neptune');
        await press('Voyager 2 at Neptune');
      }
      await p.waitForFunction(() => samples.length > 4);
      const a = await shot('approach');
      const b = await shot('flight');
      if (touch) assert.equal(a.km, b.km);
      else assert.ok(a.km > b.km);
      await press('Closest to Neptune');
      const n = await shot('planet');
      assert.ok(Math.abs(n.km - 29236) < 0.1, JSON.stringify(n));
      await tap('neptune');
      assert.ok((await shot('path')).route);
      await press('Closest to Triton');
      await shot('moon-path');
      await tap('triton');
      const t = await shot('moon');
      assert.ok(Math.abs(t.km - 39734.36) < 0.1, JSON.stringify(t));
      await press('Whole path');
      await press('Ride with Voyager');
      const scrub = async (seconds) =>
        p.locator('.ice-view input').evaluate((el, t) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, t);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }, seconds);
      await scrub(24);
      const night = await shot('night');
      assert.ok(Math.abs(night.z + 0.95751) < 0.0001);
      await press('Resume motion');
      await p.waitForFunction(() => samples.at(-1)?.id === 'Encounter triton');
      await press('Pause motion');
      const max = await p.evaluate(() => Math.max(...samples.map((x) => x.mismatch)));
      assert.ok(max < 1e-6, String(max));
      assert.ok(await p.evaluate(() => maxOffset < 1e-6));
      await press('About Voyager 2');
      await p.getByText(/gray on Triton/i).waitFor();
      await p.keyboard.press('Escape');
      await press('Back to Neptune');
      await p.waitForFunction(() => !location.search.includes('encounter'));
      assert.deepEqual(errors, []);
      console.log({ touch, neptune: n.km, triton: t.km, max });
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
