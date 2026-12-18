import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const roman of [true, false])
    for (const touch of [false, true]) {
      const id = roman ? 'galactic-center' : 'orion';
      const telescope = roman ? 'Roman' : 'Hubble';
      const file = roman ? 'galactic_center_2k.jpg' : 'heic0601a.jpg';
      const viewport = touch ? { width: 390, height: 844 } : { width: 1120, height: 740 };
      const p = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
      p.setDefaultTimeout(9000);
      const errors = [];
      p.on('pageerror', (err) => errors.push(err.stack || err.message));
      await p.route('**/*', (r) =>
        new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
      );
      const downloads = [];
      p.on('request', (r) => {
        if (r.url().endsWith(file)) downloads.push(r.url());
      });
      await p.goto('http://localhost:4318/?atlas=' + id);
      const dialog = p.getByRole('dialog', {
        name: roman ? 'Galactic center sky map' : 'Orion Nebula sky map',
      });
      await dialog.waitFor();
      const x = viewport.width / 2,
        y = viewport.height / 2;
      const ring = dialog.locator('.atlas__ring');
      const offset = () =>
        ring.evaluate((el) => el.getBoundingClientRect().left + el.offsetWidth / 2 - innerWidth / 2);
      const wait = async (min, max) =>
        p.waitForFunction(
          ([min, max]) => {
            const el = document.querySelector('.atlas__ring');
            const dx = el.getBoundingClientRect().left + el.offsetWidth / 2 - innerWidth / 2;
            return dx > min && dx < max;
          },
          [min, max],
        );
      await p.waitForLoadState('networkidle');
      await p.waitForFunction(
        () => getComputedStyle(document.querySelector('.atlas header')).opacity === '0',
      );
      assert.ok(p.url().includes('atlas=' + id));
      const client = await p.context().newCDPSession(p);
      const gesture = (type, ...positions) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: positions.map((x, id) => ({ x, y, id })),
        });
      if (touch) {
        await gesture('touchStart', x);
        await gesture('touchMove', x + 40);
        await gesture('touchEnd');
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + 40, y, { steps: 5 });
        await p.mouse.up();
      }
      await wait(35, 45);
      await p.waitForFunction(
        () => getComputedStyle(document.querySelector('.atlas header')).opacity === '1',
      );
      const moved = await offset();
      if (touch) {
        await gesture('touchStart', x - 38, x + 38);
        await gesture('touchMove', x - 65, x + 65);
        await gesture('touchEnd');
      } else await p.mouse.wheel(0, -220);
      await wait(55, 85);
      console.log(touch ? 'Touch' : 'Mouse', moved, await offset());
      await dialog.getByRole('button', { name: 'Center target' }).click();
      await wait(-1, 1);
      assert.equal(downloads.length, 0);
      const open = dialog.getByRole('button', { name: 'Open ' + telescope + ' mosaic' });
      const footer = dialog.locator('footer');
      if (!touch) {
        await p.route('**/' + file, (r) => r.abort(), { times: 1 });
        await open.click();
        await dialog.getByRole('alert').waitFor();
        assert.equal(await footer.count(), 0);
      }
      if (touch) await open.tap();
      else await open.click();
      await footer.waitFor();
      assert.match(await footer.innerText(), roman ? /NASA, STScI, Caltech/ : /Orion Treasury Project Team/);
      await p.waitForTimeout(1850);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/' + telescope + '-' + touch + '.jpg', quality: 94 });
      const frame = () => p.locator('[data-solar-canvas] canvas').first().screenshot();
      const original = await frame();
      if (touch) {
        await gesture('touchStart', x - 38, x + 38);
        await gesture('touchMove', x - 70, x + 70);
        await gesture('touchEnd');
      } else await p.mouse.wheel(0, -250);
      await p.waitForTimeout(250);
      assert.ok(!original.equals(await frame()), 'Mosaic did not zoom');
      const zoomed = await frame();
      if (touch) {
        await gesture('touchStart', x);
        await gesture('touchMove', x + 50);
        await gesture('touchEnd');
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + 50, y, { steps: 5 });
        await p.mouse.up();
      }
      await p.waitForTimeout(150);
      assert.ok(!zoomed.equals(await frame()), 'Mosaic did not pan');
      if (roman) {
        await dialog.getByRole('button', { name: 'Locate Sagittarius A*' }).click();
        await dialog.locator('.atlas__core').waitFor();
        const location = await ring.boundingBox();
        assert.ok(
          Math.abs(location.x + location.width / 2 - x) < 2 &&
            Math.abs(location.y + location.height / 2 - y) < 2,
        );
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/roman-core-' + touch + '.jpg', quality: 94 });
        await dialog.locator('.atlas__core').waitFor({ state: 'hidden' });
        assert.ok(p.url().includes('image=roman'));
      }
      await p.keyboard.press('Escape');
      await footer.waitFor({ state: 'detached' });
      await open.waitFor();
      await wait(-1, 1);
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      await p.waitForURL((url) => !url.searchParams.has('atlas'));
      if (roman) {
        await p.goto('http://localhost:4318/?atlas=galactic-center&image=roman');
        await footer.waitFor();
        await p.keyboard.press('Escape');
        await p.waitForURL((url) => !url.searchParams.has('image'));
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
} finally {
  await browser.close();
}
