import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await b.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|three/i.test(m.text())) errors.push(m.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_gl, scene, eye) => {
          const pulse = scene.getObjectByName('Radio signal');
          if (!pulse) return;
          const ship = scene.getObjectByName('Voyager 1');
          const point = pulse.getWorldPosition(eye.position.clone()).project(eye);
          window.sample = {
            x: point.x,
            y: point.y,
            inbound: pulse.children[1].visible,
            yaw: ship.rotation.y,
            model: ship.children.length,
            visible: pulse.parent.visible,
          };
        };
      });
    });
    await page.goto(new URL('/?observation=voyager', base).href);
    const scene = page.locator('dialog.voyager');
    const clock = scene.locator('time');
    await clock.waitFor();
    await page.waitForLoadState('networkidle');
    const run = async (count, capture = false) =>
      page.evaluate(
        async ([n, capture]) => {
          const samples = [];
          const canvas = document.querySelector('[data-solar-canvas] canvas');
          for (let i = 0; i < n; i++) {
            window.ms += 1000 / 24;
            await new Promise(requestAnimationFrame);
            samples.push({
              ...window.sample,
              clock: document.querySelector('.voyager time')?.textContent,
              image: capture ? canvas.toDataURL('image/jpeg', 0.94).split(',')[1] : undefined,
            });
          }
          return samples;
        },
        [count, capture],
      );
    if (!touch) {
      const folder = process.env.FRAMES;
      const flight = await run(390, !!folder);
      const a = flight[0],
        mid = flight[191],
        end = flight.at(-1);
      console.log('Elapsed', a.clock, mid.clock, end.clock, 'NDC', a.x, mid.x, end.x);
      assert.ok(a.model === 1 && a.x < -0.28 && mid.x > 0.26 && end.x < -0.28 && end.inbound);
      assert.ok(flight.slice(1, 190).every((f, i) => f.x > flight[i].x));
      assert.ok(flight.slice(196, 382).every((f, i) => f.x < flight[i + 195].x));
      assert.match(end.clock, /48:00/);
      if (folder) {
        await mkdir(folder, { recursive: true });
        await Promise.all(
          flight.map((f, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(f.image, 'base64'))),
        );
      }
      await page.mouse.move(250, 260);
      await page.mouse.down();
      await page.mouse.move(10, 260, { steps: 6 });
      await page.mouse.up();
      assert.match(await clock.innerText(), /36:00/);
    } else {
      assert.match((await run(10)).at(-1).clock, /00:00/);
      const cdp = await page.context().newCDPSession(page);
      const drag = (type, y) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 186, y }] : [] });
      await drag('touchStart', 620);
      await drag('touchMove', 409);
      await drag('touchEnd');
      const f = (await run(3)).at(-1);
      console.log('Touch scrub', f.clock, f.y);
      assert.match(f.clock, /12:00/);
      assert.ok(Math.abs(f.y) < 0.16);
    }
    const press = async (name) => {
      const button = scene.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    await press('Inspect Voyager');
    const initial = (await run(25)).at(-1);
    assert.equal(initial.visible, false);
    await page.mouse.move(82, 290);
    await page.mouse.down();
    await page.mouse.move(230, 300, { steps: 6 });
    await page.mouse.up();
    assert.ok(Math.abs((await run(2)).at(-1).yaw - initial.yaw) > 0.4);
    await press('Back to signal');
    await run(25);
    await press('Back to report');
    await page.getByRole('dialog', { name: 'NASA news' }).waitFor();
    await page.getByRole('button', { name: 'Send a signal to Voyager' }).click();
    await clock.waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await b.close();
}
