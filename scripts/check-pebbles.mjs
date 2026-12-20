import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL ?? 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [1190, 750],
    [390, 844],
    [844, 390],
  ]) {
    const touch = width < 900;
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: { width, height },
    });
    page.setDefaultTimeout(9500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (/Shader Error|GL_INVALID|THREE.WebGLProgram/.test(m.text())) errors.push(m.text().slice(0, 240));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = () => {
            const models = s.getObjectByName('Huygens size comparison');
            if (models)
              window.rocks = [15, 4].map((w) => models.getObjectByName('Huygens model ' + w + ' cm'));
          };
      });
    });
    await page.goto('/?observation=huygens');
    const press = async (name) => {
      const button = page.getByRole('button', { name, exact: true });
      return touch ? button.tap() : button.click();
    };
    await press('Compare pebbles');
    await page.waitForFunction(() => window.rocks?.every(Boolean));
    await page.waitForTimeout(450);
    if (process.env.SHOTS)
      await page.screenshot({ path: '/tmp/huygens-model-' + width + '.jpg', quality: 97 });
    const bounds = await page.locator('.dragonfly-map__models canvas').boundingBox();
    const x = bounds.x + bounds.width / 2 - 0.03 * Math.min(bounds.width / 0.28, bounds.height / 0.245),
      y = bounds.y + bounds.height / 2;
    if (touch) {
      const session = await page.context().newCDPSession(page);
      for (const [type, dx] of [
        ['touchStart', 0],
        ['touchMove', 15],
        ['touchMove', 40],
        ['touchEnd', 0],
      ]) {
        await session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y }],
        });
      }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 95, y, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(250);
    const turns = await page.evaluate(() => rocks.map((r) => r.rotation.y));
    console.log(width, bounds, turns, errors);
    assert.ok(turns[0] > 0.1 && turns[1] === 0);
    assert.deepEqual(errors, []);
    if (!touch) {
      await page.locator('.dragonfly-map__models').focus();
      await page.keyboard.press('Shift+ArrowLeft');
      assert.ok(await page.evaluate(() => rocks[1].rotation.y < 0));
      await page.keyboard.press('Home');
      assert.ok(await page.evaluate(() => rocks.every((m) => m.rotation.y === 0)));
    }
    await press('Back to photo');
    await page.locator('.dragonfly-map__models').waitFor({ state: 'detached' });
    await press('Inspect pebbles');
    await press('Show full photo');
    await press('Close photo');
    await page.close();
  }
} finally {
  await browser.close();
}
