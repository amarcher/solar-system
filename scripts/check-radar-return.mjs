// A second radar request used to expose a black modal on Back. Hold it
// indefinitely so a fast localhost response can't hide the regression.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4408');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = process.env.WEBKIT ? await webkit.launch() : await chromium.launch({channel:'chrome'});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL:base.origin, serviceWorkers:'block', hasTouch:touch, isMobile:touch,
      viewport:touch ? {width:390,height:844} : {width:960,height:600},
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let requests = 0;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname !== '/scenes/PIA17655.jpg') return route.continue();
      if (++requests > 1) return;
      const response = await route.fetch();
      return route.fulfill({response, headers:{...response.headers(),'cache-control':'no-store'}});
    });
    const press = async name => {
      const button = page.getByRole('button',{name, exact:true});
      if (touch) await button.tap();
      else await button.click();
    };
    await page.goto('/?observation=cassini');
    const image = page.locator('.dragonfly-map__radar img');
    await image.evaluate(el => el.decode());
    await press('Zoom into Kraken Mare');
    await page.locator('.dragonfly-map[data-view=kraken]').waitFor();
    await press('Fly over Kraken Mare');
    await page.locator('.dragonfly-map').waitFor({state:'detached'});
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      window.firstMapFrame = new Promise(resolve => {
        function check() {
          const map = document.querySelector('.dragonfly-map[open]');
          if (!map) return requestAnimationFrame(check);
          const plate = map.querySelector('img');
          resolve([map.dataset.view, plate?.naturalWidth, !!map.querySelector('[role=status]')]);
        }
        requestAnimationFrame(check);
      });
    });
    await page.goBack({waitUntil:'commit'});
    await image.waitFor({state:'attached'});
    const frame = await page.evaluate(()=>window.firstMapFrame);
    assert.deepEqual(frame, ['kraken', 1920, false]);
    assert.equal(requests, 1);
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch' : 'Mouse', 'first restored frame', frame, 'requests', requests);
    await page.close();
  }
} finally {
  await browser.close();
}
