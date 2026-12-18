import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = new URL(process.env.BASE_URL ?? 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [scene, pose, asset] of [
    ['kraken','1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0','/scenes/kraken-rock.webp'],
    ['titan','1,0.28,0,1,3,6,12,9,18,0,0','/models/dragonfly.glb'],
  ]) {
    const page = await browser.newPage({
      viewport:{width:390,height:844},hasTouch:true,isMobile:true,baseURL:base.href,
    });
    const errors = [];
    const maps = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => {
      const url = new URL(r.request().url());
      if (url.origin !== base.origin) return r.abort();
      if (/^\/textures\/(1k|2k|skybox)\//.test(url.pathname)) maps.push(url.pathname);
      return r.continue();
    });
    const ready = page.waitForResponse(r => r.url().endsWith(asset) && r.ok());
    await page.goto('/?scene=' + scene + '&viewpoint=' + pose);
    await ready;
    await page.waitForTimeout(2800);
    const canvas = await page.locator('[data-solar-canvas] canvas').elementHandle();
    const bytes = await page.evaluate(() =>
      performance.getEntriesByType('resource').reduce((sum,r) => sum + r.encodedBodySize, 0));
    console.log(scene, bytes, 'bytes', maps.length, 'orbital textures');
    if (process.env.SHOTS) await page.screenshot({path:'/tmp/'+scene+'-'+process.env.SHOTS+'.png'});
    assert.deepEqual(maps, []);
    const texture = page.waitForResponse(r=>r.url().endsWith('/saturn_diffuse.jpg') && r.ok());
    await page.keyboard.press('ArrowUp');
    await texture;
    await page.waitForTimeout(2500);
    assert.ok(await canvas.evaluate(el=>el.isConnected));
    assert.ok(maps.some(path=>path.endsWith('/titan_diffuse.jpg')));
    if (process.env.SHOTS) await page.screenshot({path:'/tmp/'+scene+'-orbit-'+process.env.SHOTS+'.png'});
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
