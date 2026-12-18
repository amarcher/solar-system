import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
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
      // Keep the last composited frame available to the pixel comparisons.
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(this, type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options);
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, _s, camera) => {
            if (camera.isPerspectiveCamera) {
              window.lens = camera.zoom;
              const earth = window.approach && detail.getObjectByName('earth-departure');
              if (earth) {
                let globe;
                detail.traverse(obj => {
                  if (obj.userData.satelliteId === window.approach)
                    globe = obj.children.find(child => child.isGroup)?.children.find(child => child.isMesh);
                });
                if (globe) {
                  const center = globe.getWorldPosition(camera.position.clone());
                  const range = center.distanceTo(camera.position);
                  center.project(camera);
                  window.framesSeen.push({
                    range, error: Math.hypot(center.x, center.y),
                    departure: earth.visible ? earth.material.uniforms.progress.value : 1,
                  });
                }
              }
              window.skyScene = detail;
              window.skyCamera = camera;
            }
          };
      });
    });
    await page.clock.setFixedTime(new Date('2020-12-21T17:20:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => (touch ? el.tap() : el.click());
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));
    await button('Find in sky').waitFor();
    await page.waitForTimeout(1350);
    const markers = ['Jupiter', 'Saturn'].map((name) => button('Explore ' + name));

    const boxes = await Promise.all(markers.map((el) => el.boundingBox()));
    console.log({ touch, boxes });
    await page.screenshot({ path: '/tmp/sky-pair-' + touch + '.jpg', quality: 95 });
    assert.ok(Math.abs(boxes[0].x - boxes[1].x) >= 80);
    await press(markers[1]);
    await button('Fly to Saturn in the Orrery').waitFor();
    await press(markers[0]);
    await button('Fly to Jupiter in the Orrery').waitFor();
    await page.waitForTimeout(800);
    if (touch) {
      const client = await page.context().newCDPSession(page);
      const gesture = (type, radius) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: radius
            ? [
                { x: 195, y: 375 - radius, id: 1 },
                { x: 195, y: 375 + radius, id: 2 },
              ]
            : [],
        });
      for (let n = 0; n < 5; n++) {
        await gesture('touchStart', 40);
        for (let r = 80; r <= 320; r += 40) {
          await gesture('touchMove', r);
          await page.waitForTimeout(100);
        }
        await gesture('touchEnd');
        await page.waitForTimeout(250);
      }
    } else {
      await page.mouse.move(370, 325);
      for (let n = 0; n < 8; n++) {
        await page.mouse.wheel(0, -600);
        await page.waitForTimeout(260);
      }
    }
    await page.waitForTimeout(600);
    await page.screenshot({ path: '/tmp/pairzoom' + touch + '.jpg', quality: 95 });
    const zoom = await page.evaluate(() => window.lens);
    const tight = await Promise.all(markers.map((el) => el.boundingBox()));
    console.log({ touch, zoom, tight });
    assert.ok(zoom > 60 && zoom <= 144);
    assert.deepEqual(errors, []);
    assert.ok(tight.every((box) => box && box.width >= 30));
    const centers = await Promise.all(
      markers.map((marker) =>
        marker.evaluate((el) => {
          const b = el.getBoundingClientRect(),
            [dx, dy] = (el.dataset.offset || '0,0').split(',').map(Number);
          return [b.x + b.width / 2 - dx, b.y + b.height / 2 - dy];
        }),
      ),
    );
    const distance = Math.hypot(centers[0][0] - centers[1][0], centers[0][1] - centers[1][1]);
    assert.ok(distance > 95);
    const detail = await page.evaluate(async () => {
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const capture = async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        ctx.drawImage(source, 0, 0, innerWidth, innerHeight);
        return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
      };
      const projection = (name) => {
        const mesh = window.skyScene.getObjectByName(name);
        const p = mesh.position.clone().setFromMatrixPosition(mesh.matrixWorld).project(window.skyCamera);
        return [Math.round(((1 + p.x) * innerWidth) / 2), Math.round(((1 - p.y) * innerHeight) / 2)];
      };
      const full = await capture();
      const peak = (name) => {
        const [x, y] = projection(name);
        let max = 0;
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++) max = Math.max(max, full[((y + j) * innerWidth + x + i) * 4 + 1]);
        return { x, y, max };
      };
      const bodies = [
        'Telescope jupiter',
        'Telescope saturn',
        'Sky io',
        'Sky europa',
        'Sky ganymede',
        'Sky callisto',
      ].map(peak);
      const ring = window.skyScene.getObjectByName('Sky rings');
      ring.visible = false;
      const bare = await capture();
      ring.visible = true;
      const { x, y } = bodies[1];
      let changed = 0;
      for (let i = -48; i <= 48; i++)
        for (let j = -48; j <= 48; j++) {
          const idx = ((y + j) * innerWidth + x + i) * 4 + 1;
          if (full[idx] - bare[idx] > 12) changed++;
        }
      return { bodies, changed };
    });
    console.log(detail);
    assert.ok(detail.bodies.every((body) => body.max > 85));
    assert.ok(detail.changed > 35, 'Saturn rings not rendered');
    const targetError = () =>
      page.evaluate(() => {
        const root = window.skyScene.getObjectByName('Telescope jupiter');
        const p = root.position.clone().setFromMatrixPosition(root.matrixWorld).project(window.skyCamera);
        return Math.hypot(p.x * innerWidth, p.y * innerHeight) / 2;
      });
    await page.waitForTimeout(1200);
    assert.ok((await targetError()) < 2, 'selected target drifted at high zoom');
    if (process.env.SKY_MOONS) {
      const point = (name) =>
        page.evaluate((name) => {
          const moon = window.skyScene.getObjectByName('Sky ' + name);
          const p = moon.position.clone().setFromMatrixPosition(moon.matrixWorld).project(window.skyCamera);
          return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
        }, name);
      const center = async (name) => {
        const [x, y] = await point(name.toLowerCase());
        assert.ok(
          Math.hypot(x - page.viewportSize().width / 2, y - page.viewportSize().height / 2) < 3,
          JSON.stringify({ name, x, y }),
        );
      };
      const rocket = (name) => button('Fly to ' + name + ' in the Orrery');
      for (const name of ['Io', 'Ganymede', 'Europa']) {
        const [x, y] = await point(name.toLowerCase());
        console.log({ name, x, y });
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y, { delay: 85 });
        await rocket(name).waitFor();
        assert.equal(new URL(page.url()).pathname, '/');
        await page.waitForTimeout(450);
        await center(name);
      }
      await page.screenshot({ path: '/tmp/sky-europa-' + touch + '.jpg', quality: 95 });
      await press(button('Find in sky'));
      await page.screenshot({ path: '/tmp/sky-moons-' + touch + '.jpg', quality: 95 });
      await press(page.getByRole('button', { name: /^Find Callisto,/ }));
      await rocket('Callisto').waitFor();
      await page.waitForTimeout(450);
      await center('Callisto');
      await page.evaluate(() => {
        window.framesSeen = [];
        window.approach = 'callisto';
      });
      await press(rocket('Callisto'));
      await page.waitForURL('**/planets/jupiter/moons/callisto');
      await page.waitForFunction(() => window.lens === 1);
      await page.waitForFunction(() => window.framesSeen.some(f => f.departure < 1) &&
        window.framesSeen.at(-1)?.range < window.framesSeen[0].range * 0.21);
      await page.waitForTimeout(450);
      const frames = await page.evaluate(() => window.framesSeen);
      const worst = Math.max(...frames.map(f => f.error));
      console.log({ start: frames[0], end: frames.at(-1), worst, count: frames.length });
      assert.ok(worst < 0.01, 'moon left the center of the view');
      assert.ok(frames.some(f => f.departure > 0.25 && f.departure < 0.75));
      assert.ok(frames.at(-1).range < frames[0].range * 0.21);
      await page.screenshot({ path: '/tmp/sky-moon-away-' + touch + '.jpg', quality: 95 });
      if (touch) await page.goBack();
      else {
        await page.mouse.move(215, 230); // Reveal controls after the flight.
        await press(button('Go back'));
      }
      await rocket('Callisto').waitFor();
      await page.waitForTimeout(850);
      assert.ok(Math.abs((await page.evaluate(() => window.lens)) - zoom) < 1);
      await center('Callisto');
      assert.deepEqual(errors, []);
      console.log('Galilean moon round trip passed', touch);
      await page.close();
      continue;
    }
    if (!touch) {
      await page.mouse.move(360, 400);
      await page.mouse.down();
      await page.mouse.move(380, 400, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(500);
      assert.ok((await targetError()) > 20, 'manual pan failed to release tracking');
      // After releasing tracking the planet drifts continuously. Click
      // its live screen position, without waiting for it to stop moving.
      const b = await markers[1].boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    } else {
      await press(markers[1]);
    }
    await press(button('Fly to Saturn in the Orrery'));
    await page.waitForURL('**/planets/saturn');
    await page.waitForFunction(() => window.lens === 1);
    await page.goBack();
    await button('Find in sky').waitFor();
    assert.equal(await page.evaluate(() => window.lens), 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
