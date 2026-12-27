import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const twins = !!process.env.TWINS;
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
              _r.properties.get(globe.material).uniforms.skyCasters.value[window.omit - 1].w = 0;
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
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/finder-' + phone + '.png' });
    await press(button(twins ? 'Two shadows on Jupiter' : 'Io’s shadow'));
    await page.waitForFunction(() => window.camera?.zoom > 500);
    const recording = !phone && process.env.CLIP;
    const points = await page.evaluate(
      async ({ phone, recording, twins }) => {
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
        // Sample the draw that actually consumed the changed caster. A browser
        // animation callback alone doesn't guarantee the renderer has drawn.
        const drawn = () =>
          new Promise((resolve, reject) => {
            const scene = window.root;
            const after = scene.onAfterRender;
            const timeout = setTimeout(() => reject(new Error('Missing telescope draw')), 3000);
            scene.onAfterRender = function (renderer, ...args) {
              after.call(this, renderer, ...args);
              if (renderer.getRenderTarget() || args[1] !== window.camera) return;
              scene.onAfterRender = after;
              clearTimeout(timeout);
              ctx.drawImage(source, 0, 0, innerWidth, innerHeight);
              resolve(ctx.getImageData(0, 0, innerWidth, innerHeight).data);
            };
          });
        const start = performance.now();
        const trace = [];
        const pairs = [];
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
          const r = Math.floor(Math.min(innerWidth, innerHeight) * (twins ? 0.315 : 0.235));
          const clusters = [];
          for (let y = -r; y <= r; y++)
            for (let x = -r; x <= r; x++) {
              if (x * x + y * y > r * r) continue;
              const green = pixels[((innerHeight / 2 + y) * innerWidth + innerWidth / 2 + x) * 4 + 1];
              if (green < 64) {
                if (twins) {
                  // Group dark pixels in the inner disc, away from the limb.
                  let spot = clusters.find((p) => Math.hypot(p.x - x, p.y - y) < 15);
                  if (!spot) {
                    spot = { x, y, n: 0 };
                    clusters.push(spot);
                  }
                  spot.n++;
                  spot.x += (x - spot.x) / spot.n;
                  spot.y += (y - spot.y) / spot.n;
                }
                sx += x;
                sy += y;
                count++;
              }
            }
          if (twins) {
            const visible = clusters.filter((p) => p.n > 4 && p.n < 190).sort((a, b) => a.y - b.y);
            if (visible.length === 2) pairs.push(visible);
          } else if (count > 4 && count < 120)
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
          const full = await drawn();
          const spots = [];
          for (const caster of twins ? [1, 2] : [1]) {
            window.omit = caster;
            const off = await drawn();
            window.omit = 0;
            const restored = await drawn();
            let changed = 0,
              drift = 0,
              x = 0,
              y = 0;
            for (let i = 1; i < full.length; i += 4) {
              if (off[i] - full[i] > 30) {
                changed++;
                x += (i >> 2) % innerWidth;
                y += Math.floor((i >> 2) / innerWidth);
              }
              if (restored[i] !== full[i]) drift++;
            }
            spots.push({ changed, drift, x: x / changed, y: y / changed });
          }
          return { trace, spots, pairs };
        }
        return { trace, pairs };
      },
      { phone, recording: !!recording, twins },
    );
    console.log({
      phone,
      length: points.trace.length,
      first: points.trace[0],
      last: points.trace.at(-1),
      spots: points.spots,
      pairs: [points.pairs.length, points.pairs[0], points.pairs.at(-1)],
    });
    if (recording) await writeFile(recording, Buffer.from(await page.evaluate(() => window.clip), 'base64'));
    await page.screenshot({
      path: '/tmp/sky-shadow-' + (twins ? 'twins-' : '') + phone + '.jpg',
      quality: 97,
    });
    if (phone) {
      for (const spot of points.spots)
        assert.ok(spot.changed > 8 && spot.changed < (twins ? 140 : 80) && spot.drift === 0);
      if (twins) {
        const [a, b] = points.spots;
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 12);
        assert.ok(a.y > b.y); // Stella identifies Io below Europa at this stop.
      }
    } else {
      if (twins) {
        assert.ok(points.pairs.length > 20);
        for (const [i, spot] of points.pairs[0].entries()) {
          const last = points.pairs.at(-1)[i];
          assert.ok(Math.hypot(last.x - spot.x, last.y - spot.y) > 60);
        }
      } else {
        assert.ok(points.trace.length > 35 && points.trace[0][1] < -90 && points.trace.at(-1)[1] > 80);
      }
      await page.mouse.move(52, 55);
    }
    await press(button('Time controls'));
    assert.match(
      await page.locator('.time-controls__display').innerText(),
      twins ? (phone ? /00:19 UTC/ : /01:09 UTC/) : phone ? /05:57 UTC/ : /06:47 UTC/,
    );
    assert.ok((await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked')) === 'true');
    await press(finder);
    if (twins) {
      await press(button('Pause on both shadows'));
      await press(button('Time controls'));
      assert.match(await page.locator('.time-controls__display').innerText(), /00:19 UTC/);
      await press(finder);
    }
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
