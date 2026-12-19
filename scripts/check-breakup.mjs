import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 700 },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update/.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(9000);
    let fail = touch;
    await p.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== baseURL) return r.abort();
      if (fail && url.pathname.endsWith('ice-moon.bin')) {
        fail = false;
        return r.abort();
      }
      return r.continue();
    });
    const press = async (name) => p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    await p.goto(touch ? '/planets/saturn?breakup=1' : '/planets/saturn');
    if (!touch) {
      await p.waitForTimeout(1400);
      await p.mouse.move(300, 300);
      await press('Explore scenes at Saturn');
      if (process.env.SHOTS) await p.waitForTimeout(650);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ice-menu.jpg' });
      await press('Watch a moon break apart');
    } else {
      await press('Retry ice moon');
      await press('Resume breakup');
    }
    const slider = p.getByRole('slider');
    await slider.waitFor();
    const time = async () => Number(await slider.inputValue());
    const image = () =>
      p.screenshot({
        clip: { x: 0, y: 100, width: p.viewportSize().width, height: p.viewportSize().height - 200 },
      });
    assert.equal(new URL(p.url()).searchParams.get('breakup'), '1');
    await p.waitForTimeout(900);
    assert.ok((await time()) > 0);
    await press('Pause breakup');
    await press('Follow two pieces');
    await slider.press('End');
    await p.waitForTimeout(350);
    assert.equal(await time(), 180);
    const debris = await image();
    await p.waitForTimeout(300);
    assert.ok(debris.equals(await image()));
    await press('Move farther from Saturn');
    assert.equal(await time(), 180);
    await p.waitForTimeout(450);
    assert.ok(!debris.equals(await image()));
    const { width, height } = p.viewportSize();
    if (touch) await p.touchscreen.tap(width / 2, height / 2);
    else await p.mouse.click(width / 2, height / 2);
    await p.waitForTimeout(350);
    assert.ok(debris.equals(await image()), 'comparison failed to return to the same frame');
    await press('Restart experiment');
    await p.waitForTimeout(450);
    assert.ok((await time()) < 15);
    await press('Back to ring ice');
    assert.equal(new URL(p.url()).searchParams.has('breakup'), false);
    await press('Watch a moon break apart');
    await slider.waitFor();
    if (touch) {
      await p.waitForTimeout(450);
      assert.equal(await time(), 0);
    }
    await press('Back to ring ice');
    await press('Back to Saturn');
    await p.locator('.ice-view').waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    console.log({ touch }, 'breakup, pause, compare, replay, exit passed');
    await p.close();
  }
} finally {
  await browser.close();
}
