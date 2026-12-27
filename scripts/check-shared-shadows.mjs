import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL ?? 'http://localhost:4396';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  let link = '/?sky=twins&at=2026-12-19T00:19Z';
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      recordVideo:
        process.env.FILM && !phone
          ? { dir: process.env.SHOTS, size: { width: 1186, height: 882 } }
          : undefined,
      viewport: phone ? { width: 390, height: 844 } : { width: 1186, height: 882 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(9500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript((phone) => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, scene, camera) => {
            if (camera.isPerspectiveCamera && scene.getObjectByName('Telescope jupiter'))
              window.camera = camera;
          };
      });
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          async writeText(href) {
            if (phone) throw Error('Denied');
            window.copied = href;
          },
        },
      });
    }, phone);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (name) => (phone ? button(name).tap() : button(name).click());
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + phone + '.png' });
    };
    try {
      await page.goto(link + '&utm_source=class', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.camera?.zoom > 500);
      await page.waitForTimeout(1200);
      await shot('held');
      if (process.env.FILM && !phone) {
        await press('Play shadow crossing');
        await button('Pause shadow crossing').waitFor();
        await button('Play shadow crossing').waitFor({ timeout: 16000 });
        await press('Find in sky');
        await press('Pause on both shadows');
      }
      assert.equal(new URL(page.url()).searchParams.get('sky'), 'twins');
      await press('Time controls');
      assert.match(await page.locator('.time-controls__display').innerText(), /00:19 UTC/);
      assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
      await press('Find in sky');
      await button('Copy two-shadow link').scrollIntoViewIfNeeded();
      await shot('finder');
      await press('Copy two-shadow link');
      const copied = phone
        ? await page.getByRole('textbox', { name: 'View link' }).inputValue()
        : await page.evaluate(() => window.copied);
      assert.equal(copied, baseURL + '/?sky=twins&at=2026-12-19T00:19Z');
      link = copied;
      console.log({ phone, copied });
      await press('Replay');
      await page.waitForTimeout(1600);
      await press('Time controls');
      const clock = await page.locator('.time-controls__display').innerText();
      console.log({ phone, clock });
      if (phone) assert.match(clock, /00:19 UTC/);
      else assert.match(clock, /23:[345]\d UTC/);
      await press('Find in sky');
      await press('Pause on both shadows');
      await press('Play shadow crossing');
      await page.waitForTimeout(1250);
      await press('Pause shadow crossing');
      await press('Time controls');
      const held = await page.locator('.time-controls__display').innerText();
      const elapsed = (text) =>
        (Date.parse(text.replace('\n', ' ')) - Date.parse('2026-12-18T23:29Z')) / 60000;
      const first = elapsed(held);
      assert.ok(first > 0 && first < 30, held);
      await page.waitForTimeout(1100);
      assert.equal(await page.locator('.time-controls__display').innerText(), held);
      await press('Time controls');
      await press('Play shadow crossing');
      await page.waitForTimeout(1800);
      await press('Pause shadow crossing');
      await press('Time controls');
      const second = elapsed(await page.locator('.time-controls__display').innerText());
      console.log({ first, second });
      assert.ok(second > first && second < first + 30);
      await press('Find in sky');
      await press('Restore time');
      await page.waitForFunction(() => camera.zoom === 1);
      if (!phone) {
        await page.goto('/?sky=twins&at=2026-12-15T11:00Z', { waitUntil: 'networkidle' });
        await page.waitForFunction(() => window.camera?.zoom > 500);
        await shot('west');
        await press('Find in sky');
        const label = await page.locator('.sky-finder__below time').locator('..').innerText();
        assert.ok(label.includes('11:00 UTC') && !label.includes('Greenwich'));
        await press('Restore time');
        await page.waitForFunction(() => camera.zoom === 1);
      }
      assert.equal(new URL(page.url()).searchParams.has('sky'), false);
      assert.deepEqual(errors, []);
    } catch (error) {
      await shot('failure');
      console.log(page.url(), errors, (await page.locator('body').innerText()).slice(-220));
      throw error;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
