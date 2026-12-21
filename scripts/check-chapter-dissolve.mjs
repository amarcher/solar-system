import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mode of ['desktop', 'touch', 'reduced', 'fallback']) {
    const touch = mode === 'touch';
    const page = await browser.newPage({
      baseURL, hasTouch: touch, isMobile: touch, serviceWorkers: 'block',
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 650 },
      reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === baseURL
      ? route.continue() : route.abort());
    if (mode === 'fallback') await page.addInitScript(() => {
      document.startViewTransition = undefined;
    });
    const button = name => page.getByRole('button', { name, exact: true });
    await page.goto('/planets/saturn?rings=1&journey=outer-worlds&stop=ice');
    await button('Explore Pan’s wakes').waitFor();
    await page.waitForTimeout(1500);
    const cdp = await page.context().newCDPSession(page);
    const frames = [];
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
      frames.push(data);
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format:'jpeg', quality:90, maxWidth:180, maxHeight:180 });
    await page.waitForTimeout(150);
    const next = () => touch ? button('Next stop').tap() : button('Next stop').click();
    await next();
    await button('Count one Ganymede orbit').waitFor();
    await page.waitForTimeout(850);
    await cdp.send('Page.stopScreencast');
    // Measure the composited screen. WebGL alone misses the outgoing layer.
    const result = await page.evaluate(async frames => {
      const ctx = new OffscreenCanvas(64,36).getContext('2d', { willReadFrequently:true });
      let previous, largest = 0, darkest = 255;
      for (const data of frames) {
        const image = new Image();
        image.src = 'data:image/jpeg;base64,' + data;
        await image.decode();
        ctx.drawImage(image,0,0,64,36);
        const pixels = ctx.getImageData(0,0,64,36).data;
        let delta = 0, total = 0;
        for (let i=0; i<pixels.length; i++) {
          if (i%4 === 3) continue;
          total += pixels[i];
          if (previous) delta += Math.abs(pixels[i]-previous[i]);
        }
        darkest = Math.min(darkest, total/(64*36*3));
        largest = Math.max(largest, delta/(64*36*3));
        previous = pixels;
      }
      return { frames:frames.length, largest, darkest };
    }, frames);
    console.log(mode, result);
    assert.ok(result.frames > 4 && result.darkest > 2);
    if (mode === 'reduced' || mode === 'fallback') assert.ok(result.largest > 20);
    else assert.ok(result.largest < 16);
    if (touch) {
      await next();
      await button('About this stop · A tide in solid rock').waitFor();
      // Touch the moon immediately. A full-document transition swallowed
      // this tap even when pointer-events was disabled on its overlay.
      await page.touchscreen.tap(165,120);
      await page.waitForURL(url => url.searchParams.get('scene') === 'io-flex', {timeout:3000});
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
