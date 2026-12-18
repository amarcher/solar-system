import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.argv[2] ?? 'http://localhost:4318/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [true, false]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1100, height: 720 };
    const page = await browser.newPage({ baseURL, viewport, hasTouch: touch, isMobile: touch });
    const cdp = await page.context().newCDPSession(page);
    const errors = [];
    page.setDefaultTimeout(7000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|three\./i.test(m.text())) errors.push(m.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    const x = viewport.width / 2,
      y = viewport.height / 2;
    const zoom = async (inward) => {
      if (!touch) {
        await page.mouse.move(x, y);
        const step = await page.evaluate(() => (/Mac/.test(navigator.platform) ? 135 : 405));
        await page.mouse.wheel(0, inward ? -step : step);
      } else {
        const fingers = (type, d) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: d
              ? [
                  { x: x - d, y, id: 1 },
                  { x: x + d, y, id: 2 },
                ]
              : [],
          });
        for (let i = 0; i <= 10; i++) {
          await fingers(i ? 'touchMove' : 'touchStart', 35 + 11 * (inward ? i : 10 - i));
          await page.waitForTimeout(30);
        }
        await fingers('touchEnd', 0);
      }
    };
    const sample = async (tag, expected) => {
      await page.locator('.moon-texture-info__summary').filter({ hasText: expected }).waitFor();
      await page.waitForTimeout(500);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '-' + tag + touch + '.jpg', quality: 96 });
      return page.evaluate(async () => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        await new Promise(requestAnimationFrame);
        ctx.drawImage(source, 0, 0, innerWidth, innerHeight);
        const a = ctx.getImageData(innerWidth / 2 - 58, innerHeight / 2 - 48, 96, 96).data;
        let red = 0,
          blue = 0,
          detail = 0;
        for (let i = 0; i < a.length; i += 4) {
          red += a[i];
          blue += a[i + 2];
          if (i % 384 < 364) detail += Math.abs(a[i + 1] - a[i + 21]);
        }
        return [red, blue, detail].map((v) => +(v / 9216).toFixed(2));
      });
    };
    for (const mode of ['Orrery', 'Explore']) {
      await page.goto('/planets/saturn/moons/titan');
      await page.getByRole('button', { name: 'Change view' }).click();
      await page.getByRole('radio', { name: mode, exact: true }).click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2500);
      const haze = await sample(mode + '-haze', 'Titan · haze');
      await zoom(true);
      const infrared = await sample(mode + '-infrared', 'Cassini · infrared');
      await zoom(false);
      const restored = await sample(mode + '-return', 'Titan · haze');
      console.log(mode, touch ? 'touch' : 'mouse', { haze, infrared, restored });
      for (const [red, blue, texture] of [haze, restored]) {
        assert.ok(red - blue > 55 && red > 145, 'missing orange haze');
        assert.ok(infrared[2] > texture * 1.35, 'missing infrared terrain detail');
      }
      await page.mouse.move(120, 120);
      await page.locator('.moon-texture-info__summary').click();
      await page.getByText(/938 nm/).waitFor();
      await page.keyboard.press('Escape');
      assert.equal(new URL(page.url()).pathname, '/planets/saturn/moons/titan');
      assert.deepEqual(errors, []);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
