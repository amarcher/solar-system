import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = new URL(process.argv[2] || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 690 },
      isMobile: touch,
      hasTouch: touch,
    });
    p.setDefaultTimeout(10000);
    const errors = [],
      tiles = new Set();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (u.pathname.startsWith('/scenes/curiosity/')) tiles.add(u.pathname);
      return r.continue();
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = async (name) => (touch ? button(name).tap() : button(name).click());
    const image = p.locator('.curiosity__image');
    const settle = async () => {
      await image.waitFor();
      await image.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
    };
    const shot = async (name) => {
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/mars-' + name + touch + '.jpg', quality: 96 });
    };
    await p.goto('/planets/mars');
    await press('Explore scenes at Mars');
    await press('Curiosity’s panorama');
    await settle();
    const initial = tiles.size;
    assert.ok(initial > 1 && initial < 18);
    await shot('open');
    await p.waitForFunction(() => document.querySelector('.curiosity').dataset.idle === 'true');
    await p.waitForTimeout(350);
    await shot('clear');
    const zoom = () => p.locator('.curiosity').getAttribute('data-zoom').then(Number);
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type, d] of [
        ['touchStart', 35],
        ['touchMove', 55],
        ['touchMove', 98],
        ['touchEnd', 0],
      ])
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: 195 - d, y: 390, id: 1 },
                { x: 195 + d, y: 390, id: 2 },
              ]
            : [],
        });
    } else {
      await p.mouse.move(452, 310);
      await p.mouse.wheel(0, -280);
      await p.mouse.wheel(0, -260);
    }
    await p.waitForFunction(() => Number(document.querySelector('.curiosity').dataset.zoom) > 1.5);
    await settle();
    await shot('detail');
    const strip = p.locator('.curiosity__strip');
    const box = await strip.boundingBox();
    const go = async (x) =>
      touch ? p.touchscreen.tap(x, box.y + box.height * 0.44) : p.mouse.click(x, box.y + box.height * 0.44);
    await go(box.x + box.width * 0.9);
    await settle();
    assert.ok(Number(await strip.getAttribute('aria-valuenow')) > 85);
    await shot('east');
    await press('Recenter panorama');
    await p.waitForFunction(() => Number(document.querySelector('.curiosity').dataset.zoom) === 1);
    await press('About this panorama');
    assert.match(await p.locator('#mars-credit').innerText(), /PIA26807/);
    await p.keyboard.press('Escape');
    await image.waitFor();
    await p.keyboard.press('Escape');
    await button('Open Curiosity panorama').waitFor();
    await press('Close news');
    await button('Explore scenes at Mars').waitFor();
    await p.goto('/?observation=curiosity');
    await settle();
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(
      () => Number(document.querySelector('.curiosity__strip').getAttribute('aria-valuenow')) > 44,
    );
    await p.mouse.move(100, 200);
    await press('Back to story');
    await button('Open Curiosity panorama').waitFor();
    assert.ok(!p.url().includes('observation'));
    assert.deepEqual(errors, []);
    console.log({ touch, initial, visited: tiles.size, errors });
    await p.close();
  }
} finally {
  await browser.close();
}
