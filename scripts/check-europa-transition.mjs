import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 810 },
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/Shader Error/.test(m.text())) errors.push(m.text());
  });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
  );
  await page.addInitScript((block) => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    const scenes = new Set();
    __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) scenes.add(detail);
    });
    window.visibleObject = (name) =>
      Array.from(scenes)
        .map((s) => s.getObjectByName(name))
        .find(Boolean);
    window.samples = [];
    window.start = 0;
    addEventListener(
      'click',
      () => {
        window.start = performance.now();
      },
      true,
    );
    requestAnimationFrame(function tick() {
      samples.push(performance.now());
      requestAnimationFrame(tick);
    });
    if (block)
      window.Worker = class extends Worker {
        constructor(url, options) {
          if (['europa-ice', 'ocean-floor'].includes(options?.name)) throw Error('Worker unavailable');
          super(url, options);
        }
      };
  }, !!process.env.BLOCK);
  const results = [];
  for (let visit = 0; visit < Number(process.env.VISITS || 3); visit++) {
    await page.goto('/planets/jupiter?scene=europa&journey=dance-of-moons', { waitUntil: 'networkidle' });
    for (let lap = 0; lap < 2; lap++)
      for (const name of ['Next stop', 'Previous stop']) {
        const dive = name === 'Next stop';
        const button = page.getByRole('button', { name, exact: true });
        await button.waitFor({ timeout: 7000 });
        await page.mouse.move(18 + lap, 100);
        await page.waitForTimeout(900);
        await button.click({ timeout: 6000 });
        await page.getByTitle(dive ? 'Where water meets rock' : 'Across the ice').waitFor({ timeout: 7000 });
        await page.waitForTimeout(700);
        const sample = await page.evaluate((dive) => {
          const mesh = visibleObject(dive ? 'Beneath the ice of Europa' : 'surface-tiles-europa');
          const rendered = mesh?.children.filter((m) => m.geometry?.attributes.position?.count);
          const prepared = rendered?.filter(
            (m) => m.geometry.userData[dive ? 'preparedOcean' : 'preparedIce'],
          ).length;
          const gaps = samples.map((v, i) =>
            v >= window.start && v < window.start + 650 ? v - samples[i - 1] : 0,
          );
          return { gap: +Math.max(...gaps).toFixed(1), prepared, rendered: rendered?.length };
        }, dive);
        results.push({ visit, lap, view: dive ? 'ocean' : 'ice', ...sample });
        assert.ok(sample.rendered > 0 && sample.gap > 0, JSON.stringify(results.at(-1)));
        if (!process.env.BASELINE)
          assert.equal(sample.prepared, process.env.BLOCK ? 0 : dive ? 1 : 4, JSON.stringify(results.at(-1)));
      }
  }
  console.log(JSON.stringify(results));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
