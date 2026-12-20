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
    ['tide-lineup','1,0,0,1,1,16,0,0,0,16','/textures/1k/io_diffuse.jpg'],
    ['eclipse','1,0,0,0.052083,1741935000000,3,0','/terrain/tycho.bin'],
  ]) {
    const page = await browser.newPage({
      viewport:{width:390,height:844},hasTouch:true,isMobile:true,baseURL:base.href,
      reducedMotion:scene==='eclipse'||scene==='tide-lineup'?'reduce':'no-preference',
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    const maps = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => {
      const url = new URL(r.request().url());
      if (url.origin !== base.origin) return r.abort();
      if (url.pathname.startsWith('/textures/')) maps.push(url.pathname);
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
    const button = name => page.getByRole('button', { name, exact: true });
    const loaded = file => page.waitForResponse(r => r.url().endsWith('/'+file) && r.ok());
    if (scene === 'tide-lineup') {
      for (const moon of ['io','europa','ganymede'])
        assert.ok(maps.some(path=>path.endsWith('/'+moon+'_diffuse.jpg')));
      assert.ok(maps.every(path=>/\/(io|europa|ganymede)_diffuse\.jpg$|\/skybox\//.test(path)),maps.join(', '));
      const jupiter = loaded('jupiter_diffuse.jpg');
      await button('Follow Europa').tap();
      await jupiter;
      await page.locator('[data-follow="europa"]').waitFor();
    } else if (scene === 'eclipse') {
      await page.getByRole('slider',{name:'Eclipse time'}).waitFor();
      assert.ok(maps.some(path=>path.endsWith('/lro_moon_diffuse.jpg')));
      assert.ok(maps.every(path=>/\/(lro_moon_|earth_|BlackMarble_)/.test(path)),maps.join(', '));
      const mars = loaded('mars_diffuse.jpg');
      await button('Back').tap();
      await mars;
      await page.locator('.overview').waitFor();
    } else {
      assert.deepEqual(maps, []);
      const saturn = loaded('saturn_diffuse.jpg');
      await page.keyboard.press('ArrowUp');
      await saturn;
      await page.waitForTimeout(2500);
      assert.ok(maps.some(path=>path.endsWith('/titan_diffuse.jpg')));
    }
    assert.ok(await canvas.evaluate(el=>el.isConnected));
    if (process.env.SHOTS) await page.screenshot({path:'/tmp/'+scene+'-orbit-'+process.env.SHOTS+'.png'});
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
