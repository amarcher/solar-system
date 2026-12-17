// Real GPU frames at fixed simulation intervals. Read the planet-local eye
// from the weather shader, including while the rest of the system rotates.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const world of ['Saturn', 'Uranus', 'Neptune', 'Jupiter']) {
    const id = world.toLowerCase();
    const touch = !!process.env.TOUCH;
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 800, height: 500 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.setDefaultTimeout(8500);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|react/i.test(m.text())) errors.push(m.text().slice(0, 360));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript((id) => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene) => {
          const layer = scene.getObjectByName('weather-' + id);
          if (layer) window.deck = layer;
        };
      });
      window.run = async (frames, record) => {
        const c = document.createElement('canvas');
        c.width = 800;
        c.height = 500;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const source = document.querySelector('[data-solar-canvas] canvas');
        const samples = [],
          shots = [];
        let prior,
          movement = 0,
          jumps = 0,
          count = 0,
          warmth = 0;
        for (let i = 0; i < frames; i++) {
          ms += 1000 / 30;
          await new Promise(requestAnimationFrame);
          const { eye, seconds } = deck.material.uniforms;
          samples.push({
            height: eye.value.length() - 1,
            normal: eye.value.clone().normalize().toArray(),
            clock: seconds.value,
          });
          if (frames !== 123) continue;
          ctx.drawImage(source, 0, 0, 800, 500);
          const pixels = ctx.getImageData(40, 290, 720, 170).data;
          if (prior)
            for (let j = 0; j < pixels.length; j += 16) {
              const diff = Math.abs(pixels[j + 1] - prior[j + 1]);
              movement += diff;
              warmth += pixels[j] - pixels[j + 2];
              if (diff > 28) jumps++;
              count++;
            }
          prior = pixels;
          if (record) shots.push(c.toDataURL('image/jpeg', 0.94).split(',')[1]);
        }
        return {
          samples,
          shots,
          metrics: count
            ? { movement: movement / count, jumps: jumps / count, warmth: warmth / count }
            : null,
        };
      };
    }, id);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = async (name) => (touch ? button(name).tap() : button(name).click());
    const run = (n, save = false) => page.evaluate(([n, save]) => window.run(n, save), [n, save]);
    const dock = async (name) => {
      if (!(await button(name).isVisible())) await page.keyboard.press('m');
      await press(name);
    };
    try {
      await page.goto('/planets/' + id, { waitUntil: 'networkidle' });
      await press('Explore scenes at ' + world);
      const dialog = page.getByRole('dialog', { name: world + ' scenes' });
      await page.waitForTimeout(320);
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight),
      );
      await press('Fly through ' + world + '’s clouds');
      await page.waitForURL(
        (url) =>
          url.pathname === '/planets/' + id &&
          url.searchParams.get('scene') === 'orbit' &&
          url.searchParams.get('clouds') === '1',
      );
      await page.waitForFunction(() => window.deck?.visible);
      const { samples: initial } = await run(18);
      if (touch) {
        assert.ok(Math.abs(initial.at(-1).height - 0.03) < 0.0001);
        await dock('Fly');
      }
      const { samples, shots, metrics } = await run(123, !!process.env.FRAMES);
      console.log(id, metrics);
      assert.ok(metrics.movement > 0.45 && metrics.jumps < 0.08, 'clouds frozen or flashing');
      assert.ok(
        id === 'saturn' || id === 'jupiter' ? metrics.warmth > 8 : metrics.warmth < -8,
        'unexpected cloud palette',
      );
      if (process.env.FRAMES) {
        const folder = process.env.FRAMES + '/' + id;
        await mkdir(folder, { recursive: true });
        await Promise.all(
          shots.map((data, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(data, 'base64'))),
        );
      }
      const end = samples.at(-1);
      console.log(id, { first: samples[0], end });
      assert.ok(Math.abs(end.height - 0.013) < 0.0002);
      const travel = (a, b) => Math.hypot(...a.normal.map((v, i) => v - b.normal[i]));
      assert.ok(travel(samples[0], end) > 0.04);
      await dock('Hover');
      const { samples: still } = await run(26);
      assert.ok(travel(still[2], still.at(-1)) < 0.00005);
      if (!touch) assert.ok(still.at(-1).clock > still[2].clock);
      await dock('Fly');
      await page.keyboard.press('e');
      const higher = await run(36);
      assert.ok(higher.samples.at(-1).height > end.height + 0.001);
      await page.keyboard.press('ArrowUp');
      await run(80);
      assert.ok(await page.evaluate(() => !deck.visible), 'clouds still visible in orbit');
      assert.deepEqual(errors, []);
    } catch (e) {
      console.error(world, errors, await page.locator('body').innerText());
      await page.screenshot({ path: '/tmp/cloud-error-' + touch + '.jpg' });
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
