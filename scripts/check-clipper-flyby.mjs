import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(9500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) {
        console.log(m.text().slice(0, 520));
        errors.push(m.text().slice(0, 240));
      }
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, camera) => {
          const m = scene.getObjectByName('Europa Clipper position');
          if (!m) return;
          const earth = scene.getObjectByName('Clipper Earth');
          const u = earth.material.uniforms;
          window.sample = {
            time: earth.rotation.y,
            km: m.position.length() * 6371 - 6371,
            marker: m.position.clone().project(camera).toArray(),
            aboard: !m.parent.visible,
            eye: camera.position.distanceTo(m.position),
            ready: !!(u.surfaceMap.value && u.clouds.value && u.lights.value),
          };
        };
      });
    });
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    const shot = async (name) => p.screenshot({ path: '/tmp/clipper-' + name + touch + '.jpg', quality: 95 });
    // On a direct visit the first shader can compile before any textures load.
    // Check actual sunlit pixels, since non-null map references alone can pass.
    await p.goto('/?observation=clipper-flyby', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.sample?.ready);
    // A slow network can outlast the overlay. Wake it before aiming.
    if (touch) await p.touchscreen.tap(20, 230);
    else await p.mouse.move(20, 230);
    await press('Closest approach');
    await p.waitForFunction(() => Math.abs(sample.km - 3232) < 1);
    const bright = await p.evaluate(async () => {
      const canvas = document.querySelector('[data-solar-canvas] canvas');
      const ctx = document.createElement('canvas').getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(canvas, canvas.width / 2 - 36, canvas.height / 2 - 36, 72, 72, 0, 0, 72, 72);
      return ctx.getImageData(0, 0, 72, 72).data.filter((v, i) => i % 4 === 0 && v > 95).length;
    });
    console.log('Sunlit pixels on direct visit', bright);
    assert.ok(bright > 350);
    await p.goto('/?story=clipper-earth', { waitUntil: 'networkidle' });
    const headline = p.locator('.news-reader h2 a');
    const link = await headline.getAttribute('href');
    await press('Replay Europa Clipper’s Earth flyby');
    await p.waitForFunction(() => window.sample?.ready);
    await p.waitForTimeout(350);
    await shot('start');
    console.log('start', touch, await p.evaluate(() => sample));
    if (touch) await press('Play');
    await p.waitForTimeout(400);
    await press('Pause');
    await press('Closest approach');
    await p.waitForTimeout(220);
    const near = await p.evaluate(() => sample);
    console.log('near', near);
    await shot('near');
    assert.ok(near.km > 3220 && near.km < 3240);
    await press('Ride with Clipper');
    await p.waitForFunction(() => sample.aboard && sample.eye < 1e-6);
    await shot('ride');
    await press('Play');
    await p.waitForTimeout(900);
    assert.ok((await p.evaluate(() => sample.km)) > near.km + 100);
    await press('Show whole path');
    await press('Back to story');
    assert.equal(await headline.getAttribute('href'), link);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
