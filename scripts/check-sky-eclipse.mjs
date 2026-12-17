import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      permissions: ['geolocation'],
      geolocation: { latitude: 40.73, longitude: -73.95 },
      viewport: phone ? { width: 390, height: 844 } : { width: 960, height: 640 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) {
        console.log(m.text().slice(0, 600));
        errors.push(m.text());
      }
    });
    page.setDefaultTimeout(8000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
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
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, scene, camera) => {
            if (!camera.isPerspectiveCamera) return;
            window.camera = camera;
            window.root = scene;
          };
      });
    });
    await page.clock.setFixedTime(new Date('2025-03-14T02:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => (phone ? el.tap() : el.click());
    const finder = button('Find in sky');
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));

    await press(page.locator('.observer-picker__toggle'));
    await press(button('Use my location'));
    await page.waitForFunction(
      () => Number(document.querySelector('.observer-picker input').value) === 40.73,
    );
    await press(page.locator('.observer-picker__toggle'));
    await press(finder);
    await press(page.getByRole('button', { name: /^Find Moon,/ }));
    await press(finder);
    await press(button('Lunar eclipse'));
    await page.waitForFunction(() => window.camera?.zoom > 20);
    if (process.env.TYCHO) {
      const canvas = await page.locator('[data-solar-canvas] canvas').elementHandle();
      const range = page.getByRole('slider', { name: 'Eclipse time' });
      const view = async (name) => {
        await page.waitForTimeout(550);
        const data = await canvas.evaluate((c) => c.toDataURL());
        await writeFile(
          '/tmp/sides-' + name + '-' + phone + '.png',
          Buffer.from(data.split(',')[1], 'base64'),
        );
        assert.ok(await canvas.evaluate((c) => c === document.querySelector('[data-solar-canvas] canvas')));
      };
      await view('sky');
      await press(finder);
      await press(button('Watch from Tycho'));
      await range.waitFor({ timeout: 20000 });
      await view('tycho');
      const first = Number(await range.inputValue());
      const stamp = await range.getAttribute('aria-valuetext');
      console.log({ phone, first, stamp, errors });
      assert.match(stamp, /2025-03-14/);
      if (phone) {
        assert.match(stamp, /Totality.*06:58 UTC/);
        await button('Play').waitFor();
      } else {
        await page.waitForTimeout(600);
        assert.ok(Number(await range.inputValue()) > first);
        await press(button('Pause'));
      }
      await range.focus();
      await page.keyboard.press('Home');
      for (let i = 0; i < 5; i++) await page.keyboard.press('PageUp');
      const peak = await range.getAttribute('aria-valuetext');
      assert.match(peak, /Totality/);
      await view('peak');
      const globe = await page.evaluate(() => {
        let globe;
        root.traverse((o) => {
          const u = o.material?.uniforms;
          if (!o.visible || !u?.earthFromDisc) return;
          const m = u.earthFromDisc.value.elements;
          globe = {
            lng: (Math.atan2(-m[10], m[8]) * 180) / Math.PI,
            lat: (Math.asin(m[9]) * 180) / Math.PI,
            width: u.nightMap.value?.image.width,
          };
        });
        return globe;
      });
      console.log({ globe });
      // JPL Horizons coord@301 Tycho, observer quantity 14. 07:00 UTC
      // minus the fraction of a minute between the slider stop and 07:00.
      assert.ok(Math.abs(globe.lng + 102.56) < 0.32 && Math.abs(globe.lat - 2.52) < 0.08);
      if (!phone) assert.equal(globe.width, 3600);
      if (phone) await page.goBack();
      else await press(button('Back'));
      await finder.waitFor();
      await page.waitForFunction(() => window.camera?.zoom > 20 && root.getObjectByName('Sky Moon'));
      await view('home');
      await press(button('Time controls'));
      assert.ok(
        peak.includes((await page.locator('.time-controls__display').innerText()).split('\n').at(-1)),
      );
      await press(button('Time controls'));
      await page.goForward();
      await range.waitFor();
      assert.equal(await range.getAttribute('aria-valuetext'), peak);
      await press(button('Play'));
      await page.waitForFunction(() => Number(document.querySelector('.tycho-eclipse input')?.value) > 130);
      await press(button('Back'));
      await press(finder);
      await press(button('Restore time'));
      await page.waitForFunction(() => camera.zoom === 1);
      await press(button('Time controls'));
      assert.match(await page.locator('.time-controls__display').innerText(), /02:00 UTC/);
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    const clip = !phone && process.env.CLIP;
    const trace = await page.evaluate(
      async ({ phone, record }) => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const canvas = document.createElement('canvas');
        const w = (canvas.width = innerWidth),
          h = (canvas.height = innerHeight);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const frames = [];
        const chunks = [];
        const recorder = record
          ? new MediaRecorder(source.captureStream(30), {
              mimeType: 'video/webm;codecs=vp9',
              videoBitsPerSecond: 6000000,
            })
          : null;
        if (recorder) {
          recorder.ondataavailable = (e) => chunks.push(e.data);
          recorder.start();
        }
        const start = performance.now();
        let darkest = 1e9;
        do {
          await new Promise(requestAnimationFrame);
          const t = performance.now() - start;
          ctx.drawImage(source, 0, 0, w, h);
          const size = Math.floor(Math.min(w, h) * 0.48);
          const data = ctx.getImageData((w - size) / 2, (h - size) / 2, size, size).data;
          let r = 0,
            g = 0,
            b = 0;
          for (let i = 0; i < data.length; i += 4) {
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
          }
          const n = size * size;
          if (t < 350) continue;
          frames.push([Math.round(t), Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
          if (g < darkest && (phone || t > 8000)) {
            darkest = g;
            window.peak = canvas.toDataURL();
          }
          if (!phone && !window.partial && t > 5400) window.partial = canvas.toDataURL();
        } while (performance.now() - start < (phone ? 900 : 24800));
        if (recorder) {
          await new Promise((resolve) => {
            recorder.onstop = resolve;
            recorder.stop();
          });
          window.clip = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(new Blob(chunks));
          });
        }
        return frames;
      },
      { phone, record: !!clip },
    );
    const peak = trace.reduce((a, b) => (a[2] < b[2] ? a : b));
    console.log({ phone, frames: trace.length, first: trace[0], peak, last: trace.at(-1) });
    for (const key of ['peak', 'partial', 'clip']) {
      const data = await page.evaluate((key) => window[key], key);
      if (data)
        await writeFile(
          key === 'clip' ? clip : '/tmp/lunar-' + key + '-' + phone + '.png',
          Buffer.from(data.split(',')[1], 'base64'),
        );
    }
    assert.deepEqual(errors, []);
    assert.ok(peak[1] > peak[2] * 1.6 && peak[1] > 20);
    if (phone) assert.ok(Math.abs(trace.at(-1)[2] - trace[0][2]) < 2);
    else {
      assert.ok(trace.length > 70 && peak[0] > 7000 && peak[0] < 17000);
      assert.ok(trace[0][2] > peak[2] * 2 && trace.at(-1)[2] > peak[2] * 2);
      await page.mouse.move(52, 55);
    }
    await press(button('Time controls'));
    assert.match(
      await page.locator('.time-controls__display').innerText(),
      phone ? /06:58 UTC/ : /08:58 UTC/,
    );
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    await press(finder);
    await press(button('Restore time'));
    await page.waitForFunction(() => camera.zoom === 1);
    await press(button('Time controls'));
    assert.match(await page.locator('.time-controls__display').innerText(), /02:00 UTC/);
    await page.close();
  }
} finally {
  await browser.close();
}
