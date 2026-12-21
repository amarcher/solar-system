// Use a production build so Vite's module and CSS preloads run independently.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const cases = ['gallery', 'direct', 'stylesheet', 'slow', 'cancel'];
  for (const scenario of process.argv.includes('--smoke') ? cases.slice(0, 1) : cases) {
    const mobile = scenario === 'direct' || scenario === 'cancel';
    const page = await browser.newPage({
      baseURL,
      serviceWorkers: 'block',
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 980, height: 600 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 45000 : 12000);
    const gate = Promise.withResolvers();
    let block = true;
    const hanging = scenario === 'slow' || scenario === 'cancel';
    const extension = scenario === 'stylesheet' ? '.css' : '.js';
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(baseURL).origin) return route.abort();
      if (block && url.pathname.includes('/PilotScene-') && url.pathname.endsWith(extension)) {
        if (!hanging) return route.abort();
        await gate.promise;
      }
      return route.continue();
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (loc) => (mobile ? loc.tap() : loc.click());
    const open = async () => {
      await page.locator('.overview').waitFor({ state: 'attached' });
      // Software rendering can outlast the dock's idle timer on return.
      if (mobile) {
        if (await page.locator('.overview[data-idle]').count()) await page.touchscreen.tap(80, 100);
        await press(button('Explore scenes'));
      } else {
        await page.keyboard.press('Tab');
        await button('Explore scenes').press('Enter');
      }
      await press(page.locator('.scene-picker [data-scene-id="kraken"]'));
    };
    const gallery = scenario === 'gallery' || scenario === 'cancel';
    const target = '/?scene=kraken';
    await page.goto(gallery ? '/' : target, { waitUntil: 'domcontentloaded' });
    const canvas = await page.locator('[data-solar-canvas] canvas').first().elementHandle();
    if (gallery) await open();
    const dialog = page.locator('.app__flight-recovery[open]');
    if (hanging) {
      await page.waitForTimeout(500);
      assert.equal(await dialog.count(), 0);
    }
    await dialog.getByRole(hanging ? 'status' : 'alert').waitFor();
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + scenario + '.png' });
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    assert.equal(await page.locator('[data-solar-canvas] > [data-titan-entry="kraken"]').count(), 1);
    if (gallery) {
      if (mobile) await press(dialog.getByRole('button', { name: 'Back' }));
      else await page.keyboard.press('Escape');
      await page.waitForURL(new URL('/', baseURL).href);
      await button('Explore scenes').waitFor();
      gate.resolve();
      await page.waitForTimeout(850);
      assert.ok(await canvas.evaluate((el) => el.isConnected));
      assert.equal(await page.locator('.pilot, .app__flight-recovery[open]').count(), 0);
      if (scenario === 'gallery') {
        await open();
        await dialog.getByRole('alert').waitFor();
      }
    }
    if (scenario !== 'cancel') {
      block = false;
      if (hanging) gate.resolve();
      else {
        const loaded = page.waitForEvent('domcontentloaded');
        await press(dialog.getByRole('button', { name: 'Reload flight' }));
        await loaded;
      }
      await page.locator('.pilot').waitFor({ state: 'attached' });
      await page.locator('[data-solar-canvas] > [data-titan-entry]').waitFor({ state: 'detached' });
      assert.equal(new URL(page.url()).searchParams.get('scene'), 'kraken');
      assert.equal(await dialog.count(), 0);
      await page.waitForTimeout(600);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + scenario + '-ready.png' });
    }
    assert.deepEqual(errors, []);
    console.log(scenario, 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
