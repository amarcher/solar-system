import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { journeyVoice } from './journey-voice.mjs';

const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const native = !!process.env.NATIVE;
  for (const touch of native ? [false] : [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1240, height: 820 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update depth/.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(12000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.clock.setFixedTime(new Date('2026-12-17T01:30:00Z'));
    await p.addInitScript(journeyVoice, native ? 'native' : 'local');
    await p.addInitScript(() => {
      window.heights = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, camera) => {
          if (location.pathname === '/planets/earth') {
            // Pick open terrain on the opposite side from the moving Moon.
            let moon;
            scene.traverse((o) => {
              if (o.userData.satelliteId === 'moon') moon = o.children.find((c) => c.isGroup);
            });
            if (moon) window.moonX = moon.getWorldPosition(moon.position.clone()).project(camera).x;
          }
          const pin = s.getObjectByName('earth-site-pin');
          if (pin) window.site = pin.position.clone().normalize().toArray();
          const ground = s.getObjectByName('Earth below');
          if (ground) window.axis = ground.material.uniforms.up.value.toArray();
          if (ground) heights.push(ground.material.uniforms.radius.value);
        };
      });
    });
    const shot = async (label) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/home-' + touch + '-' + label + '.jpg', quality: 94 });
    };
    const click = (loc) => (touch ? loc.tap() : loc.click());
    const press = (name) => click(p.getByRole('button', { name, exact: true }));
    const bar = p.locator('.journey[data-route="long-way-home"]');
    try {
      await p.goto(touch ? '/planets/neptune?stop=home-neptune&journey=long-way-home' : '/', {
        waitUntil: 'networkidle',
      });
      if (!touch) {
        await press('Explore scenes');
        await click(p.getByRole('link', { name: 'The Long Way Home journey' }));
      }
      const start = Date.now();
      for (const [i, id] of ['neptune', 'uranus', 'saturn', 'jupiter', 'earth', 'sky'].entries()) {
        await p.waitForFunction(
          (id) => new URLSearchParams(location.search).get('stop') === 'home-' + id,
          id,
        );
        await bar.locator('.journey__dots').waitFor();
        await p.waitForTimeout(touch ? 550 : 2200);
        if (!i) {
          await click(bar.locator('.journey__dots'));
          await shot('notes');
          await press('Narrate journey');
        }
        await p.waitForFunction((n) => readings.length === n, i + 1);
        console.log(touch, id, p.url(), await p.evaluate(() => readings.at(-1).text.slice(0, 34)));
        await shot(id);
        if (native) {
          await p.waitForFunction((i) => readings[i]?.ended, i, { timeout: 95000 });
          await p.mouse.move(20, 20);
          await p.mouse.move(35, 40);
          console.log('Elapsed seconds', (Date.now() - start) / 1000);
        }
        if (id === 'earth' && !touch) {
          await p.mouse.click(await p.evaluate(() => (window.moonX > 0 ? 485 : 755)), 410);
          await p.waitForFunction(() => !!window.site);
          await p.waitForTimeout(680);
          await shot('site');
        }
        if (id !== 'sky') await press('Next stop');
      }
      const heights = await p.evaluate(() => window.heights);
      if (!touch) {
        assert.ok(heights.length > 5 && heights[0] > 1.5 && heights.at(-1) < 1.01);
        const [x, y, z] = await p.evaluate(() => window.site);
        const up = await p.evaluate(() => window.axis);
        assert.ok(Math.hypot(up[0] - x, up[1] + z, up[2] - y) < 1e-6, JSON.stringify({ up, x, y, z }));
        assert.ok(
          !JSON.stringify(await p.evaluate(() => [location.href, history.state])).includes('latitude'),
        );
        console.log('Earth approach', heights.length, heights[0], heights.at(-1));
      }
      if (native) {
        assert.ok(
          await p.evaluate(
            () => readings.length === 6 && readings.every((r) => r.local && r.ended && !r.canceled),
          ),
        );
        continue;
      }
      assert.ok(await p.evaluate(() => readings.slice(0, -1).every((r) => r.canceled)));
      await press('Trace the constellations');
      await p.waitForFunction(() => readings.at(-1)?.text.startsWith('These lines'));
      await press('Previous stop');
      await p.waitForURL('**/planets/earth?*');
      await press('End journey');
      await p.waitForFunction(() => !location.search.includes('journey'));
      await p.goto('/?stop=home-sky&journey=long-way-home', { waitUntil: 'networkidle' });
      await bar.locator('.journey__dots').waitFor();
      await p.getByRole('button', { name: 'Find in sky' }).waitFor();
      assert.equal(await p.evaluate(() => readings.length), 0);
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(p.url(), errors, (await p.locator('body').innerText()).slice(0, 280));
      await shot('fail');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
