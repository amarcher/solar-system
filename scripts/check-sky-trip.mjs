import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

// DAY=1 launches toward Venus above New York in daylight. Default is Jupiter at night.
const daytime = !!process.env.DAY;
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      permissions: ['geolocation'],
      geolocation: { latitude: 40.73, longitude: -73.95 },
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    // Observe the camera and world matrices used for each rendered frame.
    await page.addInitScript(() => {
      window.tripFrames = [];
      const readback = document.createElement('canvas');
      readback.width = 32;
      readback.height = 24;
      const ctx = readback.getContext('2d', { willReadFrequently: true });
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (renderer, scene, camera) => {
          if (!window.tracking) return;
          const axis = scene.getObjectByName('planet-axis-' + window.tracking);
          if (!axis) return;
          const p = axis.getWorldPosition(camera.position.clone());
          const range = p.distanceTo(camera.position);
          p.project(camera);
          const frame = { error: Math.hypot(p.x, p.y), range, guides: camera.userData.skyGuides };
          tripFrames.push(frame);
          const earth = scene.getObjectByName('earth-departure');
          if (!earth?.visible) return;
          const u = earth.material.uniforms;
          frame.phase = u.progress.value;
          frame.radius = u.radius.value;
          frame.solar = u.up.value.dot(u.light.value);
          // Read the composited frame, including the atmospheric shader.
          queueMicrotask(() => {
            ctx.drawImage(renderer.domElement, 0, 0, 32, 24);
            const blue = (x, y) => {
              const pixels = ctx.getImageData(x, y, 8, 4).data;
              let sum = 0;
              for (let i = 2; i < pixels.length; i += 4) sum += pixels[i];
              return sum / 32;
            };
            frame.sky = blue(12, 3);
            frame.ground = blue(12, 18);
          });
        };
      });
    });
    await page.clock.setFixedTime(new Date(daytime ? '2026-12-17T16:10:00Z' : '2026-12-17T05:30:00Z'));
    const press = (target) => (touch ? target.tap() : target.click());
    const button = (name) => page.getByRole('button', { name });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/sky-trip-' + name + touch + '.jpg', quality: 94 });
    };
    try {
      await page.goto('/planets/earth', { waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      const finderButton=button('Find in sky');
      const time=button('Time controls');
      await finderButton.waitFor();
      await page.waitForTimeout(450);
      assert.equal(await page.locator('.time-controls,.mode-toggle,.sky-finder,.observer-picker').count(),0);
      await shot('entry');
      await press(button(/Greenwich/));
      await shot('site');
      await press(button('Use my location'));
      await press(button(/40.7N/));
      await press(finderButton);
      await shot('finder');
      const finder = page.getByRole('navigation', { name: 'In the sky now' });
      const find = finder
        .getByRole('button', { name: /^Find (Jupiter|Saturn|Venus|Mars|Mercury|Neptune|Uranus),/ })
        .first();
      const name = (await find.getAttribute('aria-label')).split(',')[0].slice(5);
      await press(find);
      const launch = button('Fly to ' + name + ' in the Orrery');
      await launch.waitFor();
      await page.waitForTimeout(1300);
      await shot('up');
      const clock = page.locator('.time-controls__display');
      assert.equal(await finder.count(),0);
      await press(time);
      await shot('time');
      const before = await clock.innerText();
      await press(time);
      await page.evaluate((id) => (window.tracking = id), name.toLowerCase());
      await press(launch);
      await page.waitForURL('**/planets/' + name.toLowerCase());
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      // The approach caps simulation delta. Under load a wall-clock delay
      // can put the last outward frames in the return measurements.
      await page.waitForFunction(() =>
        tripFrames.length > 5 && tripFrames.at(-1).guides === 1 &&
        Math.abs(tripFrames.at(-1).range - tripFrames.at(-2).range) < 1e-5,
      );
      if (!touch) await page.mouse.move(147, 195);
      await shot('space');
      const samples = () => page.evaluate(() => tripFrames.splice(0));
      const checkTrack = (frames, back = false) => {
        const worst = Math.max(...frames.map((f) => f.error));
        const ratio = frames[0].range / frames.at(-1).range;
        console.log({ touch, back, frames: frames.length, worst, ratio });
        assert.ok(frames.length > 4 && worst < 0.005, 'target left centre');
        const air = frames.filter((f) => f.phase !== undefined);
        if (touch) {
          assert.ok(Math.abs(ratio - 1) < 0.01, 'reduced motion launched a flight');
          assert.equal(air.length, 0);
        } else {
          const mid = air.filter((f) => f.phase > 0.38 && f.phase < 0.62);
          const peak = Math.max(...air.map((f) => f.sky));
          console.log({ daytime, peak, mid: mid.length, ground: mid[0]?.ground });
          assert.ok(
            mid.length > 1 && mid.every((f) => (daytime ? f.solar > 0 : f.solar < 0)),
            'wrong local lighting',
          );
          assert.ok(
            air.every(
              (f, i) => i === 0 || (back ? f.radius <= air[i - 1].radius : f.radius >= air[i - 1].radius),
            ),
            'altitude reversed',
          );
          assert.ok(daytime ? peak > 100 && peak < 246 : peak < 48, 'unexpected sky exposure');
          assert.ok(
            mid.some((f) => f.ground > f.sky + (daytime ? 60 : 8)),
            'no visible Earth under the target',
          );
          assert.ok(back ? ratio < 0.4 : ratio > 2.5, 'expected substantial change of scale');
          assert.ok(
            frames.some((f) => f.guides > 0.05 && f.guides < 0.95),
            'missing orbit fade',
          );
        }
      };
      checkTrack(await samples());
      if (touch) await page.goBack();
      else await press(button('Go back'));
      await launch.waitFor();
      if (!touch) checkTrack(await samples(), true);
      await button(/40.7N/).waitFor();
      await press(time);
      assert.equal(await clock.innerText(), before);
      await press(time);
      await page.waitForTimeout(1300);
      await shot('return');
      const marker = await button('Explore ' + name).boundingBox();
      const { width, height } = page.viewportSize();
      assert.ok(
        marker &&
          Math.abs(marker.x + marker.width / 2 - width / 2) < 10 &&
          Math.abs(marker.y + marker.height / 2 - height / 2) < 10,
        'Lost target after return',
      );
      await page.goForward();
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      await page.goBack();
      await launch.waitFor();
      await page.goBack();
      await page.locator('[data-world="earth"]').waitFor();
      await page.clock.setFixedTime(new Date('2026-12-17T13:00:00Z'));
      await page.reload({ waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      await press(finderButton);
      const dusk = button('Jump to the next dark sky');
      await press(dusk);
      await dusk.waitFor({ state: 'hidden' });
      await page.waitForTimeout(1200);
      await shot('dusk');
      await press(time);
      assert.match(await clock.innerText(), /17:18 UTC/);
      await press(time);
      if (!touch) await page.mouse.move(180, 350);
      await page.locator('.app[data-sky-idle]').waitFor();
      await finderButton.waitFor({state:'hidden'});
      await shot('idle');
      assert.equal(await page.locator('.observer-picker').isVisible(), false);
      assert.equal(await page.locator('.sky-marker').count(), 0);
      if (touch) await page.touchscreen.tap(40, 440);
      else await page.mouse.move(220, 350);
      await finderButton.waitFor();
      await time.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      await page.waitForTimeout(4200);
      assert.ok(await clock.isVisible(), 'lost controls with keyboard focus');
      await page.keyboard.press('Escape');
      assert.equal(await clock.isVisible(),false);
      assert.ok(await time.evaluate(el=>el===document.activeElement));
      assert.deepEqual(errors, []);
      console.log({ touch, name, before });
    } catch (e) {
      console.error(errors, page.url(), await page.locator('body').innerText());
      await shot('failure');
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
