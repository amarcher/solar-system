// Reach a family of scenes from the main gallery, without deep links.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 650 },
      hasTouch: touch,
      isMobile: touch,
    });
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, scene, camera) => {
          if (!camera.isPerspectiveCamera) return;
          const plane = scene.getObjectByName('resonance-plane-io');
          if (!plane) return;
          plane.traverseVisible((mesh) => {
            if (mesh.userData.destination?.id !== 'io' || !mesh.isMesh) return;
            // The full projection catches changes in framing, rotation and lens.
            const projection = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
            const matrix = projection.multiply(mesh.matrixWorld).toArray();
            // During playback north rolls with respect to Io as the orbit
            // tilts. Read the eye direction in Io's own frame from clip W,
            // removing the illustrated change in each axis length.
            const basis = [matrix[3] / mesh.scale.x, matrix[7] / mesh.scale.y, matrix[11] / mesh.scale.z];
            window.ioFrame = {
              matrix,
              basis,
              angle: Math.atan2(-mesh.parent.position.z, mesh.parent.position.x),
              heat: !!mesh.getObjectByName('JIRAM 4.8 μm'),
              outline: !!plane.getObjectByName('Io equal-volume reference'),
            };
            window.recordIo?.push(window.ioFrame);
          });
        };
      });
    });
    const frame = () => p.evaluate(() => ioFrame);
    const difference = (a, b) => Math.max(...a.matrix.map((v, i) => Math.abs(v - b.matrix[i])));
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    p.setDefaultTimeout(6000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = async (target) => {
      const control = typeof target === 'string' ? button(target) : target;
      if (touch) await control.tap();
      else await control.click();
    };
    const scene = async (id) => {
      await p.waitForURL((url) => url.searchParams.get('scene') === id);
      await p.waitForTimeout(240);
    };
    const choices = p.getByRole('group', { name: 'Nearby scenes' });
    const menu = async () => {
      if (!(await button('More').isVisible())) {
        if (touch) await p.touchscreen.tap(22, 50);
        else await p.mouse.click(22, 50);
      }
      await press('More');
      await choices.waitFor();
      await choices.locator('img').evaluateAll((els) => Promise.all(els.map((el) => el.decode())));
    };
    try {
      await p.goto('/');
      await press('Explore scenes');
      const canvas = await p.locator('[data-solar-canvas] canvas').elementHandle();
      await press(p.getByRole('link', { name: /Compare tides/ }));
      await scene('tide-lineup');
      await p.locator('.tide-gestures').waitFor();
      await p.waitForTimeout(550);
      await p.keyboard.press('Space');
      await menu();
      const io = choices.getByRole('button', { name: 'Watch Io flex' });
      if (touch) {
        const box = await io.boundingBox();
        const cdp = await p.context().newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: box.x + 25, y: box.y + 20 }],
        });
        await p.locator('.pilot-hint').waitFor();
        await p.waitForFunction(() => document.querySelector('.pilot-nearby video')?.currentTime > 0.3);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await io.hover();
        await p.waitForFunction(() => document.querySelector('.pilot-nearby video')?.currentTime > 0.3);
      }
      await scene('tide-lineup');
      await p.locator('.tide-gestures').waitFor();
      await p.waitForTimeout(550);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/related-' + touch + '.jpg', quality: 95 });
      await press(io);
      await scene('io-flex');
      await p.locator('[data-follow="io"]').waitFor();
      await p.waitForTimeout(1300);
      const initial = await frame();
      const { width, height } = p.viewportSize();
      const x = width / 2,
        y = height / 2;
      if (touch) {
        const cdp = await p.context().newCDPSession(p);
        const fingers = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        for (let i = 0; i <= 10; i++)
          await fingers(i ? 'touchMove' : 'touchStart', [{ x: x + i * 8, y: y - i * 4, id: 1 }]);
        await fingers('touchEnd', []);
        for (let i = 0; i <= 10; i++) {
          const d = 55 + i * 2;
          await fingers(i ? 'touchMove' : 'touchStart', [
            { x: x - d, y, id: 1 },
            { x: x + d, y, id: 2 },
          ]);
          await p.waitForTimeout(24);
        }
        await fingers('touchEnd', []);
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + 80, y - 40, { steps: 10 });
        await p.mouse.up();
        await p.mouse.wheel(0, -130);
      }
      await p.waitForTimeout(1800);
      const aimed = await frame();
      assert.ok(aimed.outline && !aimed.heat && difference(initial, aimed) > 0.01);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-framed-' + touch + '.jpg', quality: 95 });
      await menu();
      await press('Io’s volcanoes');
      await scene('io-heat');
      await p.waitForTimeout(1500);
      const mapped = await frame();
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-mapped-' + touch + '.jpg', quality: 95 });
      console.log({
        touch,
        framingChange: difference(aimed, mapped),
        phaseChange: mapped.angle - aimed.angle,
      });
      assert.ok(!mapped.outline && mapped.heat && difference(aimed, mapped) < 0.0001);
      await p.keyboard.press('Space');
      await p.waitForTimeout(350);
      await p.evaluate(() => {
        window.recordIo = [];
      });
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Watch Io flex');
      await field.press('Enter');
      await scene('io-flex');
      const playback = await p.evaluate(() => {
        const frames = window.recordIo;
        delete window.recordIo;
        return frames;
      });
      assert.ok(playback[0].heat && playback.at(-1).outline && playback.every((f) => f.heat !== f.outline));
      const steps = playback.slice(1).map((f, i) => {
        const delta = f.angle - playback[i].angle;
        return Math.atan2(Math.sin(delta), Math.cos(delta));
      });
      const drift = Math.max(
        ...playback.map((f) => Math.max(...f.basis.map((v, i) => Math.abs(v - mapped.basis[i])))),
      );
      console.log({ touch, frames: playback.length, drift, largestStep: Math.max(...steps) });
      assert.ok(
        steps.every((d) => d >= 0 && d < 0.2) && steps.reduce((s, d) => s + d, 0) > 0.08 && drift < 0.001,
      );
      await p.keyboard.press('Space');
      await p.keyboard.press('Escape');
      await scene('io-heat');
      await p.keyboard.press('Escape');
      await scene('io-flex');
      assert.ok((await frame()).basis.every((v, i) => Math.abs(v - aimed.basis[i]) < 0.001));
      await p.keyboard.press('Escape');
      await scene('tide-lineup');
      await p.locator('.tide-gestures').waitFor();
      await p.waitForTimeout(550);
      await p.keyboard.press('m');
      await button('Resume').waitFor();
      await press('Back');
      await p.locator('.pilot').waitFor({ state: 'detached' });
      assert.ok(await canvas.evaluate((c) => c.isConnected));
      assert.deepEqual(errors, []);
      console.log(
        touch ? 'Touch' : 'Mouse',
        'gallery, preview, Io flex, hot spots, paused Back and exit passed',
      );
    } catch (error) {
      console.log(
        p.url(),
        await p.locator('.pilot-panel button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))),
        errors,
      );
      throw error;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
