import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.argv[2] ?? 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [390, 844],
    [1100, 720],
    [844, 390],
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
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(6500);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    const press = async (name) => {
      const button = page.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/dock-' + width + name + '.jpg', quality: 96 });
    };
    await page.goto('/planets/saturn');
    await page.waitForLoadState('networkidle');
    const canvas = await page.locator('[data-solar-canvas] canvas').first().elementHandle();
    assert.equal(await page.locator('.detail,.time-controls,.mode-toggle').count(), 0);
    if (!touch) await page.waitForTimeout(2100);
    await shot('awake');
    await press('About Saturn');
    await page.getByRole('dialog', { name: 'Details for Saturn' }).waitFor();
    await page.waitForTimeout(700);
    await shot('facts');
    await page.keyboard.press('Escape');
    await page.locator('.detail').waitFor({ state: 'detached' });
    assert.equal(new URL(page.url()).pathname, '/planets/saturn');
    if (!touch)
      assert.equal(
        await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'About Saturn',
      );
    await press('About Saturn');
    await page.locator('.detail__moon-item').filter({ hasText: 'Titan' }).click();
    await page.waitForURL('**/moons/titan');
    await press('About Titan');
    await page.getByRole('dialog', { name: 'Details for Titan' }).waitFor();
    await shot('moonfacts');
    await press('Close');
    await press('Time controls');
    await page.getByRole('radio', { name: 'Paused' }).click();
    await page.keyboard.press('Escape');
    assert.equal(new URL(page.url()).pathname, '/planets/saturn/moons/titan');
    await press('Explore scenes at Titan');
    await page.getByRole('button', { name: 'Kraken Mare' }).waitFor();
    await press('Close scenes');
    await page.keyboard.press('Escape');
    await page.waitForURL('**/planets/saturn');
    if (!touch) await page.mouse.move(390, 120);
    await page.waitForSelector('.overview[data-idle]', { state: 'attached' });
    await page.waitForTimeout(400);
    await shot('idle');
    for (const sel of ['.overview__world', '.overview__strip button', '.app__credits-link']) {
      assert.equal(
        await page
          .locator(sel)
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
        '0',
        sel,
      );
    }
    if (touch) await page.touchscreen.tap(40, 100);
    else await page.mouse.move(85, 91);
    await press('Go back');
    await page.waitForURL(new URL('/', baseURL).href);
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    assert.deepEqual(errors, []);
    console.log(width, 'facts, moon, time, scenes, idle, wake, back passed');
    if (!touch) {
      await page.goto('/planets/earth');
      await press('Explore scenes at Earth');
      await press('Earth’s companion');
      await page.waitForURL('**/companions/kamo-oalewa');
      await page.goBack();
      await page.waitForURL('**/planets/earth');
      await press('More controls');
      await press('Explore scenes');
      await page.locator('dialog.scene-picker[open]').waitFor();
      assert.deepEqual(errors, []);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
