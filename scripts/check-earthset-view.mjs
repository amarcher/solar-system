import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = new URL(process.argv[2] ?? 'http://localhost:4385').origin;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const shots = process.env.SHOTS;
    const page = await browser.newPage({
      baseURL,
      viewport,
      hasTouch: mobile,
      isMobile: mobile,
      recordVideo: shots && !mobile ? { dir: shots, size: viewport } : undefined,
    });
    const errors = [];
    let fullRequests = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/scenes/earthset.jpg') fullRequests++;
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    const button = (name) => page.getByRole('button', { name, exact: true });
    async function shot(name) {
      await page.waitForTimeout(850);
      if (shots) await page.screenshot({ path: shots + '/' + (mobile ? 'phone-' : '') + name + '.png' });
    }
    await page.goto(mobile ? '/?story=earthset' : '/?observation=earthset');
    if (mobile) {
      await button('Explore Earthset').locator('img').evaluate((el) => el.decode());
      assert.equal(fullRequests, 0);
      await button('Explore Earthset').tap();
    }
    const photo = page.locator('.odyssey__plate img');
    await photo.evaluate((el) => el.decode());
    assert.equal(await photo.evaluate((el) => el.naturalWidth), 3840);
    await shot('full');
    if (mobile) await button('Crescent Earth').tap();
    else await button('Crescent Earth').click();
    await button('Full image').waitFor();
    await shot('earth');
    await button('Next detail').click();
    await shot('horizon');
    await button('Next detail').click();
    await shot('craters');
    await button('Full image').click();
    await button('Crescent Earth').waitFor();
    await shot('reset');
    if (mobile) {
      const c = await page.context().newCDPSession(page);
      const pinch = (type, d) =>
        c.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: 195 - d, y: 400, id: 1 },
                { x: 195 + d, y: 400, id: 2 },
              ]
            : [],
        });
      await pinch('touchStart', 24);
      for (const span of [40, 65, 80]) await pinch('touchMove', span);
      await pinch('touchEnd');
    } else {
      await page.mouse.move(640, 400);
      await page.mouse.wheel(0, -420);
    }
    await button('Full image').waitFor();
    await button('Photo credits').click();
    await page.locator('aside a[href="https://www.nasa.gov/image-article/earthset/"]').waitFor();
    await button('Back to story').click();
    await button('Explore Earthset').waitFor();
    await button('Close news').click();
    await page.waitForFunction(() => !location.search);
    assert.deepEqual(errors, []);
    console.log(mobile ? 'Touch and pinch' : 'Pointer and wheel', 'passed, returned to story and closed');
    await page.close();
  }
} finally {
  await browser.close();
}
