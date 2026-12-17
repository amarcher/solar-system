import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene)
          detail.onBeforeRender = (_r, _s, camera) => {
            if (camera.isPerspectiveCamera) window.lens = camera.zoom;
          };
      });
    });
    await page.clock.setFixedTime(new Date('2020-12-21T17:20:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => (touch ? el.tap() : el.click());
    await press(button('Explore scenes at Earth'));
    await press(button('Local sky'));
    await button('Find in sky').waitFor();
    await page.waitForTimeout(1350);
    const markers = ['Jupiter', 'Saturn'].map((name) => button('Explore ' + name));

    const boxes = await Promise.all(markers.map((el) => el.boundingBox()));
    console.log({ touch, boxes });
    await page.screenshot({ path: '/tmp/sky-pair-' + touch + '.jpg', quality: 95 });
    assert.ok(Math.abs(boxes[0].x - boxes[1].x) >= 80);
    await press(markers[1]);
    await button('Fly to Saturn in the Orrery').waitFor();
    await press(markers[0]);
    await button('Fly to Jupiter in the Orrery').waitFor();
    await page.waitForTimeout(800);
    if (touch) {
      const client = await page.context().newCDPSession(page);
      const gesture = (type, radius) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: radius
            ? [
                { x: 195, y: 375 - radius, id: 1 },
                { x: 195, y: 375 + radius, id: 2 },
              ]
            : [],
        });
      for (let n = 0; n < 5; n++) {
        await gesture('touchStart', 40);
        for (let r = 80; r <= 320; r += 40) {
          await gesture('touchMove', r);
          await page.waitForTimeout(100);
        }
        await gesture('touchEnd');
        await page.waitForTimeout(250);
      }
    } else {
      await page.mouse.move(370, 325);
      for (let n = 0; n < 8; n++) {
        await page.mouse.wheel(0, -600);
        await page.waitForTimeout(260);
      }
    }
    await page.waitForTimeout(600);
    await page.screenshot({ path: '/tmp/pairzoom' + touch + '.jpg', quality: 95 });
    const zoom = await page.evaluate(() => window.lens);
    const tight = await Promise.all(markers.map((el) => el.boundingBox()));
    console.log({ touch, zoom, tight });
    assert.ok(zoom > 60 && zoom <= 96);
    assert.ok(tight.every((box) => box && box.width === 30));
    const distance = Math.hypot(tight[0].x - tight[1].x, tight[0].y - tight[1].y);
    assert.ok(distance > 95);
    await press(markers[1]);
    await press(button('Fly to Saturn in the Orrery'));
    await page.waitForURL('**/planets/saturn');
    await page.waitForFunction(() => window.lens === 1);
    await page.goBack();
    await button('Find in sky').waitFor();
    assert.equal(await page.evaluate(() => window.lens), 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
