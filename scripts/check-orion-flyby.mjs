import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = new URL(process.argv[2] ?? 'http://localhost:4386').origin;
const browser = await chromium.launch({ channel: 'chrome' });
const shots = process.env.SHOTS;
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const page = await browser.newPage({
      baseURL,
      viewport,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      recordVideo: shots && !touch ? { dir: shots, size: viewport } : undefined,
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|react/i.test(m.text())) errors.push(m.text().slice(0, 160));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    const time = page.getByRole('slider', { name: 'Flyby time' });
    const seconds = async () => Number(await time.inputValue());
    const capture = async (name) => {
      await page.waitForTimeout(500);
      if (shots) await page.screenshot({ path: shots + '/' + (touch ? 'touch-' : '') + name + '.png' });
    };
    await page.goto(touch ? '/?observation=earthset' : '/?observation=orion-flyby');
    if (touch) await press('Replay Earthset');
    await time.waitFor();
    if (touch) {
      await page.waitForTimeout(800);
      assert.equal(await seconds(), 0);
    } else if (shots) {
      await button('Replay').waitFor({ timeout: 115000 });
      assert.equal(await seconds(), 5400);
      await press('Replay');
      await button('Pause').waitFor();
    }
    if (!touch) {
      await page.waitForFunction(() => document.querySelector('.flyby input').valueAsNumber > 30);
      await press('Pause');
      // The dialog publishes the clock and button state together every 80 ms.
      await button('Play').waitFor();
      const at = await seconds();
      await page.waitForTimeout(300);
      assert.equal(await seconds(), at);
    }
    await press('Earthset');
    await capture('setting');
    assert.match(await time.getAttribute('aria-valuetext'), /^22:41/);
    await time.fill('1860');
    await capture('hidden');
    await press('Earthrise');
    await capture('rising');
    assert.match(await time.getAttribute('aria-valuetext'), /^23:22/);
    await press('Play');
    await page.waitForFunction(() => document.querySelector('.flyby input').valueAsNumber > 3210);
    await press('About the flyby');
    await page.locator('.flyby aside a[href*="horizons"]').waitFor();
    await press('About the flyby');
    await press('Back to photo');
    await button('Replay Earthset').waitFor();
    await capture('original');
    await press('Back to story');
    await button('Explore Earthset').waitFor();
    await press('Close news');
    await page.waitForFunction(() => !location.search);
    assert.deepEqual(errors, []);
    console.log(
      touch ? 'Touch and reduced motion' : 'Desktop playback',
      'crossings, scrub, credits, photo and exit passed',
    );
    await page.close();
  }
} finally {
  await browser.close();
}
