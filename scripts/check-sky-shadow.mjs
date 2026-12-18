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
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, scene, camera) => {
            if (!camera.isPerspectiveCamera) return;
            window.camera = camera;
            window.root = scene;
            if (window.omit) {
              const globe = scene.getObjectByName('Telescope jupiter').children[0].children[0];
              _r.properties.get(globe.material).uniforms.skyCasters.value[0].w = 0;
            }
          };
      });
    });
    await page.clock.setFixedTime(new Date('2026-12-17T00:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => (phone ? el.tap() : el.click());
    const finder = button('Find in sky');
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));
    await press(finder);
    await press(page.getByRole('button', { name: /^Find Jupiter,/ }));
    await press(finder);
    await press(button('Io’s shadow'));
    await page.waitForFunction(() => window.camera?.zoom > 500);
    const recording = !phone && process.env.CLIP;
    const points = await page.evaluate(
      async ({ phone, recording }) => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const canvas = document.createElement('canvas');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const capture = async () => {
          await new Promise(requestAnimationFrame);
          ctx.drawImage(source, 0, 0, innerWidth, innerHeight);
          return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
        };
        const start = performance.now();
        const trace = [];
        const chunks = [];
        const recorder = recording
          ? new MediaRecorder(source.captureStream(30), {
              mimeType: 'video/webm;codecs=vp9',
              videoBitsPerSecond: 6000000,
            })
          : null;
        if (recorder) {
          recorder.ondataavailable = (e) => chunks.push(e.data);
          recorder.start();
        }
        do {
          const pixels = await capture();
          let sx = 0,
            sy = 0,
            count = 0;
          const r = Math.floor(Math.min(innerWidth, innerHeight) * 0.235);
          for (let y = -r; y <= r; y++)
            for (let x = -r; x <= r; x++) {
              if (x * x + y * y > r * r) continue;
              const green = pixels[((innerHeight / 2 + y) * innerWidth + innerWidth / 2 + x) * 4 + 1];
              if (green < 64) {
                sx += x;
                sy += y;
                count++;
              }
            }
          if (count > 4 && count < 120)
            trace.push([Math.round(performance.now() - start), sx / count, sy / count, count]);
          await new Promise((resolve) => setTimeout(resolve, 80));
        } while (performance.now() - start < (phone ? 750 : 10600));
        if (recorder) {
          const stop = new Promise((r) => (recorder.onstop = r));
          recorder.stop();
          await stop;
          const reader = new FileReader();
          window.clip = await new Promise((r) => {
            reader.onload = () => r(reader.result.split(',')[1]);
            reader.readAsDataURL(new Blob(chunks));
          });
        }
        if (phone) {
          const full = await capture();
          window.omit = true;
          await capture();
          const off = await capture();
          window.omit = false;
          await capture();
          const restored = await capture();
          let changed = 0,
            drift = 0;
          for (let i = 1; i < full.length; i += 4) {
            if (off[i] - full[i] > 30) changed++;
            if (restored[i] !== full[i]) drift++;
          }
          return { trace, changed, drift };
        }
        return { trace };
      },
      { phone, recording: !!recording },
    );
    console.log({
      phone,
      length: points.trace.length,
      first: points.trace[0],
      last: points.trace.at(-1),
      changed: points.changed,
      drift: points.drift,
    });
    if (recording) await writeFile(recording, Buffer.from(await page.evaluate(() => window.clip), 'base64'));
    await page.screenshot({ path: '/tmp/sky-shadow-' + phone + '.jpg', quality: 97 });
    if (phone) {
      assert.ok(points.changed > 8 && points.changed < 80 && points.drift === 0);
    } else {
      assert.ok(points.trace.length > 35 && points.trace[0][1] < -90 && points.trace.at(-1)[1] > 80);
      await page.mouse.move(52, 55);
    }
    await press(button('Time controls'));
    assert.match(
      await page.locator('.time-controls__display').innerText(),
      phone ? /05:57 UTC/ : /06:47 UTC/,
    );
    assert.ok((await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked')) === 'true');
    await press(finder);
    await press(button('Restore time'));
    await page.waitForFunction(() => camera.zoom === 1);
    await press(button('Time controls'));
    assert.match(await page.locator('.time-controls__display').innerText(), /00:00 UTC/);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
