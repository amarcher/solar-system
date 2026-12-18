import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!scene.getObjectByName('Dragonfly LV')) return;
          window.pose = eye.position.toArray();
        };
      });
    });
    await p.goto('/?scene=titan', { waitUntil: 'networkidle' });
    const run = (n) =>
      p.evaluate(async (n) => {
        const poses = [];
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 24;
          await new Promise(requestAnimationFrame);
          poses.push(window.pose);
        }
        return poses;
      }, n);
    const original = (await run(touch ? 8 : 176)).at(-1);
    const cdp = await p.context().newCDPSession(p);
    const x = touch ? 60 : 170,
      y = touch ? 423 : 320;
    const mark = async () => {
      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await p.waitForTimeout(615);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await p.mouse.click(x, y, { button: 'right' });
    };
    const button = p.getByRole('button', { name: 'Fly to this spot' });
    await mark();
    await button.waitFor();
    assert.deepEqual((await run(4)).at(-1), original);
    await p.keyboard.press('Escape');
    await button.waitFor({ state: 'hidden' });
    await mark();
    await button.waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/dune-mark-' + touch + '.jpg', quality: 95 });
    if (touch) await button.tap();
    else await button.click();
    await button.waitFor({ state: 'hidden' });
    const journey = await run(touch ? 6 : 300);
    console.log({ touch, original, first: journey[0], last: journey.at(-1) });
    assert.ok(journey.at(-1)[0] < -2);
    assert.deepEqual(journey.at(-1), journey.at(-4));
    if (!touch) assert.ok(journey.some((a) => a[0] < -1 && a[0] > journey.at(-1)[0] + 1));
    await p.keyboard.press('Escape');
    assert.deepEqual((await run(6)).at(-1), original);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
