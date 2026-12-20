import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1050, height: 700 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    page.setDefaultTimeout(12000);
    // Test the headset entry point on desktop without requesting a session.
    if (!touch)
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'xr', {
          value: { isSessionSupported: async (mode) => mode === 'immersive-vr' },
        });
      });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const tap = (el) => (touch ? el.tap() : el.click());
    const press = (name) => tap(button(name));
    const book = page.locator('dialog.logbook[open]');
    const entries = book.locator('article');
    const shot = async (id) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + id + touch + '.jpg', quality: 94 });
    };
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = (_, scene, eye) => {
            const land = scene.children.find((m) => m.material?.uniforms?.gridCenter);
            if (land)
              window.cameraState = [
                ...eye.position.toArray(),
                eye.rotation.x,
                eye.rotation.y,
                eye.fov,
                land.material.uniforms.seconds.value,
              ];
          };
      });
    });
    try {
      const chapter = '/planets/venus?descent=1&journey=impossible-worlds';
      const notes = button('About this stop · Sea level in the sky');
      await page.goto(chapter);
      await tap(notes);
      await press('Save chapter to journal');
      await button('Save on this device').waitFor();
      assert.equal(await entries.count(), 0);
      await press('Save on this device');
      await entries.first().waitFor();
      await shot('chapter');
      assert.equal(await entries.first().locator('a').first().getAttribute('href'), chapter);
      assert.equal(await entries.locator('a[href*="compose"]').count(), 0);
      await page.goto('/');
      await press('Explore scenes');
      await press('Expedition journal');
      await tap(entries.first().locator('a').first());
      await tap(notes);
      await press('Save chapter to journal');
      await book.getByText('Already saved here.').waitFor();
      await press('Remove Sea level in the sky');
      await press('Remove');
      await book.locator('.logbook__empty').waitFor();
      await page.goto('/planets/earth?pale=1&chapter=3');
      const clock = page.getByLabel('Journey through A Pale Blue Dot');
      await clock.waitFor();
      await press('About A Pale Blue Dot');
      await press('Save chapter to journal');
      await press('Save on this device');
      await entries.first().waitFor();
      await tap(entries.first().locator('a').first());
      await clock.waitFor();
      await page.waitForTimeout(600);
      assert.equal(await clock.inputValue(), '16');
      await press('About A Pale Blue Dot');
      await press('Save chapter to journal');
      await press('Remove Leaving home');
      await press('Remove');
      await book.locator('.logbook__empty').waitFor();
      await page.goto('/?story=cassini-glint');
      await press('Save story to journal');
      await button('Save on this device').waitFor();
      assert.equal(await entries.count(), 0);
      await page.keyboard.press('Escape');
      await book.waitFor({ state: 'hidden' });
      await press('Save story to journal');
      await button('Save on this device').waitFor();
      assert.equal(await entries.count(), 0);
      await press('Save on this device');
      await entries.first().waitFor();
      assert.equal(await entries.count(), 1);
      await press('Close journal');
      await page.goto('/?scene=kraken&private=excluded#private');
      await page.waitForFunction(() => window.cameraState?.length);
      await page.waitForTimeout(2200);
      await page.keyboard.press('Space');
      await page.waitForTimeout(550);
      if (!(await button('More').isVisible())) {
        if (touch) await page.touchscreen.tap(40, 120);
        else await page.keyboard.press('m');
      }
      await press('More');
      const before = await page.evaluate(() => window.cameraState);
      await press('Save view to journal');
      await button('Save on this device').waitFor();
      await shot('preview');
      await press('Save on this device');
      await entries.nth(1).waitFor();
      await press('Close journal');
      await page.goto('/');
      await press('Explore scenes');
      await press('Expedition journal');
      await entries.nth(1).waitFor();
      assert.equal(await page.evaluate(()=>performance.getEntriesByName('kraken-coast-ready').length),1);
      await shot('saved');
      const card = entries.first().locator('a').first();
      const href = await card.getAttribute('href');
      assert.ok(href.includes('viewpoint=') && !href.includes('private'));
      const preview = await card.locator('img').evaluate(async (i) => {
        await i.decode();
        const c = document.createElement('canvas'),
          ctx = c.getContext('2d');
        ctx.drawImage(i, 0, 0, 100, 100);
        return ctx.getImageData(0, 0, 100, 100).data.filter((v, i) => i % 4 === 1);
      });
      assert.ok(Math.max(...Object.values(preview)) > 65);
      if (!touch) {
        const room = await page
          .getByRole('link', { name: 'Open Kraken Mare in headset' })
          .getAttribute('href');
        const target = new URL(room, baseURL);
        assert.equal(target.pathname, '/ar');
        assert.deepEqual([...target.searchParams].sort(), [...new URL(href, baseURL).searchParams].sort());
        console.log('Room handoff', room);
      }
      await tap(card);
      await page.waitForURL(/scene=kraken/);
      await page.waitForFunction(() => window.cameraState?.length);
      await page.waitForTimeout(1100);
      const after = await page.evaluate(() => window.cameraState);
      console.log({ touch, before, after });
      assert.ok(after.every((v, i) => Math.abs(before[i] - v) < 0.001));
      await page.goto('/');
      await press('Explore scenes');
      await press('Expedition journal');
      await press('Remove Kraken Mare');
      await press('Cancel');
      await press('Remove Kraken Mare');
      await press('Remove');
      await entries.nth(1).waitFor({ state: 'detached' });
      await tap(entries.first().locator('a').first());
      await button('Save story to journal').waitFor();
      await press('Save story to journal');
      await book.getByText('Already saved here.').waitFor();
      assert.equal(await entries.count(), 1);
      await tap(book.locator('footer button').first());
      await press('Remove');
      await book.locator('.logbook__empty').waitFor();
      await press('Close journal');
      await page.evaluate(() =>
        Object.defineProperty(window, 'indexedDB', {
          get() {
            throw Error('blocked');
          },
        }),
      );
      await press('Save story to journal');
      await book.getByText(/Check local storage access/).waitFor();
      assert.deepEqual(errors, []);
      console.log('Journal round trip, removal and blocked storage passed', touch);
    } catch (e) {
      console.log(page.url(), errors, await book.allTextContents());
      await shot('error');
      throw e;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
