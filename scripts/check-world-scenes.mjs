import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mobile of [true, false]) {
    const p = await b.newPage({
      baseURL: 'http://localhost:4318',
      viewport: mobile ? { width: 390, height: 844 } : { width: 1180, height: 750 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(7500);
    const errors = [];
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          const other = scene.getObjectByName('planet-axis-uranus');
          const host = scene.getObjectByName('planet-axis-saturn');
          if (!other || !host || !eye.isPerspectiveCamera) return;
          const scale = (o) => o.getWorldScale(o.position.clone()).x;
          window.scaleRatio = scale(other) / scale(host);
          window.reveal = eye.userData.solarReveal;
          window.saturnRadius = host.position.clone().setFromMatrixPosition(host.matrixWorld)
            .applyMatrix4(eye.matrixWorldInverse).z * -1 / eye.projectionMatrix.elements[5];
        };
      });
    });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
    );
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = async (name) => (mobile ? button(name).tap() : button(name).click());
    const fly = p.locator('.pilot');
    const dialog = p.locator('.world-scenes[open]');
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/world-' + mobile + name + '.jpg', quality: 93 });
    };
    await p.goto('/planets/saturn/moons/titan?scene=orbit');
    await fly.waitFor({ state: 'attached' });
    await p.waitForFunction(() => Math.abs(window.scaleRatio - 0.12) < 0.002);
    // Titan → Saturn's moons → Saturn in its solar orbit. Widening
    // the frame keeps the same navigation entry until we leave Saturn.
    await p.waitForTimeout(1800);
    const local = await p.evaluate(() => window.saturnRadius);
    await p.keyboard.press('ArrowUp');
    await button('Pull back').waitFor();
    await p.waitForTimeout(1700);
    const system = await p.evaluate(() => window.saturnRadius);
    assert.ok(system > local && await p.evaluate(() => window.reveal === 0));
    await p.keyboard.press('ArrowUp');
    await p.waitForFunction(() => Math.abs(window.scaleRatio - 1) < 0.002 && window.reveal > .998);
    await p.keyboard.press('ArrowDown');
    await p.waitForFunction(() => window.reveal < .002);
    await p.keyboard.press('Escape');
    await p.waitForFunction(r => Math.abs(window.saturnRadius - r) < .1, local);
    await p.waitForFunction(() => Math.abs(window.scaleRatio - 0.12) < 0.002);
    await p.keyboard.press('Escape');
    await button('Explore scenes at Titan').waitFor();
    await p.goto('/planets/mars/moons/phobos');
    await press('Orbit Phobos');
    await fly.waitFor({ state: 'attached' });
    await p.keyboard.press('Escape');
    await button('Orbit Phobos').waitFor();
    console.log('Deep link, pullback, Phobos passed');
    for (const [path, name, feature, id] of [
      ['jupiter/moons/io', 'Io', 'Volcanic plains', 'io-plains'],
      ['jupiter/moons/callisto', 'Callisto', 'Impact basin', 'callisto-basin'],
      ['jupiter/moons/ganymede', 'Ganymede', 'Grooved ice', 'ganymede-grooves'],
      ['jupiter/moons/io', 'Io', 'Io’s volcanoes', 'io-heat'],
      ['jupiter/moons/io', 'Io', 'Io crosses Jupiter', 'io-transit'],
      ['jupiter/moons/europa', 'Europa', 'Europa’s ice', 'europa'],
      ['saturn/moons/titan', 'Titan', 'Kraken Mare', 'kraken'],
      ['jupiter', 'Jupiter', 'Moon resonance', 'resonance'],
      ['earth/moons/moon', 'The Moon', 'Eclipse at Tycho', 'eclipse'],
    ]) {
      await p.goto('/planets/' + path);
      await p.waitForLoadState('networkidle');
      const canvas = await p.locator('[data-solar-canvas] canvas').first().elementHandle();
      const start = 'Explore scenes at ' + name;
      await button(start).waitFor();
      await p.waitForTimeout(1050);
      await shot(name);
      await press(start);
      await dialog.waitFor();
      await p.waitForTimeout(280);
      await shot(name + 'choices');
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await press(start);
      await press('Explore orbit & sky');
      await fly.waitFor({ state: 'attached' });
      await p.waitForURL((url) => url.searchParams.get('scene') === 'orbit');
      await p.waitForTimeout(1400);
      await shot(name + 'orbit');
      if (name === 'Europa') {
        const { width, height } = p.viewportSize();
        if (mobile) await p.touchscreen.tap(width / 2, height / 2);
        else await p.mouse.click(width / 2, height / 2);
        await p.locator('.pilot-panel[data-panel="focus"]').waitFor();
        await press('Land on Europa');
        await p.waitForTimeout(1800);
        if (!(await button('Fly').isVisible())) await p.keyboard.press('m');
        await button('Fly').waitFor();
        await press('Back');
        await p.waitForTimeout(900);
      }
      if (!(await button('More').isVisible())) await p.keyboard.press('m');
      await press('More');
      await button(name === 'Jupiter' ? 'View from Jupiter’s cloud tops' : 'Land on ' + name).waitFor();
      await press('Flight controls');
      await press('Back');
      await fly.waitFor({ state: 'detached' });
      await button(start).waitFor();
      assert.equal(new URL(p.url()).pathname, '/planets/' + path);
      await press(start);
      await press(feature);
      await fly.waitFor({ state: 'attached' });
      assert.equal(new URL(p.url()).searchParams.get('scene'), id);
      await p.goBack();
      await button(start).waitFor();
      assert.ok(await canvas.evaluate((el) => el.isConnected));
      if (name === 'Jupiter') {
        await press(start);
        await press('Compare sunlight');
        await press('Try at 1 AU');
        await press('Restore distance');
        await press('Back to planet');
        await button(start).waitFor();
      }
      console.log(mobile ? 'Phone' : 'Desktop', name, 'passed');
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
