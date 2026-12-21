// Verify the actual WebGL image, including shadow direction, gesture response
// and reduced motion. No scene state or microphone access required.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const url = new URL('/?observation=bennu', process.argv[2] ?? 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort(),
    );
    const detail = Promise.withResolvers();
    const hold = async r => { await detail.promise; await r.continue(); };
    await p.route('**/bennu-ola.bin', hold);
    await p.goto(url.href, { waitUntil: 'domcontentloaded' });
    const model = p.locator('dialog.bennu');
    await model.waitFor();
    await p.locator('dialog.bennu[data-shape="preview"]').waitFor();
    const find = model.getByRole('button', {name: 'Find Nightingale sample site'});
    assert.ok(await find.isDisabled());
    await p.evaluate(() => {
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      const w = (canvas.width = source.clientWidth),
        h = (canvas.height = source.clientHeight);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let prev;
      window.frame = async (save = false) => {
        await new Promise(requestAnimationFrame);
        ctx.drawImage(source, 0, 0, w, h);
        if (save) return canvas.toDataURL('image/jpeg', 0.96).split(',')[1];
        const pixels = ctx.getImageData(0, 0, w, h).data;
        let left = 0,
          right = 0,
          delta = 0,
          area = 0;
        for (let i = 1; i < pixels.length; i += 4) {
          const value = pixels[i];
          if (prev) delta += Math.abs(value - prev[i]);
          if (value > 22) area++;
          if ((i >> 2) % w < w / 2) left += value;
          else right += value;
        }
        prev = pixels;
        return { balance: right / left, delta: delta / (w * h), area };
      };
    });
    const read = async (ms = 300) => {
      await p.waitForTimeout(ms);
      return p.evaluate(() => window.frame());
    };
    const preview = await read();
    assert.ok(preview.balance > 1.3 && preview.area > 10000);
    await p.keyboard.press('l');
    assert.ok((await read(1050)).balance < 0.8);
    detail.resolve();
    await model.getByRole('status').waitFor({ state: 'detached' });
    await p.unroute('**/bennu-ola.bin', hold);
    assert.ok(await find.isEnabled());
    assert.ok((await read()).balance < 0.8);
    await p.keyboard.press('l');
    const start = await read(1050);
    assert.ok(start.balance > 1.3);
    const spin = await read();
    if (touch) assert.ok(spin.delta < 0.01);
    else {
      assert.ok(spin.delta > 0.4);
      if (process.env.FRAMES) {
        await mkdir(process.env.FRAMES, { recursive: true });
        for (let i = 0; i < 120; i++) {
          if (i === 45) await p.keyboard.press('l');
          const jpeg = await p.evaluate(() => window.frame(true));
          await writeFile(process.env.FRAMES + '/' + i + '.jpg', Buffer.from(jpeg, 'base64'));
        }
        await p.keyboard.press('l');
        await p.waitForTimeout(1000);
      }
      await p.keyboard.press('Space');
    }
    await read();
    const still = await read();
    assert.ok(still.delta < 0.01);
    await p.mouse.move(190, 320);
    const light = model.getByRole('button', { name: 'Change light direction' });
    if (touch) await light.tap();
    else await light.click();
    const lit = await read(1050);
    assert.ok(lit.balance < 0.8);
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      const pinch = (type, d) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: 195 - d, y: 416, id: 1 },
                { x: 195 + d, y: 416, id: 2 },
              ]
            : [],
        });
      await pinch('touchStart', 55);
      for (let d = 65; d <= 115; d += 10) await pinch('touchMove', d);
      await pinch('touchEnd');
    } else await p.mouse.wheel(0, -400);
    const close = await read();
    console.log({ touch, start, spin, still, lit, close });
    assert.ok(close.area > lit.area * 1.2);
    await p.mouse.move(180, 340);
    await p.mouse.down();
    await p.mouse.move(310, 390, { steps: 8 });
    await p.mouse.up();
    assert.ok((await read()).delta > 1);
    const site = model.getByRole('button', { name: 'Find Nightingale sample site' });
    if (touch) await site.tap();
    else {
      await site.click();
      await p.waitForTimeout(350);
      await p.mouse.move(200, 310);
      await p.mouse.down();
      await p.mouse.move(270, 330, { steps: 6 });
      await p.mouse.up();
      await read();
      assert.ok((await read()).delta < 0.01);
      await p.keyboard.press('n');
    }
    await model.locator('.bennu__mark').waitFor();
    const arrived = await read();
    assert.ok(arrived.area > start.area * 1.6);
    assert.ok((await read()).delta < 0.01);
    await p.keyboard.press('Escape');
    const reader = p.getByRole('dialog', { name: 'NASA news' });
    await reader.waitFor();
    assert.match(await reader.innerText(), /triphosphate/);
    await p.route('**/bennu-ola.bin', (r) => r.abort());
    await reader.getByRole('button', { name: 'Explore Bennu in 3D' }).click();
    await model.getByText(/Surface detail unavailable/).waitFor();
    assert.ok(await find.isDisabled());
    assert.ok((await read()).area > 10000);
    await model.getByRole('button', { name: 'Back to report' }).click();
    await reader.waitFor();
    await p.route('**/bennu-preview.bin', (r) => r.abort());
    await reader.getByRole('button', { name: 'Explore Bennu in 3D' }).click();
    await model.getByText(/Model unavailable/).waitFor();
    await model.getByRole('button', { name: 'Back to report' }).click();
    await reader.waitFor();
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
