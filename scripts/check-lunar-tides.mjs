import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width: touch ? 390 : 1280, height: 800 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (/GL_INVALID|shader error/i.test(m.text())) errors.push(m.text());
    });
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value) => {
            window.copied = value;
          },
        },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, camera) => {
          const moon = scene.getObjectByName('Tide Moon');
          if (!moon) return;
          const point = (name) => {
            const obj = scene.getObjectByName(name);
            const pos = obj.getWorldPosition(obj.position.clone()).project(camera);
            return { x: ((1 + pos.x) * innerWidth) / 2, y: ((1 - pos.y) * innerHeight) / 2 };
          };
          window.shown = {
            distance: moon.position.x,
            moon: point('Tide Moon'),
            near: point('Season target 9'),
            earth: point('Tide Earth'),
            far: point('Season target 11'),
            length: scene.getObjectByName('Lunar tidal envelope').scale.x,
          };
        };
      });
    });
    const button = async (name) => {
      const el = page.getByRole('button', { name, exact: true });
      if (touch) await el.tap();
      else await el.click();
    };
    const select = async ({ x, y }) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const wait = async (percent) => {
      await page.waitForFunction(
        (p) => Math.abs(window.shown?.distance - (1.24 * p) / 100) < 0.0001,
        percent,
      );
      const shown = await page.evaluate(() => window.shown);
      assert.ok(Math.abs(shown.length - (1.006 + 0.043 * (100 / percent) ** 3)) < 0.0003);
      assert.equal(await page.getByRole('slider', { name: /Moon distance/ }).inputValue(), String(percent));
      return shown;
    };
    await page.goto('/planets/earth?seasons=1', { waitUntil: 'networkidle' });
    await button('Explore lunar tides');
    const start = await wait(100);
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + name + (touch ? '-phone' : '') + '.png' });
    };
    await page.waitForTimeout(850);
    await shot('mean');
    const { moon, near } = start;
    const session = await page.context().newCDPSession(page);
    const send = (type, p) => session.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    if (touch) await send('touchStart', moon);
    else {
      await page.mouse.move(moon.x, moon.y);
      await page.mouse.down();
    }
    for (let n = 1; n <= 32; n++) {
      const x = moon.x + ((near.x - moon.x) * n) / 30,
        y = moon.y + ((near.y - moon.y) * n) / 30;
      if (touch) await send('touchMove', { x, y });
      else await page.mouse.move(x, y);
      if (n === 15)
        assert.ok(
          Math.abs(Number(await page.getByRole('slider', { name: /Moon distance/ }).inputValue()) - 75) < 4,
        );
    }
    if (touch) await send('touchEnd');
    else await page.mouse.up();
    const close = await wait(50);
    await shot('half');
    await button('Copy view link');
    const link = await page.evaluate(() => window.copied);
    assert.ok(new URL(link).searchParams.get('moment').includes('earth,tide50'));
    await select(close.far);
    await wait(150);
    await select(close.earth);
    await wait(100);
    await select(moon);
    await wait(50);
    await button('About lunar tides');
    await page.getByText(/eightfold/).waitFor();
    await page.keyboard.press('Escape');
    await page.getByText(/eightfold/).waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Explore lunar tides' }).waitFor();
    await page.goto(link, { waitUntil: 'networkidle' });
    await wait(50);
    await button('Back to seasons');
    await page.getByRole('button', { name: 'Explore lunar tides' }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      touch ? 'Touch' : 'Mouse',
      'lunar drag, gradient, presets, notes, copy, replay and back passed',
    );
    await page.close();
  }
} finally {
  await browser.close();
}
