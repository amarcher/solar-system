// Measure real renders separately from screen recording. With the data
// saver on, deliberately hold the pilot bundle to exercise a slow handoff.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const save of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 810 },
      serviceWorkers: 'block',
    });
    const errors = [];
    let pilot = 0;
    let clouds = 0;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('jupiter-2019.png')) clouds++;
      if (url.origin !== baseURL) return route.abort();
      if (/\/PilotScene[^/]*\.(js|tsx)$/.test(url.pathname)) {
        pilot++;
        if (save) await new Promise((r) => setTimeout(r, 450));
      }
      await route.continue();
    });
    await page.addInitScript((save) => {
      if (save) Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.times = [];
      window.draws = [];
      window.uploads = [];
      requestAnimationFrame(function tick() {
        times.push(performance.now());
        requestAnimationFrame(tick);
      });
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isWebGLRenderer) {
          const init = s.initTexture.bind(s);
          s.initTexture = (t) => {
            uploads.push([times.length, t.image?.src?.split('/').at(-1)]);
            init(t);
          };
        }
        if (!s.isScene) return;
        s.onAfterRender = () => {
          if (!window.start) return;
          const view = s.getObjectByName('Beneath the ice of Europa')
            ? 'dive'
            : s.getObjectByName('resonance-plane-europa')
              ? 'tides'
              : s.getObjectByName('planet-axis-jupiter')
                ? 'system'
                : null;
          if (view) draws.push([view, performance.now()]);
        };
      });
      addEventListener(
        'click',
        (e) => {
          if (e.target.closest('button')?.innerText.includes('Why might')) window.start = performance.now();
          else window.notes = performance.now();
        },
        true,
      );
    }, save);
    await page.goto('/planets/jupiter/moons/europa?ocean=1', { waitUntil: 'networkidle' });
    const press = (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 8000 });
    await press('About the ocean');
    await page.waitForTimeout(1500);
    const preloaded = pilot > 0;
    const initial = await page.evaluate(() => uploads.length);
    await press('Why might Europa’s ocean stay liquid?');
    await page.waitForFunction(() => draws.some(([v]) => v === 'tides'), null, { timeout: 9000 });
    await page.waitForTimeout(550);
    const result = await page.evaluate(() => {
      const worst = (from, to) =>
        Math.round(Math.max(0, ...times.slice(1).map((t, i) => (t >= from && t < to ? t - times[i] : 0))));
      return {
        prepGap: worst(notes, start),
        switchGap: worst(start, Infinity),
        arrival: Math.round(draws.find(([v]) => v === 'tides')[1] - start),
        system: draws.filter(([v]) => v === 'system').length,
        dive: draws.filter(([v]) => v === 'dive').length,
        staged: uploads.length,
        distinctFrames: new Set(uploads.map(([n]) => n)).size,
      };
    });
    console.log(JSON.stringify({ save, preloaded, ...result }));
    assert.deepEqual(errors, []);
    if (!process.env.BASELINE) {
      assert.equal(result.system, 0, 'Unrelated orbit rendered between ocean and tide camera');
      assert.equal(preloaded, !save);
      if (save) {
        assert.ok(result.dive > 0);
        assert.equal(initial, 0);
        assert.equal(clouds, 0);
      } else {
        assert.ok(initial > 0);
      }
      assert.equal(result.staged, result.distinctFrames);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
