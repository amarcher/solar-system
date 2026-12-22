import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const context = await browser.newContext({
      baseURL,
      viewport: touch ? { width: 375, height: 667 } : { width: 1120, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    await context.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await context.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (url) => (window.copied = url) },
      }),
    );
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    const cursor = p.getByRole('slider', { name: 'Double eclipse time' });
    await p.goto('/planets/jupiter');
    await button('Time controls').waitFor();
    await p.waitForTimeout(1400);
    await press('Time controls');
    await button('Play Jupiter’s double eclipse').waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/eclipse-choice' + touch + '.png' });
    await press('Play Jupiter’s double eclipse');
    await cursor.waitFor();
    if (!touch) {
      await button('Pause double eclipse').waitFor();
      await p.waitForTimeout(800);
      await press('Pause with both moons in shadow');
    }
    await button('Play double eclipse').waitFor();
    const both = await cursor.getAttribute('aria-valuetext');
    assert.match(both, /Io and Europa in shadow/);
    const held = await cursor.inputValue();
    await p.waitForTimeout(1100);
    assert.equal(await cursor.inputValue(), held);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/eclipse-both' + touch + '.png' });
    await press('Copy double eclipse');
    const url = new URL(await p.evaluate(() => window.copied));
    console.log(touch, url.href, both);
    assert.equal(url.searchParams.get('shadowPair'), 'io-europa');
    const stamp = +url.searchParams.get('instant');
    assert.ok(stamp > Date.parse('2027-07-14T21:31Z') && stamp < Date.parse('2027-07-14T21:59Z'));
    await p.goto(url.href);
    await button('Play double eclipse').waitFor();
    assert.equal(await cursor.inputValue(), held);
    assert.equal(await cursor.getAttribute('aria-valuetext'), both);
    const track = await cursor.boundingBox();
    for (const [fraction, match] of [
      [0.28, /Europa in shadow/],
      [0.74, /Io in shadow/],
      [0.94, /Both sunlit/],
    ]) {
      const x = track.x + track.width * fraction,
        y = track.y + track.height / 2;
      if (touch) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      await p.waitForTimeout(220);
      assert.match(await cursor.getAttribute('aria-valuetext'), match);
    }
    await press('Play double eclipse');
    await button('Replay double eclipse').waitFor();
    assert.match(await cursor.getAttribute('aria-valuetext'), /00:30 UTC.*Both sunlit/);
    await press('Restart double eclipse');
    await button('Pause double eclipse').waitFor();
    await p.waitForTimeout(550);
    assert.ok(+(await cursor.inputValue()) < 150);
    await press('Restore time');
    await cursor.waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser.close();
}
