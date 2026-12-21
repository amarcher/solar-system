// Run against a production build to delay the lunar code independently of React.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL, serviceWorkers: 'block', hasTouch: touch, isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 540 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    p.setDefaultTimeout(10000);
    const gate = Promise.withResolvers();
    let fail = false;
    let requested = false;
    await p.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (/\/presentation-.*\.js$/.test(url.pathname)) {
        if (fail) return route.abort();
        requested = true;
        await gate.promise;
      }
      return route.continue();
    });
    await p.goto('/');
    const pick = async el => touch ? el.tap() : el.click();
    const open = async () => {
      await pick(p.getByRole('button', {name: 'Explore scenes', exact: true}));
      await pick(p.locator('.scene-picker [data-scene-id="phases"]'));
    };
    const pending = p.locator('.app__moon-pending[open]');
    const dialog = p.locator('.lunar[open]');
    await open();
    await pending.waitFor();
    await p.waitForTimeout(550);
    assert.ok(requested);
    assert.equal(await dialog.count(), 0);
    if (touch) await pick(pending.getByRole('button'));
    else await p.keyboard.press('Escape');
    await pending.waitFor({state:'detached'});
    await p.waitForURL(baseURL + '/');
    await open();
    await pending.waitFor();
    const hash = new URL(p.url()).hash;
    const cdp = await p.context().newCDPSession(p);
    const frames = [];
    cdp.on('Page.screencastFrame', ({data, sessionId}) => {
      frames.push(data);
      void cdp.send('Page.screencastFrameAck', {sessionId}).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 240, maxHeight: 240 });
    await p.waitForTimeout(550);
    const waiting = frames.length;
    gate.resolve();
    await dialog.waitFor();
    await p.waitForTimeout(950);
    await cdp.send('Page.stopScreencast');
    assert.equal(new URL(p.url()).hash, hash);
    assert.ok(waiting && frames.length > waiting + 2);
    // Count lit pixels in the central field, excluding the HUD.
    const lit = await p.evaluate(async frames => {
      const ctx = new OffscreenCanvas(96, 96).getContext('2d', {willReadFrequently: true});
      const counts = [];
      for (const data of frames) {
        const img = new Image();
        img.src = 'data:image/jpeg;base64,' + data;
        await img.decode();
        ctx.drawImage(img, 0, 0, 96, 96);
        const pixels = ctx.getImageData(8, 20, 80, 56).data;
        let count = 0;
        for (let j = 0; j < pixels.length; j += 4) if (pixels[j] > 40) ++count;
        counts.push(count);
      }
      return counts;
    }, frames);
    const minimum = Math.min(...lit);
    console.log({touch, frames: frames.length, waiting, minimum, darkest: lit.indexOf(minimum)});
    assert.ok(minimum > 18, 'missing solar system or Earth during handoff');
    await pick(dialog.locator('.lunar__back'));
    await dialog.waitFor({state:'detached'});
    // A dropped module request must leave a working way back.
    fail = true;
    await p.goto('/#moon-lab=2027-01-07T20:25:05.910Z/orbit');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await pending.getByRole('alert').waitFor();
    await pick(pending.getByRole('button'));
    await pending.waitFor({state:'detached'});
    await p.getByRole('button', {name: 'Explore scenes', exact: true}).waitFor();
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
