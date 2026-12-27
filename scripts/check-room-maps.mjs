// Compare first stereo draws at a fixed pose. Never assert a machine-specific
// performance budget here. Verify pixels, dimensions and actual upload paths.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const preview = process.env.ROOM_PREVIEW === '1';
const titan = preview || process.env.ROOM_TITAN === '1';
const runtime = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
function install(fallback) {
  const device = new IWER.XRDevice({ ...IWER.metaQuest3 }, { stereoEnabled: true });
  device.installRuntime({ forceInstall: true, polyfillLayers: false });
  const proto = WebGL2RenderingContext.prototype;
  const upload = proto.texSubImage2D;
  window.stats = { frames: [], bitmaps: 0, originals: 0, uploads: 0, previews: { bitmap: 0, original: 0, ms: 0 }, batches: {}, stereo: 0 };
  if (fallback) {
    window.createImageBitmap = undefined;
    const transfer = OffscreenCanvas.prototype.transferToImageBitmap;
    OffscreenCanvas.prototype.transferToImageBitmap = function () {
      if (this.width === 2048 && this.height === 1024) throw Error('No image transfer');
      return transfer.call(this);
    };
  }
  proto.texSubImage2D = function (...args) {
    const t = performance.now(),
      out = upload.apply(this, args);
    const img = args.at(-1);
    if (img?.width === 1024 && img.height === 512) {
      if (img instanceof ImageBitmap) stats.previews.bitmap++;
      else if (img instanceof HTMLImageElement) stats.previews.original++;
      stats.previews.ms += performance.now() - t;
    }
    if (img?.width === 2048 && img.height === 1024) {
      if (img instanceof ImageBitmap) stats.bitmaps++;
      else if (img instanceof HTMLImageElement) stats.originals++;
      stats.batches[stats.stereo] = (stats.batches[stats.stereo] ?? 0) + 1;
      stats.uploads += performance.now() - t;
    }
    return out;
  };
  window.__THREE_DEVTOOLS__ = new EventTarget();
  __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
    if (!s.isScene) return;
    s.onAfterRender = (renderer, scene, camera) => {
      if (camera.cameras?.length === 2) stats.stereo++;
      if (camera.cameras?.length !== 2 || !scene.getObjectByName('target-saturn')) return;
      stats.frames.push(performance.now());
    };
  });
}
try {
  for (let i = 0; i < Number(process.env.TRIALS || 1); i++) {
    const captures = [];
    for (const fallback of [true, false]) {
      const page = await browser.newPage({
        baseURL,
        reducedMotion: 'reduce',
        viewport: { width: 1400, height: 700 },
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text())) errors.push(m.text());
      });
      await page.route('**/*', (r) =>
        new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
      );
      // Hold back the large moon maps to exercise the real low-bandwidth view.
      if (preview) await page.route(/\/textures\/2k\/(titan|mimas|rhea|enceladus|tethys|dione|iapetus)_diffuse\.jpg$/, () => {});
      await page.addInitScript({ content: runtime + '\n;(' + install.toString() + ')(' + fallback + ')' });
      await page.goto('/ar?launch=app' + (titan ? '&link=%2Fplanets%2Fsaturn%2Fmoons%2Ftitan' : ''));
      await page.waitForFunction(() => stats.frames.length > 90);
      // The fixed pose culls some of Saturn's moons. Require additional
      // uploads beyond the eleven tabletop maps and check every upload path.
      if (titan) await page.waitForFunction(() => stats.bitmaps + stats.originals > 11 &&
        localStorage.getItem('ar-launch-log-app')?.includes('flying to the linked page: titan'));
      await page.waitForTimeout(5100);
      const { frames, bitmaps, originals, uploads, batches, previews } = await page.evaluate(() => stats);
      if (preview) {
        console.log('1K uploads', previews);
        assert.ok(fallback ? previews.original > 0 && previews.bitmap === 0
          : previews.bitmap > 0 && previews.original === 0);
      }
      const longest = Math.max(...frames.slice(1).map((t, i) => t - frames[i]));
      assert.deepEqual(errors, []);
      assert.ok(
        fallback ? originals >= 11 && bitmaps === 0 : bitmaps >= 11 && originals === 0,
        JSON.stringify({ bitmaps, originals }),
      );
      // The controls can still be fading at the end of the timed sample.
      // Compare only settled captures and retain the original pixel tolerance.
      let shot = await page.screenshot();
      if (titan) {
        const until = Date.now() + 8000;
        for (;;) {
          await page.waitForTimeout(500);
          const next = await page.screenshot();
          if (shot.equals(next)) break;
          assert.ok(Date.now() < until, 'Titan view did not settle');
          shot = next;
        }
      }
      if (process.env.ROOM_SHOT && !fallback) await writeFile(process.env.ROOM_SHOT, shot);
      captures.push(shot);
      console.log('Peak 2K uploads per frame', Math.max(...Object.values(batches)), batches);
      console.log({ fallback, longest, bitmaps, originals, uploads });
      await page.close();
    }
    const compare = await browser.newPage();
    const errors = await compare.evaluate(
      async (frames) => {
        const [a, b] = await Promise.all(
          frames.map(async (f) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + f;
            await image.decode();
            const canvas = new OffscreenCanvas(image.width, image.height);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0);
            return ctx.getImageData(0, 0, image.width, image.height).data;
          }),
        );
        let sum = 0,
          count = 0,
          bright = 0;
        for (let j = 0; j < a.length; j++) {
          if (j % 4 === 3) continue;
          const diff = Math.abs(a[j] - b[j]);
          sum += diff;
          if (diff > 3) count++;
          if (a[j] > 100) bright++;
        }
        return { sum, count, bright };
      },
      captures.map((buf) => buf.toString('base64')),
    );
    await compare.close();
    console.log('Stereo channel differences', errors);
    assert.ok(errors.bright > 1000 && errors.count < 100);
  }
} finally {
  await browser.close();
}
