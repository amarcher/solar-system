// Choose an off-centre spot on a tilted, textured Earth. Compare the mark
// projected from its stored coordinates against the original screen tap.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : process.platform === 'darwin'
      ? ['--use-angle=metal']
      : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [1080, 720],
    [390, 844],
    [844, 390],
  ]) {
    const touch = width < 900;
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 30000 : 6500);
    if (process.env.SOFTWARE_RENDERING)
      await page.addInitScript(() => localStorage.setItem('graphics-quality', 'smooth'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /THREE|shader|React/i.test(m.text())) errors.push(m.text().slice(0, 260));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      // Freeze the original *matrices* for comparison, not the clock.
      window.addEventListener(
        'pointerdown',
        () => {
          if (window.globe) window.atPress = { body: globe.matrixWorld.clone(), camera: eye.clone() };
        },
        true,
      );
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_, scene, camera) => {
          const axis = scene.getObjectByName('planet-axis-earth');
          if (!axis) return;
          window.globe = axis.children.find((o) => o.userData.destination?.id === 'earth');
          window.eye = camera;
          window.framesSeen = (window.framesSeen || 0) + 1;
          const pin = scene.getObjectByName('earth-site-pin');
          if (pin && window.atPress) {
            const p = pin.position.clone().applyMatrix4(atPress.body).project(atPress.camera);
            const distance = pin.getWorldPosition(camera.position.clone()).project(camera).distanceTo(p);
            window.shift = Math.max(window.shift || 0, distance);
            window.pin = { x: ((1 + p.x) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 };
          } else window.pin = null;
        };
      });
    });
    await page.clock.setFixedTime(new Date('2026-12-17T05:30:00Z'));
    // Software rendering can take longer than the idle timer to compile
    // the next scene. Wake the dock by moving or tapping on empty space.
    if (process.env.SOFTWARE_RENDERING) {
      // Idle can start during any slow GPU upload. Respond to the
      // actual hidden state at action time, including on browser Back.
      await page.addLocatorHandler(page.locator('.overview[data-idle]'), async () => {
        if (touch) await page.touchscreen.tap(30, height / 2);
        else await page.mouse.move(30, height / 2);
      });
    }
    const press = (b) => (touch ? b.tap() : b.click());
    const button = (name) => page.getByRole('button', { name });
    const shot = async (tag) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/site-' + width + tag + '.jpg', quality: 95 });
    };
    try {
      await page.goto('/planets/earth?shot=day', { waitUntil: 'networkidle' });
      const scene = button('Explore scenes at Earth');
      await scene.waitFor();
      await page.waitForFunction(() => !!window.globe);
      await page.waitForTimeout(touch ? 400 : 2900);
      const x = Math.round(width * 0.55),
        y = Math.round(height * 0.43);
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y, { delay: 130 });
      const sky = button(/^Sky here/);
      await sky.waitFor();
      // The panel slides up 8px. Its scroll bounds only describe the
      // settled layout after that transition. The globe keeps rotating.
      await page
        .locator('.world-scenes[open] > div')
        .evaluate((panel) => Promise.all(panel.getAnimations().map((animation) => animation.finished)));
      const snapshot = await page.waitForFunction((touch) => {
        if (window.pin && (touch || window.shift > 0.04)) return { pin: window.pin, shift: window.shift };
      }, touch);
      const { pin, shift } = await snapshot.jsonValue();
      await shot('pin');
      if (!touch) assert.ok(shift > 0.04, 'expected a rotating globe');
      const coordinates = await page.locator('.world-scenes__coords').innerText();
      console.log({ width, x, y, pin, coordinates });
      assert.ok(pin && Math.hypot(pin.x - x, pin.y - y) < 2, 'wrong spot');
      assert.ok(
        await page
          .locator('.world-scenes')
          .evaluate((d) => d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight),
      );
      await press(sky);
      const site = button(coordinates);
      const verifySite = async () => {
        const pin = page.locator('.overview[data-sky] .observer-picker__toggle');
        await pin.waitFor({ state: 'attached' });
        const label = await pin.getAttribute('aria-label');
        assert.ok(label.includes(coordinates), 'Site changed to ' + label);
        await site.click({ trial: true });
      };
      await verifySite();
      assert.equal(new URL(page.url()).search, '');
      const entry = await page.evaluate(() => history.state);
      assert.ok(entry.skySite && !('latitude' in entry) && !('longitude' in entry));
      await page.waitForTimeout(500);
      await shot('sky');
      await press(button('Find in sky'));
      const candidate = button(/^Find (Jupiter|Venus|Mars|Mercury|Uranus|Neptune|Saturn),/).first();
      const name = (await candidate.getAttribute('aria-label')).split(',')[0].slice(5);
      await press(candidate);
      const fly = button('Fly to ' + name + ' in the Orrery');
      await press(fly);
      await page.waitForURL('**/planets/' + name.toLowerCase());
      await page.waitForTimeout(touch ? 150 : 2150);
      if (touch) {
        await press(button('Explore scenes at ' + name));
        const menu = page.locator('.world-scenes[open]');
        assert.ok(await menu.evaluate((d) => d.scrollWidth <= d.clientWidth), 'return icon overflow');
        await press(button('Return to my sky'));
      } else await press(button('Go back'));
      await verifySite();
      await press(site);
      await press(button('Back to globe'));
      await scene.waitFor();
      await page.goForward();
      await verifySite();
      await page.goBack();
      await scene.waitFor();
      await press(scene);
      await press(button('Local sky'));
      await button(/Greenwich/).click({ trial: true });
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(
        await page.evaluate(() => ({
          observer: document.querySelector('.observer-picker__toggle')?.getAttribute('aria-label'),
          marker: history.state?.skySite,
          frames: window.framesSeen,
          globe: !!window.globe,
          press: !!window.atPress,
          shift: window.shift,
          pin: window.pin,
          idle: !!document.querySelector('.overview[data-idle]'),
        })),
      );
      await shot('error');
      console.log(page.url(), await page.locator('body').innerText(), errors);
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
