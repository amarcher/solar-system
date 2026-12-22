import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.argv[2] ?? 'http://localhost:4326';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 680 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(9000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    await p.goto('/planets/saturn?pan=1');
    const press = (label) => {
      const b = p.getByRole('button', { name: label, exact: true });
      return touch ? b.tap() : b.click();
    };
    const { width, height } = p.viewportSize();
    const tap = () =>
      touch ? p.touchscreen.tap(width / 2, height / 2) : p.mouse.click(width / 2, height / 2);
    const image = () => p.screenshot({ clip: { x: 0, y: 120, width, height: height - 240 } });
    await p.getByRole('button', { name: 'Back to ring ice' }).waitFor();
    if (!touch) await press('Pause drift');
    await p.waitForTimeout(800);
    const paused = await image();
    await p.waitForTimeout(400);
    assert.ok(paused.equals(await image()), 'paused image drift');
    await tap();
    await p.getByRole('button', { name: 'Restore Pan’s gravity' }).waitFor();
    await p.waitForTimeout(1100);
    assert.ok(!paused.equals(await image()), 'toggle did not affect rendered image');
    await tap();
    await p.waitForTimeout(1100);
    assert.ok(paused.equals(await image()), 'did not restore held model');
    await press('Trace ice near Pan');
    await p.waitForURL(url => url.searchParams.get('icePaths') === '1');
    await p.waitForTimeout(600);
    const held = await image();
    assert.ok(!held.equals(paused));
    await tap();
    await p.waitForTimeout(1100);
    assert.ok(!held.equals(await image()));
    await tap();
    await p.waitForTimeout(1100);
    assert.ok(held.equals(await image()), 'ice paths moved during comparison');
    await press('See Cassini’s photograph of Pan');
    await press('Back to ice paths');
    await press('Back to Pan’s wakes');
    await p.waitForURL(url => !url.searchParams.has('icePaths'));
    await press('See Cassini’s photograph of Pan');
    await p.getByRole('button', { name: 'Find Pan in the photograph' }).waitFor();
    await p.waitForTimeout(250);
    const full = await image();
    assert.ok(!paused.equals(full));
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/pan-photo-' + touch + '.jpg', quality: 95 });
    if (touch) {
      const session = await p.context().newCDPSession(p);
      const pinch = (type, span) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: span
            ? [-1, 1].map((sign, id) => ({ id, x: width / 2 + sign * span, y: height / 2 }))
            : [],
        });
      await pinch('touchStart', 40);
      await pinch('touchMove', 90);
      await pinch('touchEnd', 0);
      await session.detach();
      await p.getByRole('button', { name: 'Show both views' }).waitFor();
    } else await press('Find Pan in the photograph');
    await p.waitForTimeout(300);
    assert.ok(!full.equals(await image()));
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/pan-close-' + touch + '.jpg', quality: 95 });
    const ready = (name) => p.getByRole('button', { name, exact: true }).waitFor();
    const heldPan = await image();
    let release;
    const loading = new Promise(resolve => { release = resolve; });
    const slow = async route => { await loading; await route.continue(); };
    await p.route('**/PIA21056.jpg', slow);
    const requested = p.waitForRequest('**/PIA21056.jpg');
    await press('Daphnis up close');
    await requested;
    await p.waitForTimeout(350);
    assert.ok(heldPan.equals(await image()), 'lost Pan before Daphnis loaded');
    release();
    await ready('Find Daphnis');
    await p.unroute('**/PIA21056.jpg', slow);
    await p.waitForTimeout(280);
    const moon = await image();
    assert.ok(!moon.equals(full));
    await tap();
    await ready('Show the Keeler Gap');
    await p.waitForTimeout(250);
    assert.ok(!moon.equals(await image()));
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ring287/moon-' + touch + '.png' });
    if (touch) {
      const input = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ['touchStart', 310],
        ['touchMove', 155],
        ['touchEnd', 0],
      ])
        await input.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: height / 2 }] : [] });
      await input.detach();
    } else await p.keyboard.press('ArrowRight');
    await ready('Inspect the wave shadows');
    await p.waitForURL((url) => url.searchParams.get('ringPhoto') === 'shadows');
    const share = p.url();
    await press('Inspect the wave shadows');
    await ready('Show the full shadow photograph');
    await p.waitForTimeout(300);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ring287/shadow-' + touch + '.png' });
    const crop = await image();
    await press('Explore Daphnis’s waves in 3D');
    await ready('Raise the Sun');
    await p.waitForTimeout(400);
    const low = await image();
    assert.ok(!low.equals(crop));
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ring288/low-' + touch + '.png' });
    await tap();
    await ready('Lower the Sun');
    await p.waitForURL((url) => url.searchParams.get('waveSun') === 'high');
    await p.waitForTimeout(touch ? 150 : 1600);
    assert.ok(!low.equals(await image()), 'Sun left the shadows unchanged');
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ring288/high-' + touch + '.png' });
    await press('Lower the Sun');
    await ready('Raise the Sun');
    await p.keyboard.press('ArrowUp');
    await press('Back to the photograph');
    await ready('Show the full shadow photograph');
    await p.waitForTimeout(300);
    assert.ok(crop.equals(await image()), 'lost Cassini crop');
    assert.equal(new URL(p.url()).searchParams.has('waveSun'), false);
    await press('Back to Pan’s wakes');
    await p.waitForTimeout(300);
    assert.ok(paused.equals(await image()), 'photo changed the held ring view');
    await press('Resume drift');
    await p.waitForTimeout(400);
    assert.ok(!paused.equals(await image()), 'motion did not resume');
    await press('Back to ring ice');
    assert.equal(new URL(p.url()).searchParams.has('pan'), false);
    await press('Show Pan’s wakes');
    await p.waitForURL((url) => url.searchParams.get('pan') === '1');
    await press('Back to ring ice');
    await press('Back to Saturn');
    await p.locator('.ice-view').waitFor({ state: 'detached' });
    await p.goto(share);
    await ready('Inspect the wave shadows');
    await press('Daphnis up close');
    await ready('Find Daphnis');
    await press('Pan’s wakes');
    await ready('Find Pan in the photograph');
    assert.deepEqual(errors, []);
    console.log('Shared Pan view, held frame, gravity toggles, motion and navigation passed', { touch });
    await p.close();
  }
} finally {
  await browser.close();
}
