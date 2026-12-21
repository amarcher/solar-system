import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4326');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [query, mesh] of [
    ['rings=1', 'Saturn from Encke'],
    ['stop=ring-rain&journey=life-of-rings', 'Saturn under ring rain'],
    ['breakup=both', 'Saturn above the ice moon'],
  ]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: { width: 1080, height: 680 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    const gate = Promise.withResolvers();
    await p.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname.endsWith('/saturn_diffuse.jpg')) await gate.promise;
      return route.continue();
    });
    await p.addInitScript((name) => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (renderer) => {
          const m = s.getObjectByName(name);
          if (!m) return;
          // The material prop alone can report success even if the compiled
          // program still holds a different set of uniforms.
          const u = renderer.properties.get(m.material).uniforms;
          if (!u?.bands) return;
          window.clouds = { loaded: u.loaded.value, width: u.bands.value?.image.width ?? 0 };
        };
      });
    }, mesh);
    await p.goto('/planets/saturn?' + query, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.clouds?.width === 0, null, { timeout: 10000 });
    const before = await p.evaluate(() => clouds);
    assert.equal(before.loaded, false);
    gate.resolve();
    await p.waitForFunction(() => clouds.loaded && clouds.width === 2048, null, { timeout: 10000 });
    console.log(mesh, before, await p.evaluate(() => clouds));
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
