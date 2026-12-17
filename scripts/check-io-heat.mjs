import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const width = touch ? 390 : 960,
      height = touch ? 844 : 600;
    const p = await b.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error' && /shader|three|react/i.test(e.text())) errors.push(e.text().slice(0, 300));
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
    );
    await p.goto('http://localhost:4318/?scene=io-heat');
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(2000);
    await p.keyboard.press('Space');
    await p.waitForTimeout(550);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/heat-' + touch + '.jpg', quality: 95 });
    const snap = () =>
      p.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(r));
        const c = document.querySelector('[data-solar-canvas] canvas');
        const copy = document.createElement('canvas');
        copy.width = c.width;
        copy.height = c.height;
        const ctx = copy.getContext('2d');
        ctx.drawImage(c, 0, 0);
        const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
        const prev = window.last;
        window.last = rgba;
        let changes = 0,
          outer = 0;
        if (prev)
          for (let i = 0; i < rgba.length; i += 4)
            if (Math.abs(rgba[i] - prev[i]) > 32) {
              changes++;
              if (
                Math.hypot(((i / 4) % c.width) - c.width / 2, Math.floor(i / 4 / c.width) - c.height / 2) >
                Math.min(c.width, c.height) * 0.32
              )
                outer++;
            }
        return { changes, outer };
      });
    await snap();
    if (touch) {
      await p.touchscreen.tap(36, 84);
      await p.getByRole('button', { name: 'More', exact: true }).tap({ timeout: 3000 });
      const heat = p.getByRole('button', { name: 'Juno infrared hot spots' });
      assert.equal(await heat.getAttribute('aria-pressed'), 'true');
      await heat.tap();
    } else await p.keyboard.press('h');
    await p.waitForTimeout(380);
    const diff = await snap();
    console.log({ touch, diff, errors });
    assert.deepEqual(errors, []);
    assert.ok(diff.changes > 70 && diff.outer === 0);
    await p.keyboard.press('h');
    await p.waitForTimeout(380);
    assert.deepEqual(await snap(), diff);
    assert.equal((await snap()).changes, 0);
    if (touch) await p.setViewportSize({ width: 640, height: 320 });
    await p.keyboard.press('i');
    const info = p.locator('.pilot-panel[data-panel="info"]');
    await info.waitFor({ timeout: 3000 });
    assert.match(await info.innerText(), /266 volcanic hot spots/);
    assert.equal(
      await info.getByRole('link', { name: /Davies/ }).getAttribute('href'),
      'https://doi.org/10.1038/s41550-023-02123-5',
    );
    await p.waitForTimeout(350);
    const box = await info.boundingBox();
    console.log('info', box);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/heat-info-' + touch + '.jpg' });
    assert.ok(box.y >= 0);
    await p.close();
  }
} finally {
  await b.close();
}
