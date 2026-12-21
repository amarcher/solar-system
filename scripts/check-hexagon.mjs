import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const mars = !!process.env.GALE;
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [width, height] of [
    [1130, 760],
    [390, 844],
    [844, 390],
  ]) {
    const touch = width < 900;
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: { width, height },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    let release;
    const waiting = new Promise(resolve => {release = resolve;});
    const errors = [];
    if (mars) await p.addInitScript(() => performance.setResourceTimingBufferSize(4000));
    p.on('pageerror', (e) => errors.push(e.stack || e.message));
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    if (mars) await p.route('**/scenes/PIA19401.mp4', async r => {
      await waiting;
      await r.continue();
    });
    p.setDefaultTimeout(12000);
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: ('/tmp/' + (mars ? 'gale-' : 'hexagon-')) + width + name + '.jpg', quality: 96 });
    };
    const planet = mars ? 'Mars' : 'Saturn';
    const subject = mars ? 'gale-sunset' : 'hexagon';
    await p.goto('/planets/' + planet.toLowerCase() + (touch ? '?observation=' + subject : ''), {waitUntil:'domcontentloaded'});
    if (mars && !touch) assert.equal(await p.evaluate(() =>
      performance.getEntriesByName(new URL('/scenes/gale-first.jpg',location.href).href).length),0);
    if (!touch) {
      await press('Explore scenes at '+planet);
      if (mars) await p.waitForFunction(() =>
        performance.getEntriesByName(new URL('/scenes/gale-first.jpg',location.href).href).length>0);
      await press(mars ? 'Sunset on Mars' : 'Saturn’s hexagon');
    }
    const video = p.locator('.polar-frames video');
    await video.waitFor();
    // Check the composed picture while no movie bytes can have arrived.
    if (mars) {
      await p.waitForFunction(() =>
        performance.getEntriesByName(new URL('/scenes/gale-first.jpg',location.href).href).length>0);
      assert.equal(await video.evaluate(v=>v.readyState),0);
      const capture = await p.screenshot({type:'jpeg'});
      const lit = await p.evaluate(async bytes => {
        const image = new Image();
        image.src='data:image/jpeg;base64,'+bytes;
        await image.decode();
        const ctx = new OffscreenCanvas(80,60).getContext('2d');
        ctx.drawImage(image,0,0,80,60);
        const data=ctx.getImageData(0,15,80,16).data;
        return data.filter((v,i)=>i%4===2 && v>60).length/(80*16);
      },capture.toString('base64'));
      console.log(width,'lit sky while waiting for the movie',lit);
      assert.ok(lit>.8);
      release();
    }
    await p.waitForFunction(() => document.querySelector('.polar-frames video')?.readyState >= 2);
    if (touch) {
      assert.ok(await video.evaluate((v) => v.paused && !v.currentTime));
      await press('Play sequence');
    }
    await p.waitForFunction(() => document.querySelector('.polar-frames video').currentTime > 0.5);
    await shot('full');
    if (mars) {
      await p.mouse.move(width/2,height/2);
      await p.waitForFunction(()=>!!document.querySelector('[data-gale][data-quiet]'));
      await shot('quiet');
      await p.mouse.move(width/2+35,height/2);
    }
    await press(mars ? 'Show blue glow' : 'Show pale storm');
    await p.waitForFunction(() => document.querySelector('.polar-frames video').ended);
    await shot('storm');
    assert.equal(await video.evaluate((v) => v.duration), mars ? 8 : 4);
    const last = await video.screenshot();
    await press('Replay sequence');
    await press('Pause sequence');
    const { x, y, width: w, height: h } = await p.locator('.polar-frames').boundingBox();
    const c = await p.context().newCDPSession(p);
    for (const [i, f] of [0.9, 0.5, 0.01].entries()) {
      const a = x + w * f,
        b = y + h / 2;
      if (touch)
        await c.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: a, y: b }],
        });
      else {
        await p.mouse.move(a, b);
        if (!i) await p.mouse.down();
      }
    }
    if (touch) await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await p.mouse.up();
    await p.waitForFunction(time => {
      const v = document.querySelector('.polar-frames video');
      return !v.seeking && v.paused && v.currentTime === time;
    }, mars ? 1 : .25);
    assert.notDeepEqual(await video.screenshot(), last);
    await press('Full image');
    await press('Back');
    await video.waitFor({ state: 'detached' });
    assert.ok(!p.url().includes('observation='));
    assert.deepEqual(errors, []);
    console.log(width, 'playback, zoom, scrub and return passed');
    await p.close();
  }
} finally {
  await browser.close();
}
