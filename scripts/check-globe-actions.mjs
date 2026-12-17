import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.argv[2] ?? 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height, world, path, feature, id] of [
    [390, 844, 'Jupiter', 'jupiter', 'Moon resonance', 'resonance'],
    [1100, 720, 'Titan', 'saturn/moons/titan', 'Kraken Mare', 'kraken'],
    [844, 390, 'Io', 'jupiter/moons/io', 'Io’s tides', 'io-flex'],
    [1120, 760, 'Saturn', 'saturn', 'Titan’s dunes', 'titan'],
  ]) {
    const touch = width < 900;
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const press = async (name) => {
      const el = page.getByRole('button', { name, exact: true });
      if (touch) await el.tap();
      else await el.click();
    };
    const target = '/planets/' + path;
    await page.goto(target);
    if (world === 'Io' || world === 'Saturn') {
      await press('Change view');
      await page.getByRole('radio', { name: 'Explore', exact: true }).click();
    }
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(touch ? 500 : 2600);
    const canvas = await page.locator('[data-solar-canvas] canvas').first().elementHandle();
    const menu = page.getByRole('dialog', { name: world + ' scenes' });
    const x = width / 2,
      y = height / 2;
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      const fingers = (type, dx, count = 1) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd'
              ? []
              : Array.from({ length: count }, (_, i) => ({ x: x + (i ? -dx : dx), y, id: i + 1 })),
        });
      for (const n of [1, 2]) {
        await fingers('touchStart', 10, n);
        for (const a of [20, 45, 52, 36, 22, 10]) await fingers('touchMove', a, n);
        await fingers('touchEnd', 0, n);
      }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 70, y, { steps: 10 });
      await page.mouse.move(x, y, { steps: 10 });
      await page.mouse.up();
    }
    await page.waitForTimeout(400);
    assert.equal(await menu.count(), 0, 'drag or pinch opened the choices');
    assert.equal(new URL(page.url()).pathname, target);
    if (world === 'Jupiter') await page.locator('.overview[data-idle]').waitFor({ state: 'attached' });
    await tap(x, y);
    await menu.waitFor();
    await page.waitForTimeout(450);
    assert.equal(new URL(page.url()).pathname, target);
    assert.equal(await page.locator('.pilot').count(), 0);
    const rect = await menu.boundingBox();
    assert.ok(rect.x > x || rect.y > y, 'globe centre covered');
    assert.ok(await menu.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'horizontal overflow');
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/choices-' + world + '.jpg', quality: 96 });
    await press('About ' + world);
    await page.getByRole('dialog', { name: 'Details for ' + world }).waitFor();
    await page.keyboard.press('Escape');
    await tap(x, y);
    await menu.waitFor();
    await tap(70, 65);
    await menu.waitFor({ state: 'hidden' });
    await tap(x, y);
    await menu.waitFor();
    await press(feature);
    await page.waitForURL((url) => url.searchParams.get('scene') === id);
    await page.locator('.pilot').waitFor({ state: 'attached' });
    await page.goBack();
    await page.waitForURL((url) => !url.searchParams.has('scene') && url.pathname === target);
    await page.getByRole('button', { name: 'Explore scenes at ' + world }).waitFor();
    assert.equal(await menu.count(), 0);
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    assert.deepEqual(errors, []);
    console.log(world, 'drag, direct tap, facts, dismissal,', feature, 'and return passed');
    await page.close();
  }
} finally {
  await browser.close();
}
