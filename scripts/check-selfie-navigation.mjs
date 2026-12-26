import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] || 'http://localhost:4402';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1120, height: 690 };
    const page = await browser.newPage({
      baseURL, viewport, hasTouch: touch, isMobile: touch,
      recordVideo: process.env.VIDEO ? { dir: process.env.VIDEO, size: viewport } : undefined,
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    page.setDefaultTimeout(9000);
    const press = name => {
      const el = page.getByRole('button', { name, exact: true });
      return touch ? el.tap() : el.click();
    };
    const mode = touch ? 'phone' : 'desktop';
    async function shot(id) {
      await page.waitForTimeout(800);
      if (process.env.SHOTS) await page.screenshot({ path: '/tmp/selfie-' + mode + '-' + id + '.png' });
    }
    await page.goto('/?story=curiosity-selfie');
    const open = 'Open Curiosity’s selfie';
    await page.getByRole('button', { name: open }).waitFor();
    await shot('report');
    const requested = () => page.evaluate(() => performance.getEntriesByType('resource')
      .some(e => e.name.endsWith('/curiosity-selfie.jpg')));
    assert.equal(await requested(), false);
    await press(open);
    const image = page.locator('.odyssey__plate img');
    await image.evaluate(img => img.decode());
    await shot('full');
    assert.equal(await image.evaluate(img => img.naturalHeight), 2048);
    const full = await image.boundingBox();
    await press('Camera mast');
    await shot('mast');
    const mast = await image.boundingBox();
    assert.ok(mast.width > full.width * 2);
    await press('Next detail');
    await shot('wheel');
    const wheel = await image.boundingBox();
    assert.ok(wheel.y < mast.y - viewport.height * .5);
    await press('Open Curiosity panorama');
    await page.locator('.curiosity__image').waitFor();
    await shot('panorama');
    await press('Back to selfie');
    await image.evaluate(img => img.decode());
    await shot('restored');
    assert.deepEqual(await image.boundingBox(), wheel);
    await press('Full image');
    await shot('reset');
    await press('Back to story');
    await page.getByRole('button', { name: open }).waitFor();
    assert.deepEqual(errors, []);
    console.log(mode, 'selfie, camera mast, wheel, panorama, same crop and story passed');
    await page.close();
    if (process.env.VIDEO) await page.video().saveAs(process.env.VIDEO + '/' + mode + '.webm');
  }
  // Use a separate context so a previous successful image cannot mask a failed request.
  const offline = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  offline.setDefaultTimeout(9000);
  await offline.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin !== baseURL || url.pathname.endsWith('/curiosity-selfie.jpg')
      ? route.abort() : route.continue();
  });
  await offline.goto('/?story=curiosity-selfie');
  const open = offline.getByRole('button', { name: 'Open Curiosity’s selfie' });
  await open.click();
  await offline.getByText('Image unavailable', { exact: true }).waitFor();
  await offline.getByRole('button', { name: 'Back to story' }).click();
  await open.waitFor();
  console.log('Missing photo returns to the story');
} finally {
  await browser.close();
}
