import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: phone ? { width: 390, height: 844 } : { width: 1120, height: 700 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(10500);
    const errors = [],
      tiles = new Set();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== baseURL) return r.abort();
      if (u.pathname.startsWith('/scenes/perseverance/')) tiles.add(u.pathname);
      return r.continue();
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => (phone ? button(name).tap() : button(name).click());
    const settle = async () => {
      const images = p.locator('.curiosity__image img');
      await images.first().waitFor();
      await images.evaluateAll((list) => Promise.all(list.map((img) => img.decode())));
    };
    await p.goto('/planets/mars', { waitUntil: 'networkidle' });
    if (phone) await p.touchscreen.tap(24, 125);
    else await p.mouse.move(252, 120);
    await press('Explore scenes at Mars');
    assert.equal(tiles.size, 0);
    await press('Perseverance’s panorama');
    await settle();
    const initial = tiles.size;
    assert.ok(initial > 1 && initial < 18);
    await p.screenshot({ path: '/tmp/jezero-open' + phone + '.jpg', quality: 95 });
    await press('Find wheel tracks');
    await p.waitForFunction(() => document.querySelector('.curiosity').dataset.zoom === '1.75');
    await settle();
    await p.mouse.move(212, 222);
    await p.waitForTimeout(2970);
    await p.screenshot({ path: '/tmp/jezero-tracks' + phone + '.jpg', quality: 96 });
    if (phone) await p.touchscreen.tap(185, 278);
    else await p.mouse.move(190, 204);
    await press('About this panorama');
    assert.match(await p.locator('#mars-credit').innerText(), /PIA26835/);
    await p.keyboard.press('Escape');
    await press('Back to story');
    await press('Open Curiosity panorama');
    await settle();
    await press('Back to story');
    await press('Open Perseverance panorama');
    await settle();
    assert.deepEqual(errors, []);
    console.log({ phone, initial, total: tiles.size });
    await p.close();
  }
} finally {
  await browser.close();
}
