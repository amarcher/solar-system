// Drive the browser clock, but read deformation and the comparison sphere
// from actual WebGL frames. Optional poster and video frames for world menus.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [id, period] of [
    ['io', 8],
    ['europa', 16],
    ['ganymede', 32],
  ]) {
    if (process.env.MENU) continue;
    const name = id[0].toUpperCase() + id.slice(1);
    const p = await browser.newPage({ baseURL, viewport: { width: 720, height: 450 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          window.scene = scene;
        };
      });
    });
    await p.goto('/?scene=' + id + '-flex');
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => window.scene?.getObjectByName('resonance-plane-ganymede'), null, {
      timeout: 6500,
    });
    const folder = process.env.FRAMES && process.env.FRAMES + '/' + id;
    if (folder) await mkdir(folder, { recursive: true });
    const sample = async (count) =>
      p.evaluate(
        async ({ count, id }) => {
          const out = [];
          for (let i = 0; i < count; i++) {
            window.ms += 1000 / 24;
            await new Promise(requestAnimationFrame);
            const plane = scene.getObjectByName('resonance-plane-' + id);
            let mesh;
            plane.traverseVisible((o) => {
              if (o.isMesh && o.userData.destination?.id === id) mesh = o;
            });
            const { x, y, z } = mesh.scale;
            const outline = mesh.parent.children.find((c) => c.name.endsWith('equal-volume reference'));
            out.push({
              x,
              volume: x * y * z,
              reference: outline?.name,
              radius: outline?.scale.x,
              body: mesh.geometry.parameters.radius,
            });
          }
          return out;
        },
        { count, id },
      );
    await sample(48);
    const frames = [];
    for (let i = 0; i < 32 * 24; i++) {
      if (folder && i < 96) {
        frames.push(...(await sample(1)));
        await p.screenshot({ path: folder + '/' + i + '.jpg', quality: 96 });
      } else {
        frames.push(...(await sample(24)));
        i += 23;
      }
    }
    const span = (rows) => Math.max(...rows.map((r) => r.x)) - Math.min(...rows.map((r) => r.x));
    console.log(id, frames[0], span(frames));
    assert.ok(
      frames.every(
        (r) =>
          r.reference === name + ' equal-volume reference' &&
          Math.abs(r.volume - 1) < 1e-6 &&
          Math.abs(r.radius - r.body) < 1e-5,
      ),
    );
    assert.ok(span(frames) > 0.035);
    const cycles = frames.filter(
      ({ x }, i) =>
        x > frames[(i + 1) % frames.length].x && x >= frames[(i + frames.length - 1) % frames.length].x,
    );
    assert.equal(cycles.length, 32 / period);
    await p.keyboard.press('o');
    await sample(24);
    assert.ok(span(await sample(96)) < 1e-6);
    await p.keyboard.press('c');
    await sample(2);
    assert.equal((await sample(1))[0].reference, undefined);
    assert.deepEqual(errors, []);
    console.log(name, cycles.length, 'cycles, circular comparison steady, cinema clear');
    await p.close();
  }
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 375, height: 812 } : { width: 1140, height: 740 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    const press = async (name) => {
      const target = page.getByRole('button', { name, exact: true });
      if (touch) await target.tap();
      else await target.click();
    };
    for (const name of ['Europa', 'Ganymede']) {
      const id = name.toLowerCase();
      await page.goto('/planets/jupiter/moons/' + id);
      await press('Explore scenes at ' + name);
      const tile = page.getByRole('button', { name: name + '’s tides' });
      await tile.locator('img').evaluate((img) => img.decode());
      if (!touch) {
        await tile.hover();
        await tile.locator('video[data-ready]').waitFor();
      }
      await press(name + '’s tides');
      const slider = page.locator('[data-follow="' + id + '"]');
      await slider.waitFor();
      await page.waitForTimeout(1600);
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/tide-' + id + '-' + touch + '.jpg', quality: 93 });
      assert.equal(new URL(page.url()).searchParams.get('scene'), id + '-flex');
      const moon = slider.locator('[data-moon="io"] ellipse');
      if (touch) await moon.tap();
      else {
        await slider.focus();
        await page.keyboard.press(id === 'europa' ? 'PageDown' : 'PageUp');
      }
      await page.locator('[data-follow="io"]').waitFor();
      await page.waitForURL((url) => url.searchParams.get('scene') === 'io-flex');
      console.log(name, 'to Io', touch ? 'touch' : 'keyboard');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
