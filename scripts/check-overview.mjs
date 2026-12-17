import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : process.platform === 'darwin'
      ? ['--use-angle=metal']
      : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 360, height: 780 } : { width: 1160, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 30000 : 8000);
    if (process.env.SOFTWARE_RENDERING)
      await page.addInitScript(() => localStorage.setItem('graphics-quality', 'smooth'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    const press = async (name, role = 'button') => {
      const target = page.getByRole(role, { name, exact: true });
      if (touch) await target.tap();
      else await target.click();
    };
    const idle = async () => {
      await page.locator('.overview[data-idle]').waitFor({ state: 'attached' });
      await page.waitForFunction(
        () =>
          document.querySelector('.overview[data-idle]') &&
          [
            ...document.querySelectorAll('.overview button.app__toolbar-btn,.scene-label,.app__credits-link'),
          ].every(
            (el) => getComputedStyle(el).opacity === '0' && getComputedStyle(el).pointerEvents === 'none',
          ),
      );
    };
    const awake = () => page.waitForFunction(() => document.querySelector('.overview:not([data-idle])'));
    const sky = () => (touch ? page.touchscreen.tap(80, 100) : page.mouse.click(80, 100));
    await page.goto(base.href);
    await awake();
    const canvas = await page.locator('[data-solar-canvas] canvas').elementHandle();
    await idle();
    if (touch) await sky();
    else await page.keyboard.press('Tab');
    await awake();
    await press('Time controls');
    await press('Paused', 'radio');
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.time-controls').count(), 0);
    await press('More controls');
    await press('Cinema mode');
    await idle();
    await page.mouse.move(77, 99);
    assert.ok(await page.locator('.overview[data-idle]').count());
    await sky();
    await awake();
    await press('Change view');
    await press('Explore', 'radio');
    await page.locator('.overview').waitFor();
    assert.equal(await page.locator('.time-controls,.mode-toggle').count(), 0);
    await press('Change view');
    await press('Orrery', 'radio');
    await press('Explore scenes');
    await press('Tour with Stella');
    await page.locator('.stella-tour').waitFor();
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch passed' : 'Keyboard and mouse passed');
    await page.close();
  }
} finally {
  await browser.close();
}
