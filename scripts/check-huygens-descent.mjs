import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL ?? 'http://localhost:4331');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 1240, height: 790 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.setDefaultTimeout(7500);
    p.on('pageerror', (e) => errors.push(e.message));
    const load = Promise.withResolvers();
    await p.route('**/*', async (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== base.origin) return r.abort();
      if (url.pathname.endsWith('PIA06439.jpg')) {
        await load.promise;
      }
      return r.continue();
    });
    const dialog = p.locator('dialog.dragonfly-map');
    const press = async (name) => {
      const button = dialog.getByRole('button', { name, exact: true });
      const options = name === 'Inspect terrain' ? { position: { x: 115, y: 115 } } : {};
      if (touch) await button.tap(options);
      else await button.click(options);
    };
    async function photo(id, shot) {
      const image = dialog.locator('img[src$="' + id + '.jpg"]');
      await image.evaluate((img) => img.decode());
      await p.waitForTimeout(550);
      assert.match(await dialog.locator('footer a').innerText(), new RegExp(id));
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= innerWidth + 1 && el.scrollHeight <= innerHeight + 1),
      );
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/huygens-' + shot + (touch ? '-phone' : '') + '.png' });
    }
    await p.goto('/?observation=huygens-descent');
    await photo('PIA06438', 'high');
    await press('Inspect terrain');
    await press('Zoom out');
    const delayed = p.waitForRequest('**/PIA06439.jpg');
    await press('Select descent circle');
    await delayed;
    await p.waitForTimeout(650);
    assert.equal(await dialog.locator('img[src$="PIA06438.jpg"]').isVisible(), true);
    load.resolve();
    await photo('PIA06439', 'low');
    await press('Back to upper mosaic');
    await press('Follow Huygens lower');
    await press('Select touchdown X');
    await photo('PIA07232', 'surface');
    await press('Compare pebbles');
    await press('Hide models');
    await press('Back to descent mosaic');
    await press('Back to upper mosaic');
    await press('Close image');
    await dialog.waitFor({ state: 'detached' });
    assert.ok(!new URL(p.url()).searchParams.has('observation'));
    assert.deepEqual(errors, []);
    await p.close();
    console.log(touch ? 'Touch' : 'Desktop', 'mosaics, delayed decode, touchdown, pebbles and return passed');
  }
} finally {
  await browser.close();
}
