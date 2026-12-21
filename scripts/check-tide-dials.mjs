import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1200, height: 720 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (/Shader Error|GL_INVALID/.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = () => {
            if (s.getObjectByName('Tide clock io')) window.portraits = s;
          };
      });
    });
    await page.goto('/?scene=tide-lineup&viewpoint=1,0,0,1,1,16,1,0,0,16', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.portraits);
    const read = () =>
      page.evaluate(() =>
        ['io', 'europa', 'ganymede'].map((id) => {
          const u = portraits.getObjectByName('Tide clock ' + id).material.uniforms;
          return [u.angle.value, u.sweep?.value, u.completed.value];
        }),
      );
    const box = await page.getByRole('button', { name: 'Follow Ganymede', exact: true }).boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const move = async (angle, type = 'touchMove') => {
      const x = box.x + box.width * (0.5 + (Math.cos(angle) * 1.265) / 2.3);
      const y = box.y + box.height * (0.5 - (Math.sin(angle) * 1.265) / 2.3);
      if (touch)
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
        });
      else if (type === 'touchEnd') await page.mouse.up();
      else {
        await page.mouse.move(x, y);
        if (type === 'touchStart') await page.mouse.down();
      }
    };
    const start = await read();
    const angle = start[2][0];
    await move(angle, 'touchStart');
    for (let i = 1; i <= 32; i++) await move(angle + (i * Math.PI) / 64);
    await page.waitForTimeout(220);
    const quarter = await read();
    console.log({ touch, start, quarter });
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/turn-' + touch + '.png' });
    if (process.env.BASE_CAPTURE) {
      await page.close();
      continue;
    }
    assert.deepEqual(
      quarter.map((row) => row[2]),
      [3, 1, 0],
    );
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(quarter[i][1] - (2 * Math.PI) / 2 ** i) < 0.08);
    for (let i = 31; i >= 0; i--) await move(angle + (i * Math.PI) / 64);
    await move(angle, 'touchEnd');
    await page.waitForTimeout(200);
    const end = await read();
    for (let i = 0; i < 3; i++) {
      const difference = end[i][0] - start[i][0];
      assert.ok(Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference))) < 0.08);
      assert.equal(end[i][1], 0);
    }
    await move(angle + 0.66, 'touchStart');
    await move(angle + 0.66, 'touchEnd');
    await page.waitForTimeout(180);
    const tapped = await read();
    assert.ok(Math.cos(tapped[2][0] - angle - 0.66) > 0.999);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
