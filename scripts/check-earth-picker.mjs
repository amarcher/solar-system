import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [width, height] of [[1080, 720], [390, 844], [844, 390]]) {
    const touch = width < 900;
    const page = await browser.newPage({
      baseURL, viewport: {width, height}, hasTouch: touch, isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [], videos = [];
    page.setDefaultTimeout(8500);
    page.on('pageerror', e=>errors.push(e.message));
    await page.route('**/*', r => {
      const url = new URL(r.request().url());
      if (url.pathname.endsWith('.mp4')) videos.push(url.pathname);
      return url.origin === baseURL ? r.continue() : r.abort();
    });
    await page.goto('/planets/earth', {waitUntil:'networkidle'});
    const menu = page.getByRole('dialog', { name:'Earth scenes' });
    const canvas = await page.locator('[data-solar-canvas] canvas').first().elementHandle();
    const press = target => touch ? target.tap() : target.click();
    for (const side of ['Night','Day']) {
      if (side === 'Night') await press(page.getByRole('button',{name:'Explore scenes at Earth'}));
      else if (touch) await page.touchscreen.tap(width/2,height/2);
      else await page.mouse.click(width/2,height/2);
      await menu.waitFor();
      await page.waitForTimeout(380);
      assert.ok(await menu.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
      if (side === 'Night') {
        assert.deepEqual(videos, []);
        if (process.env.SHOTS) await page.screenshot({path:'/tmp/earth-choices-'+width+'.jpg',quality:95});
      }
      const tile = menu.getByRole('button', {name:side,exact:true});
      if (!touch) {
        await tile.hover();
        await tile.locator('video[data-ready]').waitFor();
      }
      await press(tile);
      await menu.waitFor({state:'hidden'});
      await page.waitForURL('**/planets/earth?shot='+side.toLowerCase());
      await page.waitForTimeout(touch ? 350 : 2600);
      assert.ok(await canvas.evaluate(el=>el.isConnected));
    }
    if (touch) assert.deepEqual(videos, []);
    assert.deepEqual(errors, []);
    console.log(width, 'Earth picker passed', videos);
    await page.close();
  }
} finally {
  await browser.close();
}
