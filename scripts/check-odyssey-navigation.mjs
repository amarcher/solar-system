import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1120, height: 690 };
    const baseURL = process.argv[2] || 'http://localhost:4331';
    const page = await browser.newPage({
      baseURL,
      viewport,
      hasTouch: touch,
      isMobile: touch,
      serviceWorkers: 'block',
      recordVideo: process.env.VIDEO ? { dir: process.env.VIDEO, size: viewport } : undefined,
    });
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort(),
    );
    page.setDefaultTimeout(9500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    const press = (name) => {
      const el = page.getByRole('button', { name, exact: true });
      return touch ? el.tap() : el.click();
    };
    const shot = async (name) => {
      await page.waitForTimeout(750);
      if (process.env.SHOTS) await page.screenshot({ path: '/tmp/mars-' + name + '-' + touch + '.png' });
    };
    const photo = page.locator('.odyssey__plate img');
    const rect = () => photo.boundingBox();
    await page.goto('/planets/mars', { waitUntil: 'networkidle' });
    if (touch) await page.touchscreen.tap(24, 125);
    else await page.mouse.move(250, 120);
    await press('Explore scenes at Mars');
    await shot('gallery');
    await press('Gale Crater from orbit');
    await photo.evaluate((img) => img.decode());
    await shot('orbit');
    const full = await rect();
    await press('Gale Crater rim');
    await shot('rim');
    const rim = await rect();
    await press('Next detail');
    await shot('peak');
    const peak = await rect();
    assert.ok(rim.y - peak.y > viewport.height * 0.35);
    const cx = viewport.width / 2,
      cy = viewport.height / 2;
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      const send = (type, ...xs) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y: cy, id })) });
      await send('touchStart', cx - 55, cx + 55);
      for (let d = 56; d <= 78; d += 2) await send('touchMove', cx - d, cx + d);
      await send('touchEnd', cx - 78);
      await send('touchEnd');
      await page.waitForTimeout(100);
      const zoomed = await rect();
      assert.ok(zoomed.width > peak.width * 1.2);
      await send('touchStart', cx);
      for (let d = 5; d <= 90; d += 5) await send('touchMove', cx - d);
      await send('touchEnd');
    } else {
      await page.mouse.move(cx, cy);
      await page.mouse.wheel(0, -150);
      await page.waitForTimeout(160);
      assert.ok((await rect()).width > peak.width * 1.2);
      await page.mouse.down();
      await page.mouse.move(cx - 90, cy, { steps: 20 });
      await page.mouse.up();
    }
    await shot('detail');
    const detail = await rect();
    assert.ok(detail.width > peak.width * 1.2);
    assert.ok(
      Math.abs((cx - detail.x) / detail.width - (cx - peak.x) / peak.width - 90 / detail.width) < 0.006,
    );
    await press('Open Curiosity panorama');
    await page.locator('.curiosity__image').waitFor();
    await shot('rover');
    if (!touch) await page.mouse.move(210, 130);
    await press('Back to Odyssey');
    await shot('restored');
    assert.deepEqual(await rect(), detail);
    await press('Full image');
    const registration = await photo.evaluate(async (img) => {
      const marker = document.querySelector('[data-spot="mountain"]');
      const start = performance.now();
      let samples = 0, drift = 0;
      while (performance.now() - start < 800) {
        await new Promise(requestAnimationFrame);
        if (Number(getComputedStyle(marker).opacity) < .1) continue;
        const { x, y, width, height } = img.getBoundingClientRect();
        const box = marker.getBoundingClientRect();
        drift = Math.max(drift, Math.hypot(
          box.x + box.width / 2 - (x + .434 * width),
          box.y + box.height / 2 - (y + .825 * height),
        ));
        samples++;
      }
      return {samples,drift};
    });
    console.log('Marker registration during reset', registration);
    assert.ok(registration.samples && registration.drift < 1);
    assert.deepEqual(await rect(), full);
    if (!touch) {
      // The marker and reset controls unmount. Keep keys active on the stage.
      await press('Mount Sharp');
      await page.keyboard.press('ArrowLeft');
      await page.getByText('Gale Crater rim', { exact: true }).waitFor();
      await page.keyboard.press('Home');
      await page.getByRole('button', { name: 'Mount Sharp' }).waitFor();
    } else {
      // Start a pinch on a marker. Interrupt it while the marker is hidden.
      const cdp = await page.context().newCDPSession(page);
      const x = full.x + full.width * 0.51;
      const y = full.y + full.height * 0.16;
      const fingers = (distance) => [
        { x, y, id: 0 },
        { x: x + distance, y, id: 1 },
      ];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(25) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(80) });
      await page.getByRole('button', { name: 'Full image' }).waitFor();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await press('Full image');
      await page.getByRole('button', { name: 'Mount Sharp' }).waitFor();
    }
    await press('Back to Mars');
    await page.locator('.news-reader').waitFor({ state: 'detached' });
    assert.equal(new URL(page.url()).pathname, '/planets/mars');
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch' : 'Mouse', { full, rim, peak, detail });
    await page.close();
  }
} finally {
  await browser.close();
}
