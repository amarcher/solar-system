// Real compass, shared clock and WebGL renderer. No fake time or scene actions.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1140, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(14000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|three\.|update depth/i.test(m.text()))
        errors.push(m.text().slice(0, 160));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    const press = (name, role = 'button') => {
      const item = page.getByRole(role, { name, exact: typeof name === 'string' });
      return touch ? item.tap() : item.click();
    };
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (url) => {
            window.copied = url;
          },
        },
      });
    });
    const pixels = () =>
      page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 150;
        const ctx = canvas.getContext('2d');
        await new Promise(requestAnimationFrame);
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 240, 150);
        return [...ctx.getImageData(0, 0, 240, 150).data].filter((_, i) => i % 4 === 0);
      });
    await page.goto(base.href);
    await press('Time controls');
    await press('Paused', 'radio');
    await page.locator('#time-controls-date').fill('2031-02-03');
    const canvas = await page.locator('[data-solar-canvas] canvas').elementHandle();
    await press('Explore scenes');
    await press(/Eclipse from the Moon/, 'link');
    const range = page.getByRole('slider', { name: 'Eclipse time' });
    await range.waitFor();
    assert.equal(new URL(page.url()).searchParams.get('scene'), 'eclipse');
    if (touch) {
      assert.equal(await range.inputValue(), '0');
      await press('Play');
    }
    await page.waitForFunction(() => Number(document.querySelector('.tycho-eclipse input')?.value) > 3);
    await press('Pause');
    await range.focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < 5; i++) await page.keyboard.press('PageUp');
    // The replay now continues beyond final penumbral exit. Keep the
    // original 06:50 UTC sample used in the round-trip image comparison.
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
    assert.match(await range.getAttribute('aria-valuetext'), /Totality/);
    await page.waitForTimeout(500);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/lunar-entry-' + touch + '.jpg' });
    const about = /^About this eclipse/;
    await press(about);
    const reading = page.getByRole('complementary', { name: 'Tycho eclipse details' });
    assert.match(await reading.innerText(), /Totality.*14 March 2025/);
    await press('Telephoto');
    assert.match(await reading.innerText(), /Central peak slope/);
    await press('Telescope');
    assert.match(await reading.innerText(), /Crater floor/);
    await reading.locator('summary').click();
    assert.match(await reading.innerText(), /height samples are 2 m apart/);
    assert.equal(await reading.locator('a').count(), 3);
    if (touch) await press(about);
    else await page.keyboard.press('Escape');
    await reading.waitFor({ state: 'hidden' });
    assert.equal(await range.inputValue(), '180');
    if (!touch) {
      await page.mouse.move(500, 290);
      await page.mouse.down();
      await page.mouse.move(518, 299, { steps: 6 });
      await page.mouse.up();
      await page.mouse.wheel(0, 135);
      await page.waitForTimeout(350);
      if (!(await range.isVisible())) await page.keyboard.press('m');
    }
    await page.waitForTimeout(1700);
    const before = await pixels();
    await press('Copy view link');
    const shared = await page.evaluate(() => window.copied);
    assert.equal(new URL(shared).searchParams.get('scene'), 'eclipse');
    await press('Panoramic');
    await press('Back');
    await press('Time controls');
    assert.equal(await page.locator('#time-controls-date').inputValue(), '2031-02-03');
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    await page.goForward();
    await range.waitFor();
    await page.goBack();
    await page.locator('.overview').waitFor();
    assert.ok(await canvas.evaluate((c) => c.isConnected));
    await press('Change view');
    await press('Explore', 'radio');
    await press('Explore scenes');
    await press(/Eclipse from the Moon/, 'link');
    await range.waitFor();
    await press('Back');
    await page.locator('.overview').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Time controls' }).count(), 0);
    await page.route('**/terrain/tycho.bin', (r) => r.abort(), { times: 1 });
    await page.goto(new URL('/?scene=eclipse', base).href);
    await page.getByText('Tycho unavailable').waitFor();
    await press('Back');
    await page.locator('.overview').waitFor();
    await page.goto(new URL('/?scene=eclipse', base).href);
    await range.waitFor();
    await press('Back');
    await page.locator('.overview').waitFor();
    assert.equal(new URL(page.url()).searchParams.has('scene'), false);
    await page.goto(shared);
    await range.waitFor();
    await page.waitForTimeout(1700);
    assert.equal(await range.inputValue(), '180');
    assert.equal(await page.getByRole('button', { name: 'Telescope' }).getAttribute('aria-pressed'), 'true');
    const after = await pixels();
    const delta = after.reduce((sum, n, i) => sum + Math.abs(n - before[i]), 0) / after.length;
    console.log(shared, 'mean red-channel error', delta, 'peak', Math.max(...after));
    assert.ok(Math.max(...after) > 50 && delta < 1);
    await press('Play');
    await press('Copy view link');
    await page.waitForFunction(
      () => Number(document.querySelector('[aria-label="Eclipse time"]')?.value) > 185,
    );
    await press('Pause');
    const moving = await page.evaluate(() => window.copied);
    assert.notEqual(moving, shared);
    await page.goto(moving);
    await range.waitFor();
    await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw Error('denied');
      };
    });
    await press('Copy view link');
    const link = page.getByRole('textbox', { name: 'View link' });
    assert.equal(await link.inputValue(), moving);
    assert.ok(
      await link.evaluate(
        (el) =>
          el.selectionStart === 0 &&
          el.selectionEnd === el.value.length &&
          el.getBoundingClientRect().left >= 0 &&
          el.getBoundingClientRect().right <= window.innerWidth,
      ),
    );
    await press('Back');
    await page.locator('.overview').waitFor();
    assert.equal(new URL(page.url()).searchParams.has('viewpoint'), false);
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch and reduced motion passed' : 'Desktop passed');
    await page.close();
  }
} finally {
  await browser.close();
}
