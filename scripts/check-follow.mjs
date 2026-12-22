// Measure actual rendered positions across inset taps, share, reload and resume.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
try {
  for (const touch of process.env.FRAMES ? [false] : [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(9000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (href) => {
            window.copied = href;
          },
        },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const center = scene.getObjectByName('planet-axis-jupiter');
          if (!center) return;
          const origin = center.getWorldPosition(eye.position.clone());
          // Project centers through the actual camera. Ignore the inset map
          // and exclude objects behind the eye, even if their x/y look valid.
          const edge = (p) => {
            const { x, y, z } = p.clone().project(eye);
            return z < -1 || z > 1 ? 100 : Math.max(Math.abs(x), Math.abs(y));
          };
          const row = {
            nearest: edge(origin),
            fov: eye.fov,
            rotation: eye.quaternion.toArray(),
            range: eye.position.distanceTo(origin),
            focus: document.querySelector('.io-orbit-guide')?.dataset.follow,
          };
          for (const id of ['io', 'europa', 'ganymede']) {
            const body = scene.getObjectByName('resonance-plane-' + id)?.children.find((m) => m.isGroup);
            if (!body) return;
            const point = body.getWorldPosition(origin.clone());
            row.nearest = Math.min(row.nearest, edge(point));
            row[id] = {
              angle: Math.atan2(-body.position.z, body.position.x),
              offset: point.project(eye).setZ(0).length(),
            };
          }
          window.row = row;
        };
      });
    });
    const frames = (n) =>
      page.evaluate(async (n) => {
        const rows = [];
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 30;
          await new Promise(requestAnimationFrame);
          rows.push(window.row);
        }
        return rows;
      }, n);
    const open = async (href) => {
      await page.goto(href);
      await page.waitForLoadState('networkidle');
      await page.waitForFunction(() => window.row);
      return (await frames(52)).at(-1);
    };
    const press = async (locator) => (touch ? locator.tap() : locator.click());
    const button = (name) => press(page.getByRole('button', { name, exact: true }));
    const tap = async (id) => {
      const box =
        id === 'jupiter' ? null : await page.locator('[data-moon="' + id + '"] ellipse').boundingBox();
      const center = await page.locator('.io-orbit-guide').boundingBox();
      const r = id === 'jupiter' ? center : box;
      await (touch
        ? page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
        : page.mouse.click(r.x + r.width / 2, r.y + r.height / 2));
    };
    const folder = !touch && process.env.FRAMES;
    if (folder) await mkdir(folder, { recursive: true });
    let frame = 0;
    const record = async (n) => {
      if (!folder) return frames(n);
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(...(await frames(1)));
        await page.screenshot({ path: folder + '/' + frame++ + '.jpg', quality: 94 });
      }
      return out;
    };
    const framing = (rows) => {
      const worst = Math.max(...rows.map((row) => row.nearest));
      console.log(touch ? 'portrait' : 'wide', 'furthest from center', worst.toFixed(3));
      assert.ok(worst <= 1, 'lost all four body centers during transfer');
    };
    const first = await open(new URL('/?scene=io-flex&viewpoint=1,0,0,1,1,0,0,0,0', base).href);
    await page.keyboard.press('[');
    for (const id of ['europa', 'ganymede', 'io']) {
      await tap(id);
      const flight = await record(58);
      framing(flight);
      const last = flight.at(-1);
      const clearance = Math.min(...flight.map((f) => f.range));
      console.log({ touch, id, clearance, focus: last.focus, offset: last[id].offset });
      assert.ok(clearance > 0.9, 'camera crossed Jupiter');
      assert.equal(last.focus, id);
      assert.ok(last[id].offset < 0.01);
      assert.ok(flight.every((f) => f.io.angle === first.io.angle));
      await page.keyboard.press('m');
      await button('More');
      await button('Copy view link');
      const url = await page.evaluate(() => window.copied);
      console.log(url);
      assert.match(new URL(url).pathname, /\/pace\/0\.5\//);
      const restored = await open(url);
      assert.equal(restored.focus, id);
      assert.ok(restored[id].offset < 0.01 && restored.io.angle === first.io.angle);
    }
    if (folder) {
      await page.close();
      continue;
    }
    await page.keyboard.press('Space');
    const lap = await frames(481);
    const turns =
      lap.slice(1).reduce((total, f, i) => {
        const a = f.io.angle - lap[i].io.angle;
        return total + Math.atan2(Math.sin(a), Math.cos(a));
      }, 0) /
      (Math.PI * 2);
    assert.ok(Math.abs(turns - 1) < 0.001);
    await page.keyboard.press(']');
    await page.keyboard.press(']');
    for (const id of ['europa', 'ganymede', 'io', 'ganymede', 'europa', 'io']) {
      await tap(id);
      const path = await frames(52);
      framing(path);
      const angles = path
        .slice(1)
        .map(
          (f, i) =>
            (2 *
              Math.acos(
                Math.min(1, Math.abs(f.rotation.reduce((a, b, j) => a + b * path[i].rotation[j], 0))),
              ) *
              180) /
            Math.PI,
        );
      console.log(
        id,
        path.at(-1)[id].offset,
        Math.max(...angles),
        'degrees/frame',
        Math.min(...path.map((f) => f.range)),
        'range',
      );
      assert.ok(Math.max(...angles) < 9.1, 'abrupt rotation in transfer');
      assert.ok(path.every((f) => f.range > 0.9));
      assert.ok(path.at(-1)[id].offset < 0.01);
    }
    // Redirect before arrival. Each flight must open from the current
    // lens rather than adding magnification to the previous excursion.
    for (const id of ['europa', 'ganymede', 'io', 'europa']) {
      await tap(id);
      const interrupted = await frames(14);
      assert.ok(interrupted.every((f) => f.fov <= 96.01 && f.range > 0.9));
    }
    const landed = (await frames(55)).at(-1);
    assert.ok(landed.europa.offset < 0.01);
    assert.ok(landed.fov < 60, 'lens stayed wide after redirection');
    await tap('jupiter');
    await frames(36);
    await page.locator('.io-orbit-guide').waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
