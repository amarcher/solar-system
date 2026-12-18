import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = 'http://localhost:4318';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const gold of [false, true]) for (const touch of [false, true]) {
    const p = await b.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 740 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.goto(gold ? '/?observation=escapade' : '/?observation=clipper-earth');
    const reader = p.getByRole('dialog', { name: 'NASA news' });
    const split = reader.getByRole('slider');
    const press = async (name) => {
      const button = reader.getByRole('button', { name, exact: true });
      return touch ? button.tap() : button.click();
    };
    await split.waitFor();
    const size = await reader
      .locator('.clipper img')
      .first()
      .evaluate(async (img) => {
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      });
    assert.deepEqual(size, gold ? [2000, 1999] : [1600, 900]);
    if (gold) assert.deepEqual(await reader.locator('.clipper img').last().evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }), [2160, 1705]);
    const box = await split.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    if (touch) {
      const session = await p.context().newCDPSession(p);
      const finger = (type, x) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y, id: 1 }] : [] });
      await finger('touchStart', x);
      for (let i = 1; i <= 12; i++) await finger('touchMove', x + (i * box.width) / 40);
      await finger('touchEnd');
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + box.width * 0.3, y, { steps: 12 });
      await p.mouse.up();
    }
    const value = Number(await split.inputValue());
    console.log(touch ? 'touch' : 'mouse', 'dragged to', value);
    assert.ok(value >= 78 && value <= 83);
    await split.press('End');
    assert.equal(await split.inputValue(), '100');
    const left = await reader.locator('.clipper__disk').screenshot();
    await press(gold ? 'Visible' : 'Longer wavelength');
    assert.equal(await split.inputValue(), '0');
    const right = await reader.locator('.clipper__disk').screenshot();
    assert.notDeepEqual(left, right);
    await press('Compare both views');
    assert.equal(await split.inputValue(), '50');
    await press(gold ? 'About the VISIONS images' : 'About the infrared scan');
    await p.locator('#clipper-note:popover-open').waitFor();
    await p.keyboard.press('Escape');
    await split.waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: (gold ? '/tmp/escapade-' : '/tmp/clipper-') + touch + '.png' });
    if (touch) await press('Back to story');
    else await p.keyboard.press('Escape');
    await reader.locator('h2').waitFor();
    assert.equal(new URL(p.url()).searchParams.has('observation'), false);
    await press(gold ? 'Compare visible and infrared images of Earth' : 'Compare infrared images of Earth');
    await split.waitFor();
    await press('Back to story');
    await press(gold ? 'Explore Mars' : 'Explore Europa');
    await p.waitForURL(gold ? '**/planets/mars' : '**/planets/jupiter/moons/europa');
    await p.goBack();
    await reader.locator('h2').waitFor();
    if (gold) {
      const missing = touch ? '**/escapade-ir-20261109.jpg' : '**/escapade-20261109.jpg';
      await p.route(missing, route => route.abort());
      await p.goto('/?observation=escapade');
      await reader.getByText('Image unavailable.', {exact:false}).waitFor();
      assert.equal(await split.count(), 0);
      await p.unroute(missing);
      await press('Back to story');
      await press('Compare visible and infrared images of Earth');
      await split.waitFor();
      await reader.locator('.clipper img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
