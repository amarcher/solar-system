import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
try {
  for (const touch of [false, true]) {
    const p = await b.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.goto(new URL('/?observation=terra', base).href);
    const slider = p.getByRole('slider', { name: 'Compare Gulf Coast images' });
    await slider.waitFor();
    const shot = async (name) => {
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/terra' + name + touch + '.jpg', quality: 95 });
    };
    await shot('');
    const press = async (name) => {
      const a = p.getByRole('button', { name, exact: true });
      if (touch) await a.tap();
      else await a.click();
    };
    const width = p.viewportSize().width,
      height = p.viewportSize().height;
    const pc = async () => Number(await slider.getAttribute('aria-valuenow'));
    const zoom = async () => Number(await p.locator('.terra').getAttribute('data-zoom'));
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      const move = (type, ...xs) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: xs.map((x, id) => ({ x, y: height / 2, id })),
        });
      await move('touchStart', width / 2);
      await move('touchMove', width * 0.7);
      await move('touchEnd');
      await p.waitForTimeout(160);
      assert.ok(Math.abs((await pc()) - 70) <= 1);
      await move('touchStart', 125, 220);
      await move('touchMove', 55, 290);
      await move('touchEnd');
      await p.waitForTimeout(160);
    } else {
      await p.mouse.move(width / 2, height / 2);
      await p.mouse.down();
      await p.mouse.move(width * 0.68, height / 2, { steps: 7 });
      await p.mouse.up();
      assert.equal(await pc(), 68);
      await p.mouse.wheel(0, -400);
      await p.waitForTimeout(180);
    }
    assert.ok((await zoom()) > 1.5);
    await shot('zoom');
    const boxes = await p
      .locator('.terra__layer img')
      .evaluateAll((imgs) =>
        imgs.map((el) => [
          el.naturalWidth,
          el.naturalHeight,
          ...Object.values(el.getBoundingClientRect().toJSON()),
        ]),
      );
    assert.equal(boxes[0][0], 2877);
    assert.deepEqual(boxes[0], boxes[1]);
    await press('February 24, 2000');
    assert.equal(await pc(), 100);
    await press('November 30, 2026');
    assert.equal(await pc(), 0);
    await press('Compare both years');
    assert.equal(await pc(), 50);
    await slider.focus();
    await p.keyboard.press('ArrowLeft');
    assert.equal(await pc(), 45);
    await press('Fit both photographs');
    assert.ok((await zoom()) < 1);
    await press('About Terra’s photographs');
    await p.locator('#terra-note').waitFor();
    await p.keyboard.press('Escape');
    await press('Back to story');
    assert.match(await p.locator('.news-reader h2').innerText(), /Terra/);
    await press('Compare Terra’s Gulf Coast images');
    await slider.waitFor();
    await p.goto(new URL('/planets/earth', base).href);
    await p.waitForLoadState('networkidle');
    await p.getByRole('button', { name: 'Explore scenes at Earth' }).waitFor();
    if (touch) await p.touchscreen.tap(24, 125);
    else await p.mouse.move(250, 120);
    await press('Explore scenes at Earth');
    await press('Terra · 2000–2026');
    await slider.waitFor();
    await p.route('**/scenes/terra/2000.jpg', (r) => r.abort());
    await p.goto(new URL('/?observation=terra', base).href);
    await p.locator('.terra [role=status] a').waitFor();
    assert.equal(await slider.count(), 0);
    await press('Back to story');
    await p.locator('.news-reader h2').waitFor();
    assert.deepEqual(errors, []);
    console.log('compared photos and returned', touch);
    await p.close();
  }
} finally {
  await b.close();
}
