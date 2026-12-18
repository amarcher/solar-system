import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          const tiles = scene.getObjectByName('surface-tiles-europa');
          if (!tiles?.visible || eye.layers.mask !== 1024) return;
          const position = tiles.worldToLocal(eye.position.clone());
          window.pose = position.normalize().toArray();
          if (window.Ray && window.checkFloor) {
            const cast = new window.Ray();
            cast.layers.mask = eye.layers.mask;
            cast.set(eye.position, tiles.getWorldPosition(position.clone()).sub(eye.position).normalize());
            const hit = cast.intersectObjects(tiles.children, false)[0];
            if (!hit) throw Error('missing terrain beneath eye');
            window.margin = Math.min(
              window.margin,
              hit.distance / eye.position.distanceTo(tiles.getWorldPosition(position.clone())),
            );
          }
          scene.traverseVisible((m) => {
            if (m.geometry?.type === 'SphereGeometry' && m.userData.destination?.id === 'jupiter') {
              const ray = m.getWorldPosition(position.clone()).sub(eye.position).normalize();
              const up = eye.position.clone().sub(tiles.getWorldPosition(position.clone())).normalize();
              const right = position.clone().set(1, 0, 0).applyQuaternion(eye.quaternion);
              const ahead = up.clone().cross(right).normalize();
              window.jupiter = {
                altitude: Math.round((Math.asin(ray.dot(up)) * 180) / Math.PI),
                bearing: Math.round((Math.atan2(ray.dot(right), ray.dot(ahead)) * 180) / Math.PI),
              };
            }
            if (m.geometry?.type === 'SphereGeometry' && m.userData.destination?.id === 'io')
              window.io = tiles.worldToLocal(m.getWorldPosition(position.clone())).normalize().toArray();
          });
          for (const mesh of tiles.children) {
            if (mesh.userData.observed) continue;
            mesh.userData.observed = true;
            const cast = mesh.raycast;
            mesh.raycast = function (ray, hits) {
              window.Ray = ray.constructor;
              const start = hits.length;
              cast.call(this, ray, hits);
              if (!window.capturing) return;
              for (const hit of hits.slice(start)) {
                // Exclude the guide's independent line-of-sight tests.
                const pixel = hit.point.clone().project(eye);
                if (
                  Math.abs(((1 + pixel.x) * innerWidth) / 2 - window.capturing.x) > 1 ||
                  Math.abs(((1 - pixel.y) * innerHeight) / 2 - window.capturing.y) > 1
                )
                  continue;
                if (!window.site || hit.distance < window.site.distance)
                  window.site = {
                    distance: hit.distance,
                    point: tiles.worldToLocal(hit.point.clone()).normalize().toArray(),
                  };
              }
            };
          }
        };
      });
    });
    await p.goto('/?scene=europa', { waitUntil: 'networkidle' });
    const run = (n) =>
      p.evaluate(async (n) => {
        const poses = [];
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 24;
          await new Promise(requestAnimationFrame);
          poses.push(window.pose);
        }
        return poses;
      }, n);
    const original = (await run(touch ? 30 : 125)).at(-1);
    const cdp = await p.context().newCDPSession(p);
    const x = touch ? 95 : 265,
      y = touch ? 750 : 552;
    const mark = async () => {
      await p.evaluate(
        (point) => {
          window.capturing = point;
          window.site = null;
        },
        { x, y },
      );
      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await p.waitForTimeout(615);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await p.mouse.click(x, y, { button: 'right' });
    };
    const button = p.getByRole('button', { name: 'Fly to this spot' });
    await mark();
    await button.waitFor();
    await p.evaluate(() => {
      window.capturing = false;
    });
    const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    assert.ok(distance((await run(4)).at(-1), original) < 1e-6);
    await p.keyboard.press('Escape');
    await button.waitFor({ state: 'hidden' });
    await mark();
    await button.waitFor();
    await p.evaluate(() => {
      window.capturing = false;
    });
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/moon-mark-' + touch + '.jpg', quality: 95 });
    const { target, io } = await p.evaluate(() => ({ target: window.site.point, io: window.io }));
    console.log({ touch, original, target, io });
    await p.evaluate(() => {
      window.margin = Infinity;
      window.checkFloor = true;
    });
    let forecast;
    if (process.env.COMMAND) {
      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await p.waitForTimeout(610);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.getByText(/From the marked spot at this moment/).waitFor();
      } else await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Will Jupiter be visible from that spot?');
      await field.press('Enter');
      const result = p.locator('.pilot form [role=status]');
      forecast = await result.textContent();
      console.log({ forecast });
      assert.match(forecast, /From the marked spot at this moment in the model, Jupiter was/);
      assert.ok(distance((await run(4)).at(-1), original) < 1e-6);
      await field.fill('Fly there');
      await field.press('Enter');
      await field.waitFor({ state: 'hidden' });
    } else if (touch) await button.tap();
    else await button.click();
    await button.waitFor({ state: 'hidden' });
    const journey = [];
    if (process.env.FRAMES && !touch) {
      for (let i = 0; i < 135; i++) {
        journey.push(...(await run(1)));
        await p.screenshot({ path: process.env.FRAMES + '/' + i + '.jpg', quality: 95 });
      }
    } else journey.push(...(await run(touch ? 6 : 172)));
    const margin = await p.evaluate(() => window.margin);
    console.log('minimum rendered clearance as fraction of eye radius', margin);
    assert.ok(Number.isFinite(margin) && margin > 0.00025);
    console.log({ touch, original, first: journey[0], last: journey.at(-1) });
    if (forecast) {
      const { altitude, bearing } = await p.evaluate(() => window.jupiter);
      console.log('Rendered Jupiter', { altitude, bearing });
      assert.ok(forecast.includes(altitude + '° above the horizon'));
      assert.ok(forecast.includes(Math.abs(bearing) + '° to your ' + (bearing > 0 ? 'right' : 'left')));
    }
    assert.ok(distance(target, original) > 0.0001);
    assert.ok(distance(target, journey.at(-1)) < 1e-6);
    if (!touch) {
      assert.ok(journey.some((p) => distance(p, target) > 0.00005 && distance(p, original) > 0.00005));
      assert.ok(distance(io, await p.evaluate(() => window.io)) > 0.0001);
    } else assert.ok(distance(target, journey[1]) < 1e-6);
    // Re-arm after arrival without opening another panel or moving time.
    await mark();
    await button.waitFor();
    await p.keyboard.press('Escape');
    await button.waitFor({ state: 'hidden' });
    await p.keyboard.press('Escape');
    assert.ok(distance((await run(10)).at(-1), original) < 1e-6);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
