import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1140, height: 720 };
    const p = await b.newPage({
      baseURL,
      viewport,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /Shader Error|GL_INVALID|Maximum update depth/.test(m.text()))
        errors.push(m.text().slice(0, 330));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (href) => (window.copied = href) },
      }),
    );
    await p.goto('/?scene=eclipse');
    const press = async (name) => {
      const btn = p.getByRole('button', { name, exact: true });
      if (touch) await btn.tap();
      else await btn.click();
    };
    const slider = p.getByRole('slider', { name: 'Eclipse time' });
    await slider.waitFor();
    const canvas = await p.locator('[data-solar-canvas] canvas').elementHandle();
    const shot = async (name) => {
      await p.waitForTimeout(410);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/shadow-' + name + '-' + touch + '.jpg', quality: 95 });
    };
    const center = () =>
      canvas.evaluate(async (c) => {
        const out = document.createElement('canvas');
        out.width = out.height = 1;
        const ctx = out.getContext('2d');
        await new Promise(requestAnimationFrame);
        ctx.drawImage(c, c.width * 0.48, c.height * 0.39, c.width * 0.04, c.height * 0.04, 0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
      });
    const side = (s) => p.locator('[data-perspective="' + s + '"]').waitFor();
    const space = 'Earth’s shadow from space';
    await shot('initial');
    await press(space);
    await side('space');
    await shot('first');
    await slider.focus();
    for (let i = 0; i < 5; i++) await p.keyboard.press('PageUp');
    await shot('peak');
    assert.match(await slider.getAttribute('aria-valuetext'), /Totality.*07:00 UTC/);
    const [x, y] = touch ? [194, 155] : [334, 286];
    if (touch) await p.touchscreen.tap(x, y);
    else await p.mouse.click(x, y);
    await side('earth');
    await shot('moon');
    const dark = await center();
    assert.ok(dark[0] > dark[2] * 1.6 && dark[0] > 20);
    await slider.focus();
    await p.keyboard.press('Home');
    await shot('lit');
    const lit = await center();
    assert.ok(lit[1] > dark[1] * 2 && lit[1] > 60);
    await press(space);
    await side('space');
    if (touch) {
      const dev = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ['touchStart', 90],
        ['touchMove', 258],
        ['touchEnd', 0],
      ])
        await dev.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 340 }] : [] });
    } else {
      await p.mouse.move(530, 170);
      await p.mouse.down();
      await p.mouse.move(530, 335, { steps: 7 });
      await p.mouse.up();
    }
    await press('Copy view link');
    await p.waitForFunction(() => window.copied);
    const link = await p.evaluate(() => copied);
    assert.equal(new URL(link).searchParams.get('shadow'), 'space');
    assert.ok(Math.abs(Number(new URL(link).searchParams.get('roll'))) > 0.5);
    await press('Play');
    await p.waitForFunction(() => Number(document.querySelector('.tycho-eclipse input').value) > 3);
    const before = Number(await slider.inputValue());
    await press('Moon from Earth');
    await side('earth');
    await p.waitForTimeout(380);
    if (touch) await p.touchscreen.tap(195, 350);
    else await p.mouse.click(570, 290);
    await p.locator('.shadow-gestures').waitFor({ state: 'detached' });
    await press('Pause');
    const after = Number(await slider.inputValue());
    assert.ok(after > before);
    assert.ok(await canvas.evaluate((c) => c === document.querySelector('[data-solar-canvas] canvas')));
    await p.goto(link);
    await side('space');
    await shot('turned');
    assert.equal(await slider.inputValue(), '0');
    await press('Back to Tycho');
    assert.equal(await slider.inputValue(), '0');
    assert.deepEqual(errors, []);
    console.log(touch ? 'phone' : 'desktop', { dark, lit, before, after, link });
    await p.close();
  }
} finally {
  await b.close();
}
