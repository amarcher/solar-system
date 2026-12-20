// Run on an idle machine. Assert the work distribution and image, report
// actual frame times separately so the regression test isn't CPU dependent.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { compareFlightMaps } from './check-flight-maps.mjs';

const baseURL = process.argv[2] ?? 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mode of ['journey', 'save', 'free']) {
    const p = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 810 },
      serviceWorkers: 'block',
    });
    const errors = [],
      clouds = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (/Shader Error|GL_INVALID/.test(e.text())) errors.push(e.text());
    });
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.pathname.endsWith('jupiter-2019.png')) clouds.push(u.pathname);
      return u.origin === baseURL ? r.continue() : r.abort();
    });
    await p.addInitScript((mode) => {
      if (mode === 'save') Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
      const frames = (window.framesSeen = []),
        staged = (window.staged = []);
      const frame = () => {
        frames.push(performance.now());
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isWebGLRenderer) {
          const init = s.initTexture.bind(s);
          s.initTexture = (t) => {
            const begin = performance.now();
            init(t);
            if (t.image?.width >= 1024)
              staged.push({
                frame: frames.length,
                width: t.image.width,
                ms: Math.round(performance.now() - begin),
                texture: t,
              });
          };
        }
        if (!s.isScene) return;
        s.onAfterRender = (renderer) => {
          if (!window.pan && s.getObjectByName('Pan')) window.pan = performance.now();
          if (!window.next || window.ready || !s.getObjectByName('resonance-plane-io')) return;
          const globe = s
            .getObjectByName('planet-axis-jupiter')
            ?.children.find((m) => m.userData.destination?.id === 'jupiter');
          if (!globe) return;
          window.first ??= performance.now();
          const u = renderer.properties.get(globe.material).uniforms;
          if (u?.opalMix?.value === 1) {
            window.scene = s;
            window.reused = staged.some((t) => t.texture === u.opalClouds.value);
            window.ready = performance.now();
          }
        };
      });
    }, mode);
    await p.goto('/planets/saturn?pan=1' + (mode === 'free' ? '' : '&stop=ice&journey=outer-worlds'), {
      waitUntil: 'networkidle',
    });
    await p.waitForFunction(() => !!window.pan);
    await p.waitForTimeout(1700);
    if (mode !== 'journey') {
      assert.equal(clouds.length, 0);
      assert.equal(await p.evaluate(() => staged.length), 0);
    } else {
      await p.mouse.move(95, 93);
      await p.evaluate(() => (window.next = performance.now()));
      await p.getByRole('button', { name: 'Next stop', exact: true }).click();
      await p.waitForFunction(() => !!window.ready);
      const report = await p.evaluate(() => {
        const worst = (from, to) =>
          Math.round(
            Math.max(
              ...framesSeen
                .slice(1)
                .map((time, i) => (time >= from && time <= to ? time - framesSeen[i] : 0)),
            ),
          );
        return {
          uploads: staged.map(({ frame, width, ms }) => [frame, width, ms]),
          reused,
          first: Math.round(first - next),
          saturnMax: worst(pan, next),
          arrivalMax: worst(next, ready),
        };
      });
      console.log('Arrival', JSON.stringify(report));
      if (!process.env.BASELINE) {
        assert.equal(clouds.length, 1);
        assert.ok(report.reused);
        assert.equal(report.uploads.length, 6);
        assert.ok(report.uploads.every(([frame], i, a) => !i || frame - a[i - 1][0] >= 4));
        await compareFlightMaps(p, 'jupiter');
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
