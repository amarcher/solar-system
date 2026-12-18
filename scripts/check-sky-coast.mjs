// Use the real Sky view and geolocation picker. Hold the camera bearing
// during readback so east and west compare the same elevation on screen.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const offline of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 960, height: 600 },
      permissions: ['geolocation'],
    });
    const errors = [],
      requests = [];
    page.setDefaultTimeout(6500);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.pathname.includes('sky-relief')) requests.push(url.href);
      if (url.pathname.includes('sky-coast')) {
        requests.push(url.href);
        if (offline) return r.abort();
      }
      return url.origin === baseURL ? r.continue() : r.abort();
    });
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, s, eye) => {
          let u;
          s.traverse((o) => {
            if (o.material?.uniforms?.shores) u = o.material.uniforms;
          });
          if (!u) return;
          window.site = u;
          if (window.bearing == null) return;
          const a = (bearing * Math.PI) / 180;
          eye.lookAt(Math.sin(a), 0.047, -Math.cos(a));
          eye.updateMatrixWorld();
          window.renderedBearing = bearing;
        };
      });
    });
    await page.clock.setFixedTime(new Date('2026-03-20T01:55:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    assert.equal(requests.length, 0);
    const button = (name) => page.getByRole('button', { name });
    await button('Explore scenes at Earth').click();
    await button('Local sky').click();
    await page.waitForFunction(() => window.site);
    async function locate(latitude, longitude) {
      await page.mouse.move(60, 380);
      await page.context().setGeolocation({ latitude, longitude });
      await page.locator('.observer-picker__toggle').click();
      await button('Use my location').click();
      await page.waitForFunction(
        ([lat, lon]) =>
          Math.abs(site.offset.value - (lat * 0.19 + Math.sin((lon * Math.PI) / 180) * 8)) < 0.0001,
        [latitude, longitude],
      );
      await page.locator('.observer-picker__toggle').click();
    }
    async function sample(bearing, name) {
      if (process.env.SHOTS && !process.env.FAST) {
        await page.mouse.move(50, 360);
        await page.locator('.app[data-sky-idle]').waitFor();
        await page.locator('.time-controls').waitFor({ state: 'hidden' });
      }
      const result = await page.evaluate(async (bearing) => {
        window.bearing = bearing;
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 600;
        const ctx = canvas.getContext('2d');
        for (let i = 0; i < 15; i++) await new Promise(requestAnimationFrame);
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0);
        const pixels = ctx.getImageData(300, 361, 360, 100).data;
        let brightness = 0,
          detail = 0;
        for (let i = 1; i < pixels.length; i += 4) {
          brightness += pixels[i];
          if (i >= 1440) detail += Math.abs(pixels[i] - pixels[i - 1440]);
        }
        return {
          // Median first dark pixel at the crest, rejecting narrow stars and markers.
          crest: [90, 480, 870].map((x) => {
            const region = ctx.getImageData(x - 20, 320, 41, 90).data;
            return Array.from({ length: 41 }, (_, col) => {
              for (let y = 0; y < 90; y++) if (region[4 * (y * 41 + col) + 1] < 185) return y + 320;
              return 410;
            }).sort((a, b) => a - b)[20];
          }),
          brightness: brightness / 36000,
          detail: detail / 36000,
          day: site.day.value,
          altitude: (Math.asin(site.sun.value.y) * 180) / Math.PI,
        };
      }, bearing);
      console.log(name, result);
      if (process.env.FAST) {
        const data = await page.evaluate(() =>
          document.querySelector('[data-solar-canvas] canvas').toDataURL(),
        );
        await (
          await import('node:fs/promises')
        ).writeFile('/tmp/site-' + name + '.png', Buffer.from(data.split(',')[1], 'base64'));
      } else if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/coast-' + name + '.jpg', quality: 95 });
      return result;
    }
    const panAcross = (start, top, channel) =>
      page.evaluate(
        async ([start, top, channel]) => {
          const canvas = document.createElement('canvas');
          canvas.width = 480;
          canvas.height = 180;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          const source = document.querySelector('[data-solar-canvas] canvas');
          const frames = [];
          for (let i = 0; i <= 48; i++) {
            window.bearing = start + Math.min(i, 48 - i) * 0.12;
            for (let j = 0; window.renderedBearing !== bearing; j++) {
              if (j > 15) throw Error('Camera did not reach the requested bearing');
              await new Promise(requestAnimationFrame);
            }
            ctx.drawImage(source, -240, -top, 960, 600);
            frames.push(ctx.getImageData(0, 0, 480, 180).data);
          }
          const diff = (a, b, y, height) => {
            let changes = 0;
            for (let k = y * 480 * 4; k < (y + height) * 480 * 4; k += 4)
              changes += Math.abs(a[k + channel] - b[k + channel]) > 30;
            return changes / (height * 480);
          };
          const paired = frames.slice(0, 24).map((frame, i) => diff(frame, frames[48 - i], 85, 90));
          const adjacent = frames.slice(1).map((frame, i) => diff(frame, frames[i], 85, 90));
          return {
            peakChange: Math.max(...adjacent),
            returnError: Math.max(...paired),
            movement: diff(frames[1], frames[25], 0, 70),
            foreground: diff(frames[1], frames[25], 85, 90),
            repeat: Math.max(...frames.slice(0, 24).map((frame, i) => diff(frame, frames[48 - i], 0, 70))),
          };
        },
        [start, top, channel],
      );
    await locate(37.76, -122.51);
    if (!offline) await page.waitForFunction(() => site.shores.value.image.data[1537] === 0);
    const west = await sample(270, offline ? 'fallback' : 'pacific');
    if (!offline) {
      const east = await sample(90, 'inland');
      await locate(35.15, 138.73);
      await page.waitForFunction(() => site.shores.value.image.data[4099] === 255);
      const mountain = await sample(0, 'fuji');
      // Disable just the optional elevation layer. Keep site, camera,
      // coast, lighting and the clock fixed for the rendered comparison.
      const relief = (enabled) =>
        page.evaluate((enabled) => {
          const map = site.shores.value;
          for (let i = 4099; i < map.image.data.length; i += 4) map.image.data[i] = enabled ? 255 : 0;
          map.needsUpdate = true;
        }, enabled);
      await relief(false);
      const coarse = await sample(0, 'coarse');
      await relief(true);
      const restored = await sample(0, 'restored');
      const rise = ({ crest: [left, center, right] }) => Math.min(left, right) - center;
      assert.ok(rise(mountain) > 18 && rise(mountain) > rise(coarse) + 15);
      assert.deepEqual(mountain.crest, restored.crest);
      assert.ok(Math.abs(mountain.brightness - restored.brightness) < 0.1);
      const forest = await panAcross(-1.44, 414, 1);
      console.log('Forest pan', forest);
      assert.ok(forest.foreground > 0.01 && forest.returnError < 0.001 && forest.peakChange < 0.05);
      await sample(180, 'south');
      await locate(0, -150);
      const ocean = await sample(270, 'ocean');
      await locate(38.8, -98);
      const night = await sample(270, 'night');
      await locate(40.73, -73.95);
      const urban = await sample(270, 'urban');
      assert.ok(urban.day === 0 && urban.detail > night.detail * 2);
      const pan = await panAcross(270, 330, 0);
      console.log('City pan', pan);
      assert.ok(pan.movement > 0.015 && pan.foreground < 0.001 && pan.repeat < 0.001);
      await locate(-24, 132);
      const sand = await sample(90, 'desert');
      await locate(-75, 123);
      const ice = await sample(90, 'ice');
      assert.ok(ice.day === 1 && sand.day === 1 && ice.brightness > sand.brightness + 25);
      assert.ok(west.brightness > east.brightness + 4);
      assert.ok(ocean.detail > 0.3);
      assert.ok(night.day < 0.01 && night.brightness < east.brightness);
    } else assert.ok(west.brightness > 1);
    const files = offline ? ['sky-coast'] : ['sky-coast', 'sky-relief'];
    assert.deepEqual(
      requests,
      files.map((name) => baseURL + '/data/' + name + '.bin'),
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
