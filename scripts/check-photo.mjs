import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { crc32 } from 'node:zlib';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [scene, touch] of [
    ['kraken', false],
    ['europa', true],
  ]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1152, height: 780 };
    const p = await browser.newPage({
      baseURL,
      viewport,
      deviceScaleFactor: touch ? 3 : 1,
      isMobile: touch,
      hasTouch: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    p.setDefaultTimeout(15000);
    const press = async (name) => {
      const el = p.getByRole('button', { name, exact: true });
      await (touch ? el.tap() : el.click());
    };
    try {
      await p.goto('/?scene=' + scene + '&private=excluded', { waitUntil: 'networkidle' });
      await p.waitForTimeout(1600);
      if (!(await p.getByRole('button', { name: 'More', exact: true }).isVisible()))
        await p.keyboard.press('m');
      await press('More');
      await press('Save view to journal');
      await press('Save on this device');
      const link = p.getByRole('link', { name: /Compose photo of/ });
      const path = (await link.getAttribute('href')).split('&compose')[0];
      assert.ok(path.includes('viewpoint=') && !path.includes('private'));
      console.log(scene, path);
      await (touch ? link.tap() : link.click());
      const dialog = p.locator('.scene-photo[open]');
      await dialog.waitFor();
      for (const [label, width, height] of touch
        ? [
            ['9:16', 1080, 1920],
            ['4:5', 1080, 1350],
          ]
        : [
            ['16:9', 1920, 1080],
            ['1:1', 1440, 1440],
          ]) {
        await press(label);
        await dialog.locator('button[aria-label="Download PNG"]:enabled').waitFor();
        await p.waitForTimeout(1100);
        const file = p.waitForEvent('download');
        await press('Download PNG');
        const download = await file;
        const png = await readFile(await download.path());
        assert.equal(png.readUInt32BE(16), width);
        assert.equal(png.readUInt32BE(20), height);
        const meta = {};
        for (let i = 8; i < png.length;) {
          const end = i + 8 + png.readUInt32BE(i);
          assert.equal(crc32(png.subarray(i + 4, end)), png.readUInt32BE(end));
          if (png.toString('ascii', i + 4, i + 8) === 'iTXt') {
            const [key, value] = png.toString('utf8', i + 8, end).split('\0'.repeat(5));
            meta[key] = value;
          }
          i = end + 4;
        }
        assert.equal(meta.Source, baseURL + path);
        assert.match(meta.Description, /Artist’s representation/);
        const result = await dialog.locator('canvas').evaluate(async (canvas, data) => {
          const image = await createImageBitmap(
            new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' }),
          );
          const original = canvas.getContext('2d').getImageData(0, 0, image.width, image.height).data;
          const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
          ctx.drawImage(image, 0, 0);
          const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
          let sum = 0,
            min = 255,
            max = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            for (let k = i; k < i + 4; k++) sum += Math.abs(original[k] - pixels[k]);
            min = Math.min(min, pixels[i]);
            max = Math.max(max, pixels[i]);
          }
          return { min, max, delta: sum / pixels.length };
        }, png.toString('base64'));
        console.log(download.suggestedFilename(), result);
        assert.ok(result.max - result.min > 45 && result.delta < 2);
        if (process.env.SHOTS) {
          await download.saveAs(process.env.SHOTS + '/' + download.suggestedFilename());
          await p.screenshot({
            path: process.env.SHOTS + '/' + scene + width + '-' + height + '.jpg',
            scale: 'css',
          });
        }
      }
      if (touch) await press('Return to flight');
      else await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      await p.waitForURL((url) => !url.searchParams.has('compose') && url.searchParams.has('viewpoint'));
      await p.waitForFunction(
        (w) => document.querySelector('[data-solar-canvas] canvas').clientWidth === w,
        viewport.width,
      );
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(
        p.url(),
        errors,
        await p
          .locator('body')
          .innerText()
          .then((s) => s.slice(0, 250)),
      );
      await p.screenshot({ path: '/tmp/photo-error.jpg', scale: 'css' });
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
