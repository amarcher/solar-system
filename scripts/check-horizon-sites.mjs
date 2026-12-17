import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
try {
  for (const [id, touch] of [
    ['europa', false],
    ['io', false],
    ['ganymede', true],
    ['callisto', true],
  ]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1024, height: 680 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await page.addInitScript((id) => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, s, eye) => {
          let globe, planet;
          s.traverse((m) => {
            if (m.geometry?.type !== 'SphereGeometry') return;
            if (m.userData.destination?.id === id) globe = m;
            if (m.userData.destination?.id === 'jupiter') planet = m;
          });
          if (!globe || !planet) return;
          const center = globe.getWorldPosition(eye.position.clone());
          const up = eye.position.clone().sub(center);
          window.range = up.length() / globe.geometry.parameters.radius;
          const ray = planet.getWorldPosition(center.clone()).sub(eye.position).normalize();
          window.altitude = (Math.asin(ray.dot(up.normalize())) * 180) / Math.PI;
        };
      });
    }, id);
    await page.goto(new URL('/planets/jupiter/moons/' + id + '?scene=orbit', base).href);
    await page.waitForFunction(() => window.range > 1.1);
    await page.waitForTimeout(1350);
    const field = page.getByRole('textbox', { name: 'Command' });
    const command = async (text) => {
      if (!(await field.isVisible())) {
        if (touch) {
          const mic = page.getByRole('button', { name: 'Voice or text command' });
          if (!(await mic.isVisible())) await page.touchscreen.tap(25, 785);
          await mic.tap();
        } else await page.keyboard.press('v');
      }
      await field.fill(text);
      if (touch) await page.getByRole('button', { name: 'Run command' }).tap();
      else await field.press('Enter');
    };
    await command('Find a spot with Jupiter on the horizon');
    await page
      .getByRole('button', { name: /^Land on/i })
      .first()
      .waitFor();
    await page.waitForTimeout(1400);
    await page.screenshot({ path: '/tmp/horizon-' + id + '-orbit.jpg' });
    await command('Can we see Jupiter from there?');
    const result = page.locator('.pilot form [role=status]');
    console.log(id, await result.textContent());
    assert.match(await result.textContent(), /Jupiter was crossing the horizon/);
    assert.ok(await page.evaluate(() => window.range > 1.1));
    await command('Which moons can I see from there?');
    assert.match(await result.textContent(), /three large neighbors/);
    await command('Land here');
    await page.waitForFunction(() => window.range < 1.02);
    await page.waitForTimeout(1750);
    if (!touch) await page.keyboard.press('c');
    await page.waitForTimeout(450);
    await page.screenshot({ path: '/tmp/horizon-' + id + '-surface.jpg', quality: 96 });
    if (!touch) await page.keyboard.press('c');
    const altitude = await page.evaluate(() => window.altitude);
    console.log(id, 'rendered center elevation', altitude);
    assert.ok(Math.abs(altitude) < 0.1);
    await command('Where is Jupiter?');
    assert.match(await result.textContent(), /Jupiter was crossing the horizon/);
    if (touch) await page.locator('.pilot form').getByRole('button', { name: 'Close', exact: true }).tap();
    else await page.keyboard.press('Escape');
    await page.evaluate(() => {
      document.activeElement?.blur();
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
    });
    const more = page.getByRole('button', { name: 'More', exact: true });
    if (!(await more.isVisible())) {
      if (touch) await page.touchscreen.tap(25, 785);
      else await page.keyboard.press('m');
    }
    const copy = page.getByRole('button', { name: 'Copy view link' });
    if (touch) {
      await more.tap();
      await copy.tap();
    } else {
      await more.click();
      await copy.click();
    }
    await page.waitForFunction(() => window.copied);
    const url = await page.evaluate(() => window.copied);
    assert.equal(new URL(url).pathname, '/planets/jupiter/moons/' + id);
    await page.goto(url);
    await page.waitForFunction(() => window.range < 1.02);
    await page.waitForTimeout(1650);
    const reopened = await page.evaluate(() => window.altitude);
    console.log(id, 'reopened', reopened, url);
    assert.ok(Math.abs(reopened) < 0.1);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
