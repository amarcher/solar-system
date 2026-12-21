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
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (/Shader Error|GL_INVALID/.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.clock.setFixedTime(new Date('2026-03-20T13:00:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    const press = (name) => page.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    await press('Explore scenes at Earth');
    await press('Local sky');
    await press('Find in sky');
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/finder-' + touch + '.png' });
    await press('Show the Belt of Venus');
    await page.waitForTimeout(3800);
    const shot = await page.screenshot(process.env.SHOTS ? { path: '/tmp/belt-' + touch + '.png' } : {});
    // Read the composited view. Across a vertical slice the pink arch
    // should have cooler blue sky above and a blue shadow below.
    const sample = (shot) =>
      page.evaluate(async (bytes) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + bytes;
        await image.decode();
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.drawImage(image, image.width * 0.45, 0, image.width * 0.1, image.height, 0, 0, 1, 100);
        const row = (y) => Array.from(ctx.getImageData(0, y, 1, 1).data).slice(0, 3);
        return [row(29), row(48), row(61)];
      }, shot.toString('base64'));
    const colors = await sample(shot);
    console.log({ touch, colors });
    const [above, pink, shadow] = colors;
    assert.ok(pink[0] > pink[1] + 22 && pink[0] > pink[2] + 10);
    for (const edge of [above, shadow]) assert.ok(edge[2] > edge[0] + 12 && edge[0] < pink[0] - 32);
    await page.mouse.move(80, 230);
    await press('Time controls');
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    await page.getByRole('radio', { name: '2 min/s' }).click();
    await press('Time controls');
    await page.waitForTimeout(5400);
    const later = await page.screenshot();
    const [upper, middle] = await sample(later);
    assert.ok(upper[0] > above[0] + 18 && middle[0] < pink[0] - 15, 'Expected a rising shadow');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
