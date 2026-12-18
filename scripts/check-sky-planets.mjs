import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
try {
  for (const [name, day, percent, diameter] of [
    ['Venus', '2025-01-01', 55.13, 22.39],
    ['Venus', '2025-02-14', 27.46, 39.07],
    ['Venus', '2025-03-05', 10.31, 52.17],
    ['Mercury', '2025-03-05', 57.17, 6.81],
  ]) {
    const page = await browser.newPage({ baseURL, viewport: { width: 960, height: 640 } });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && /three|shader|webgl/i.test(m.text())) {
        errors.push(m.text());
        console.log(m.text().slice(0, 1400));
      }
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, opts) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...opts, preserveDrawingBuffer: true } : opts,
        );
      };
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
    await page.clock.setFixedTime(new Date(day + 'T18:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => el.click();
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));
    await button('Find in sky').waitFor();

    await press(button('Find in sky'));
    await press(page.getByRole('button', { name: new RegExp('^Find ' + name + ',') }));
    await button('Fly to ' + name + ' in the Orrery').waitFor();
    await page.waitForTimeout(850);
    const scale = name === 'Mercury' ? 12500 : 1700;
    await page.mouse.move(40, 140);
    const wheel = (Math.log(scale) / Math.log(0.95)) * (process.platform === 'darwin' ? 10 : 30);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, wheel / 4);
      await page.waitForTimeout(850);
    }
    await page.locator('.app[data-sky-idle]').waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/' + name + '-' + day + '.png' });
    const result = await page.evaluate(async (id) => {
      const globe = skyScene.getObjectByName('Telescope ' + id);
      const radius = globe.scale.x / globe.parent.position.length() / lens;
      const px = (radius * innerHeight * skyCamera.projectionMatrix.elements[5]) / 2;
      const src = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      const w = (canvas.width = innerWidth),
        h = (canvas.height = innerHeight);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const read = async () => {
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        ctx.drawImage(src, 0, 0, w, h);
        return ctx.getImageData(0, 0, w, h).data;
      };
      const before = await read();
      globe.visible = false;
      const behind = await read();
      globe.visible = true;
      let count = 0,
        lit = 0,
        bright = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if ((x + 0.5 - w / 2) ** 2 + (y + 0.5 - h / 2) ** 2 > px * px) continue;
          count++;
          const i = (y * w + x) * 4;
          // Faint pixels near the terminator count toward phase. Check
          // higher contrast separately so a washed-out disc still fails.
          const contrast = before[i] - behind[i];
          if (contrast > 6) lit++;
          if (contrast > 15) bright++;
        }
      return {
        px,
        brightPercent: (bright * 100) / count,
        percent: (lit * 100) / count,
        diameter: (7200 * 180 * Math.asin(radius)) / Math.PI,
        zoom: lens,
      };
    }, name.toLowerCase());
    console.log(name, day, result, errors);
    assert.deepEqual(errors, []);
    assert.ok(Math.abs(result.diameter - diameter) < 0.03);
    assert.ok(Math.abs(result.zoom / scale - 1) < 0.015);
    assert.ok(result.brightPercent > percent * 0.75);
    assert.ok(Math.abs(result.percent - percent) < 4);
    await page.close();
  }
} finally {
  await browser.close();
}
