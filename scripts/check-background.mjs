import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const portrait of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: portrait ? { width: 390, height: 844 } : { width: 1240, height: 820 },
      hasTouch: portrait,
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.clock.setFixedTime(new Date('2026-12-17T01:30:00Z'));
    await p.addInitScript(() => {
      window.samples = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onAfterRender = (_gl, s, c) => {
          const earth = s.getObjectByName('Earth map');
          if (!earth) return;
          const frame = {};
          const projection = c.projectionMatrix.elements;
          s.traverseVisible((o) => {
            const d = o.userData.destination;
            if (!o.isMesh || !o.geometry.parameters?.radius || !['sun', 'planet'].includes(d?.kind)) return;
            const pos = o.getWorldPosition(c.position.clone());
            const depth = -pos.applyMatrix4(c.matrixWorldInverse).z;
            const size = o.getWorldScale(c.position.clone()).x;
            const fraction =
              (size * o.geometry.parameters.radius * Math.max(projection[0], projection[5])) / depth;
            pos.applyMatrix4(c.projectionMatrix);
            frame[d.id] = {
              size,
              fraction,
              x: pos.x,
              y: pos.y,
              visible: depth > 0 && Math.max(Math.abs(pos.x), Math.abs(pos.y)) < 1,
            };
          });
          if (!frame.earth || !frame.sun) return;
          frame.pin = !!s.getObjectByName('earth-site-pin');
          frame.ink = s.getObjectByName('orbit-mars')?.material.uniforms.guideOpacity.value;
          samples.push(frame);
        };
      });
    });
    try {
      await p.goto('/planets/earth?shot=night&stop=home-earth&journey=long-way-home', {
        waitUntil: 'networkidle',
      });
      await p.locator('.journey__dots').waitFor();
      await p.waitForTimeout(900);
      const x = portrait ? 195 : 620,
        y = portrait ? 422 : 410;
      const right = portrait ? 108 : 230;
      if (portrait) await p.touchscreen.tap(x + right, y);
      else await p.mouse.click(x + right, y);
      await p.waitForFunction(() => samples.at(-1)?.pin);
      await p.waitForTimeout(1650);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/background-' + process.env.SHOTS + portrait + '.jpg', quality: 96 });
      const frames = await p.evaluate(() => samples.slice(-16));
      const last = frames.at(-1);
      console.log(
        portrait,
        Object.entries(last)
          .filter(([id, b]) => b.visible)
          .map(([id, b]) => [id, Math.round(b.fraction * 1000) / 10]),
        'ink',
        last.ink,
      );
      assert.ok(last.sun.fraction > 0 && last.sun.fraction <= 0.04);
      {
        assert.ok(frames.length > 4 && frames.every((f) => f.ink < 0.01 && f.earth.size >= 0.99));
        for (const f of frames)
          for (const [id, b] of Object.entries(f)) {
            if (id !== 'earth' && b.visible) assert.ok(b.fraction <= 0.041, id + ' ' + b.fraction);
          }
      }
      if (!portrait) {
        for (const [world, mode] of [
          ['saturn', 'Orrery'],
          ['uranus', 'Explore'],
        ]) {
          await p.goto('/planets/' + world, { waitUntil: 'networkidle' });
          if (mode === 'Explore') {
            await p.getByRole('button', { name: 'Change view' }).click();
            await p.getByRole('radio', { name: 'Explore', exact: true }).click();
          }
          await p.waitForFunction((id) => samples.at(-1)?.[id]?.visible && samples.at(-1).ink === 0, world);
          await p.waitForTimeout(1700);
          const frame = () => p.evaluate(() => samples.at(-1));
          const start = await frame();
          assert.ok(Math.abs(start[world].size - 1) < 0.001);
          assert.ok(start.sun.size < 1);
          await p.keyboard.press('ArrowUp');
          await p.waitForFunction(() => samples.at(-1).ink > 0.998 && samples.at(-1).sun.size > 0.998);
          const wide = await frame();
          assert.ok(Math.abs(wide[world].size - start[world].size) < 1e-6);
          if (process.env.SHOTS) await p.screenshot({ path: '/tmp/background-' + world + '-wide.jpg' });
          await p.keyboard.press('ArrowDown');
          await p.waitForFunction(() => samples.at(-1).ink < 0.001 && samples.at(-1).sun.size < 0.95);
          console.log(world, mode, 'pullback and return', start.sun.size, wide.sun.size);
        }
      }
      if (!portrait) {
        // Hold the same alignment with Mars clear of Earth. The globe
        // projects to about 6px across. Tap outside it, inside the halo.
        await p.emulateMedia({ reducedMotion: 'reduce' });
        await p.goto('/planets/earth?shot=night', { waitUntil: 'networkidle' });
        await p.waitForFunction(() => samples.at(-1)?.mars?.visible && samples.at(-1)?.ink === 0);
        const mars = await p.evaluate(() => samples.at(-1).mars);
        assert.ok(mars.fraction * 820 < 12);
        await p.mouse.click(620 * (1 + mars.x) + 12, 410 * (1 - mars.y));
        await p.waitForURL('**/planets/mars');
      }
      assert.deepEqual(errors, []);
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
