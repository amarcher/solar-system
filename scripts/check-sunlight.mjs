// Sample the painted front of the light pulse, then travel by selecting planets.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1240, height: 820 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    page.setDefaultTimeout(12000);
    await page.goto('/planets/neptune?stop=home-neptune&journey=long-way-home', { waitUntil: 'networkidle' });
    const press = async (name) => {
      const b = page.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    const start = 'Send a flash from the Sun';
    const strip = page.locator('.journey-light canvas');
    assert.equal(await strip.count(), 0);
    await press(start);
    const times = await strip.evaluate(async (canvas) => {
      const ctx = canvas.getContext('2d');
      const start = performance.now();
      const times = [];
      for (const x of [77, 211, 349, 655, 999]) {
        do {
          await new Promise(requestAnimationFrame);
          if (performance.now() - start > 29000) throw Error('Flash never reached ' + x);
        } while (ctx.getImageData(x, 122, 1, 1).data[0] < 225);
        times.push((performance.now() - start) / 1000);
      }
      return times;
    });
    console.log({ touch, times });
    for (const [i, t] of times.entries())
      assert(Math.abs(t - (touch ? 0 : [0.83, 4.33, 7.93, 15.96, 25][i])) < 0.65);
    if (touch) {
      await press('Close light comparison');
      assert.equal(await strip.count(), 0);
      await press(start);
    } else await press('Replay the flash');
    if (!touch)
      await page.waitForFunction(
        () =>
          document.querySelector('.journey-light canvas').getContext('2d').getImageData(655, 122, 1, 1)
            .data[0] < 200,
      );
    await press('Visit Saturn');
    await page.locator('.journey[data-scene="home-saturn"]').waitFor();
    assert.equal(await strip.count(), 0);
    await press(start);
    await press('Hide the flash');
    assert.equal(await strip.count(), 0);
    await press(start);
    await press('Visit Earth');
    await page.locator('.journey[data-scene="home-earth"]').waitFor();
    await press('Next stop');
    await page.locator('.journey[data-scene="home-sky"]').waitFor();
    assert.equal(await strip.count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
