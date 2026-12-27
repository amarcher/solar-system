// Built app, both with WebXR missing and with no immersive modes.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4498');
const browser = process.env.WEBKIT ? await webkit.launch() : await chromium.launch({
  channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL: base.origin, serviceWorkers: 'block', isMobile: phone, hasTouch: phone,
      viewport: phone ? {width:390,height:844} : {width:1440,height:900},
    });
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack || error.message));
    await page.addInitScript(noXR => {
      const xr = noXR ? undefined : Object.assign(new EventTarget(), {isSessionSupported: async () => false});
      Object.defineProperty(navigator,'xr',{value:xr});
    },phone);
    const path = phone
      ? 'scene=orbit&moon=europa&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1'
      : 'scene=kraken&rain=1&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0';
    await page.goto('/ar?' + path);
    await page.locator('.arrival img').evaluate(img=>img.decode());
    assert.equal(await page.locator('canvas').count(),0);
    assert.equal(await page.locator('h1').innerText(),phone?'Europa':'Kraken Mare');
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/ArApp-'))), false);
    const link = page.getByRole('link',{name:'Explore here'});
    if (phone) await link.tap();
    else await link.press('Enter');
    await page.locator('.pilot').waitFor({state:'attached'});
    await page.locator('[data-solar-canvas] canvas').first().waitFor();
    await page.locator('[data-solar-canvas] > [data-flight-entry], [data-solar-canvas] > [data-titan-entry]').first().waitFor({state:'detached'});
    const url = new URL(page.url());
    assert.equal(url.pathname,phone?'/planets/jupiter/moons/europa':'/');
    await page.waitForTimeout(1400);
    assert.equal(url.searchParams.get('viewpoint'),new URLSearchParams(path).get('viewpoint'));
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+(phone?'europa':'kraken')+'-live.png'});
    if (!phone) {
      await page.mouse.click(720, 450);
      await page.getByRole('button', {name:'Resume', exact:true}).waitFor();
      await page.getByRole('button', {name:'More', exact:true}).click();
      await page.getByRole('button', {name:'Stop the rain', exact:true}).waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(phone?'Europa touch':'Kraken keyboard',url.pathname,'live');
    await page.goBack();
    await link.waitFor();
    await page.close();
  }
} finally {
  await browser.close();
}
