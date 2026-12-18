import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
try {
  for (const [name, latitude, longitude, day, expected] of [
    ['Greenwich', 51.4769, -0.0005, 1, 2020.197],
    ['Cape-Town', -33.92, 18.42, 1, 2005.392],
    ['Quarter', 51.4769, -0.0005, 25, 1941.665],
  ]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 1080, height: 720 },
      permissions: ['geolocation'],
      geolocation: { latitude, longitude },
    });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && /three|shader|webgl/i.test(m.text())) {
        errors.push(m.text());
        console.log(m.text().slice(0, 1400));
      }
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, _s, camera) => {
            if (camera.isPerspectiveCamera) {
              window.lens = camera.zoom;
              window.skyScene = detail;
              window.skyCamera = camera;
            }
          };
      });
    });
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 0, day, 21)));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => el.click();
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));
    await button('Find in sky').waitFor();
    await page.locator('.observer-picker__toggle').click();
    await button('Use my location').click();
    await page.waitForFunction(
      (lat) => Number(document.querySelector('.observer-picker input').value) === lat,
      latitude,
    );
    await page.locator('.observer-picker__toggle').click();
    await page.waitForTimeout(750);

    await press(button('Find in sky'));
    await press(page.getByRole('button', { name: /^Find Moon,/ }));
    await button('Fly to Moon in the Orrery').waitFor();
    await page.waitForTimeout(850);
    await page.mouse.move(370, 325);
    for (let i = 0; i < 2; i++) {
      await page.mouse.wheel(0, process.platform === 'darwin' ? -420 : -1260);
      await page.waitForTimeout(220);
    }
    await page.locator('.app[data-sky-idle]').waitFor();
    await page.waitForTimeout(500);
    const shot = await page.evaluate(() => {
      const moon = skyScene.getObjectByName('Sky Moon');
      const ball = moon.children[0].children[0];
      const center = moon.position.clone().project(skyCamera);
      const r = ball.geometry.parameters.radius * moon.scale.x;
      const diameter = (7200 * Math.asin(r / moon.position.length()) * 180) / Math.PI;
      const axis = moon.position.clone().set(0, 1, 0).applyQuaternion(moon.quaternion);
      const north = moon.position.clone().addScaledVector(axis, r).project(skyCamera).sub(center);
      const pole = (Math.atan2(north.x * skyCamera.aspect, north.y) * 180) / Math.PI;
      return { diameter, pole, zoom: lens, center: center.toArray(), width: ball.material.map?.image.width };
    });
    console.log(name, shot);
    await page.screenshot({ path: '/tmp/Luna-' + name + '.png' });
    assert.ok(shot.zoom > 20 && shot.width >= 1024);
    assert.ok(Math.abs(shot.diameter - expected) < 0.65);
    assert.ok(Math.hypot(...shot.center.slice(0, 2)) < 0.02);
    assert.ok(name === 'Cape-Town' ? Math.abs(shot.pole) > 140 : Math.abs(shot.pole) < 65);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
