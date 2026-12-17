import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      permissions: ['geolocation'],
      geolocation: { latitude: 40.73, longitude: -73.95 },
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.clock.setFixedTime(new Date('2026-12-17T05:30:00Z'));
    const press = (target) => (touch ? target.tap() : target.click());
    const button = (name) => page.getByRole('button', { name });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/sky-trip-' + name + touch + '.jpg', quality: 94 });
    };
    try {
      await page.goto('/planets/earth', { waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      await press(button(/Greenwich/));
      await press(button('Use my location'));
      await press(button(/40.7N/));
      const finder = page.getByRole('navigation', { name: 'In the sky now' });
      const find = finder
        .getByRole('button', { name: /^Find (Jupiter|Saturn|Venus|Mars|Mercury|Neptune|Uranus),/ })
        .first();
      const name = (await find.getAttribute('aria-label')).split(',')[0].slice(5);
      await press(find);
      const launch = button('Fly to ' + name + ' in the Orrery');
      await launch.waitFor();
      await page.waitForTimeout(1300);
      await shot('up');
      const clock = page.locator('.time-controls__display');
      const before = await clock.innerText();
      await press(launch);
      await page.waitForURL('**/planets/' + name.toLowerCase());
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      await page.waitForTimeout(1600);
      await shot('space');
      if (touch) await page.goBack();
      else await press(button('Go back'));
      await launch.waitFor();
      await button(/40.7N/).waitFor();
      assert.equal(await clock.innerText(), before);
      await page.waitForTimeout(1300);
      await shot('return');
      const marker = await button('Explore ' + name).boundingBox();
      const { width, height } = page.viewportSize();
      assert.ok(
        marker &&
          Math.abs(marker.x + marker.width / 2 - width / 2) < 10 &&
          Math.abs(marker.y + marker.height / 2 - height / 2) < 10,
        'Lost target after return',
      );
      await page.goForward();
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      await page.goBack();
      await launch.waitFor();
      await page.goBack();
      await page.locator('[data-world="earth"]').waitFor();
      await page.clock.setFixedTime(new Date('2026-12-17T13:00:00Z'));
      await page.reload({ waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      const dusk = button('Jump to the next dark sky');
      await press(dusk);
      await dusk.waitFor({ state: 'hidden' });
      await page.waitForTimeout(1200);
      await shot('dusk');
      assert.match(await clock.innerText(), /17:18 UTC/);
      if (!touch) await page.mouse.move(180, 350);
      await page.locator('.app[data-sky-idle]').waitFor();
      await clock.waitFor({ state: 'hidden' });
      await shot('idle');
      assert.equal(await page.locator('.observer-picker').isVisible(), false);
      assert.equal(await page.locator('.sky-marker').count(), 0);
      if (touch) await page.touchscreen.tap(40, 440);
      else await page.mouse.move(220, 350);
      await clock.waitFor();
      await page.keyboard.press('Tab');
      await page.waitForTimeout(4200);
      assert.ok(await clock.isVisible(), 'lost controls with keyboard focus');
      assert.deepEqual(errors, []);
      console.log({ touch, name, before });
    } catch (e) {
      console.error(errors, page.url(), await page.locator('body').innerText());
      await shot('failure');
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
