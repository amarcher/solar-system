import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mode of ['desktop', 'touch', 'reduced', 'missing']) {
    const touch = mode === 'touch';
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 1250, height: 750 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.setDefaultTimeout(15000);
    p.on('pageerror', (error) => errors.push(error.message));
    await p.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (mode === 'missing' && url.pathname.endsWith('grs-wfc3-2019.bin')) return route.abort();
      return route.continue();
    });
    await p.goto('/?scene=europa&compare=red-spot&wind=1');
    const layer = p.locator('.jupiter-photo__comparison canvas');
    const click = async (name) => {
      const button = p.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    if (mode === 'missing') {
      await p.getByText('Wind unavailable').waitFor();
      assert.equal(await layer.count(), 0);
    } else {
      await layer.waitFor();
      const sample = () =>
        layer.evaluate((c) => {
          const ctx = c.getContext('2d');
          const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
          let hash = 0;
          for (let i = 3; i < pixels.length; i += 4) hash = (Math.imul(hash, 31) + pixels[i]) | 0;
          return hash;
        });
      await p.waitForTimeout(400);
      const first = await sample();
      assert.notEqual(first, 0);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/wind-' + mode + '.jpg', quality: 96 });
      await p.waitForTimeout(300);
      if (mode === 'reduced') {
        assert.equal(await sample(), first);
      } else {
        assert.notEqual(await sample(), first);
        await click('Pause winds');
        await p.waitForTimeout(200);
        const pause = await sample();
        await p.waitForTimeout(400);
        assert.equal(await sample(), pause);
        await click('Resume winds');
        await p.waitForTimeout(350);
        assert.notEqual(await sample(), pause);
      }
    }
    await click('Hide winds');
    await layer.waitFor({ state: 'detached' });
    await p.waitForFunction(() => !new URL(location.href).searchParams.has('wind'));
    await click('Whole map');
    await p.waitForFunction(() => document.querySelector('.jupiter-photo img')?.naturalWidth === 3600);
    await click('Return to scene');
    await p.waitForFunction(() => !document.querySelector('.jupiter-photo'));
    assert.deepEqual(errors, []);
    console.log(mode, 'wind playback and return passed');
    await p.close();
  }
} finally {
  await browser.close();
}
