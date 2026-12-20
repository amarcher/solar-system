// Sample actual world transforms after Three renders each frame, including
// moving orbits, focus layout changes and camera-controls distance limits.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326',
  b = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'] });
try {
  for (const touch of [false, true]) {
    const p = await b.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 810 },
      hasTouch: touch,
      isMobile: touch,
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.rows = [];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (gl, scene, camera) => {
          if (!window.pair || !camera.isPerspectiveCamera || !scene.getObjectByName('planet-axis-earth'))
            return;
          const sample = (id) => {
            const obj = scene.getObjectByName('planet-axis-' + id);
            if (!obj) return null;
            const v = obj.getWorldPosition(obj.position.clone()),
              q = v.clone().project(camera);
            return [q.x, q.y, q.z];
          };
          rows.push([performance.now(), ...pair.map(sample)]);
        };
      });
    });
    await p.goto('/planets/neptune?stop=home-neptune&journey=long-way-home', { waitUntil: 'networkidle' });
    const click = async (name) => {
      const el = p.getByRole('button', { name, exact: true });
      if (touch) await el.tap();
      else await el.click();
    };
    const nav = async (a, c, button) => {
      await p.evaluate(
        (pair) => {
          window.pair = pair;
          window.rows = [];
        },
        [a, c],
      );
      await click(button);
      await p.locator('.journey[data-scene="home-' + c + '"]').waitFor({ timeout: 9000 });
      await p.waitForTimeout(250);
      const log = await p.evaluate(() => rows);
      const visible = (v) => v && v.every((x) => Math.abs(x) <= 1);
      assert(log.length > 10, 'missing rendered frames');
      const missed = log.filter(([, from, to]) => !visible(from) && !visible(to));
      assert.equal(missed.length, 0, a + ' to ' + c + ' lost both subjects');
      assert(
        log.some(([, from, to]) => visible(from) && visible(to)),
        'missing overlap',
      );
      const target = log.at(-1)[2];
      assert(visible(target) && Math.hypot(target[0], target[1]) < 0.05, 'missed ' + c);
      const steps = log.slice(1).map((row, i) => row[0] - log[i][0]);
      console.log({
        a,
        c,
        touch,
        frames: log.length,
        off: missed.length,
        maxStep: Math.round(Math.max(...steps)),
        p95: steps.sort((a, b) => a - b)[Math.floor(steps.length * 0.95)],
      });
    };
    await click('Send a flash from the Sun');
    await nav('neptune', 'earth', 'Visit Earth');
    await click('Send a flash from the Sun');
    await nav('earth', 'neptune', 'Visit Neptune');
    for (const [a, c] of [
      ['neptune', 'uranus'],
      ['uranus', 'saturn'],
      ['saturn', 'jupiter'],
      ['jupiter', 'earth'],
    ])
      await nav(a, c, 'Next stop');
    await p.close();
  }
} finally {
  await b.close();
}
