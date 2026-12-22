import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = new URL(process.env.BASE_URL || 'http://localhost:4331');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const width = touch ? 390 : 1340,
      height = touch ? 844 : 820;
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(new URL('/?observation=gaia', base).href);
    const dialog = p.getByRole('dialog', { name: 'Gaia star dance' });
    const range = dialog.getByRole('slider');
    const press = async (name) => {
      const b = dialog.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    if (touch) {
      assert.equal(await range.inputValue(), '24');
      await p.touchscreen.tap(width / 2, height / 2);
    } else {
      await p.waitForFunction(() => Number(document.querySelector('dialog input[type=range]')?.value) > 2);
      await press('Pause');
      await press('Follow one star');
    }
    await press('Parallax only');
    await p.waitForTimeout(2300);
    // Read the composited gold star, not the discarded WebGL back buffer.
    async function gold(month) {
      await range.fill(String(month));
      await p.waitForTimeout(150);
      const png = await p.screenshot();
      return p.evaluate(async (data) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + data;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = innerWidth;
        c.height = innerHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 100, c.width, c.height - 200).data;
        let x = 0,
          y = 0,
          count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 225 && pixels[i + 1] > 140 && pixels[i + 2] < 185) {
            x += (i / 4) % c.width;
            y += Math.floor(i / 4 / c.width);
            count++;
          }
        }
        if (!count) throw Error('No gold star');
        return [x / count, y / count];
      }, png.toString('base64'));
    }
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const a = await gold(24),
      b = await gold(30),
      c = await gold(36);
    await press('Proper motion only');
    const drift = distance(await gold(24), await gold(36));
    console.log({ width, half: distance(a, b), annual: distance(a, c), drift });
    assert.ok(distance(a, c) < 2 && distance(a, b) > width * 0.1 && drift > width * 0.06);
    await press('Both motions');
    await press('About the star dance');
    assert.match(await dialog.innerText(), /45,000/);
    await p.keyboard.press('Escape');
    await press('Back to the story');
    await p.getByRole('button', { name: 'Explore Gaia star motion' }).waitFor();
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
