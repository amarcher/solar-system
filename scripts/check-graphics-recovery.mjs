// Deliberately interrupt a real WebGL renderer. Verify the compositor and
// subsequent motion, not just the browser's restored event.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const path of ['/?scene=kraken', '/planets/saturn', '/?scene=titan']) {
    const phone = path === '/?scene=titan';
    const p = await browser.newPage({
      baseURL,
      viewport: phone ? { width: 390, height: 844 } : { width: 960, height: 540 },
      hasTouch: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => {
      if (/GL_INVALID|Shader Error|Framebuffer is incomplete/i.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(14000);
    await p.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    await p.goto(path, { waitUntil: 'networkidle' });
    await p.locator('[data-solar-canvas] > [data-titan-entry]').waitFor({ state: 'detached' });
    await p.waitForTimeout(1500);
    const canvas = p.locator('[data-solar-canvas] canvas').first();
    const original = await canvas.elementHandle();
    const cover = p.locator('.graphics-recovery');
    const expected = p.url();
    const capture = async () => {
      const bytes = await p.screenshot({ type: 'jpeg', quality: 90 });
      return p.evaluate(async source => {
        const img = new Image();
        img.src = 'data:image/jpeg;base64,' + source;
        await img.decode();
        const ctx = new OffscreenCanvas(96, 54).getContext('2d');
        ctx.drawImage(img, 0, 0, 96, 54);
        const pixels = ctx.getImageData(0, 0, 96, 54).data;
        return Array.from(pixels.filter((v, i) => i % 4 === 0));
      }, bytes.toString('base64'));
    };
    const delta = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;
    const lit = a => a.filter(v => v > 45).length / a.length;
    const before = await capture();
    const cdp = await p.context().newCDPSession(p);
    const frames = [];
    cdp.on('Page.screencastFrame', ({ sessionId, data }) => {
      frames.push(data);
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    if (path.includes('kraken')) {
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 160, maxHeight: 90 });
      await p.waitForTimeout(300);
    }
    for (const duration of path.includes('kraken') ? [1700, 8500] : [900]) {
      await original.evaluate(el => {
        const gl = el.getContext('webgl2');
        const extension = gl.getExtension('WEBGL_lose_context');
        if (!extension) throw Error('WebGL loss simulation unavailable');
        window.restoreTest = () => extension.restoreContext();
        extension.loseContext();
      });
      await cover.waitFor();
      await p.waitForTimeout(duration);
      const retry = cover.getByRole('button', { name: 'Reload Space Explorer' });
      assert.equal(await retry.isVisible(), duration > 8000);
      if (duration > 8000) await retry.click({ trial: true });
      if (path.includes('scene=')) assert.ok(lit(await capture()) > .7, 'missing Titan cover');
      await p.evaluate(() => window.restoreTest());
      await cover.waitFor({ state: 'detached' });
      await p.waitForTimeout(500);
      assert.equal(p.url(), expected);
      assert.ok(await original.evaluate(el => el.isConnected && !el.getContext('webgl2').isContextLost()));
      const restored = await capture();
      await p.waitForTimeout(650);
      const motion = delta(restored, await capture());
      console.log(path, duration, { before: lit(before), restored: lit(restored), motion, errors });
      assert.ok(lit(restored) > Math.max(.015, .5 * lit(before)));
      if (path.includes('kraken')) assert.ok(motion > 1, 'flight stayed frozen');
      if (phone) assert.ok(delta(before, restored) < 12, 'stationary view moved');
      assert.deepEqual(errors, []);
    }
    if (path.includes('kraken')) {
      await cdp.send('Page.stopScreencast');
      assert.ok(frames.length > 20);
      const dark = await p.evaluate(async images => {
        const ctx = new OffscreenCanvas(16, 9).getContext('2d', { willReadFrequently: true });
        const missing = [];
        const img = new Image();
        for (const [i, data] of images.entries()) {
          img.src = 'data:image/jpeg;base64,' + data;
          await img.decode();
          ctx.drawImage(img, 0, 0, 16, 9);
          const pixels = ctx.getImageData(0, 0, 16, 9).data;
          if (!pixels.some((v, j) => j % 4 === 0 && v > 45)) missing.push(i);
        }
        return missing;
      }, frames);
      console.log('Kraken compositor', { frames: frames.length, dark });
      assert.deepEqual(dark, []);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
