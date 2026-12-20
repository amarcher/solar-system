// Sample actual world transforms after Three renders each frame, including
// moving orbits, focus layout changes and camera-controls distance limits.
import { chromium } from 'playwright-core';
import { compareFlightMaps } from './check-flight-maps.mjs';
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
    // On a local standard-quality build, ensure the Saturn maps still
    // reach the GPU at full size without landing in one render.
    if (process.env.CHECK_UPLOADS && !touch) {
      await p.addInitScript(() => {
        const proto = WebGL2RenderingContext.prototype;
        window.uploads = [];
        const upload = proto.texSubImage2D;
        proto.texSubImage2D = function (...args) {
          const image = args.at(-1);
          if (image instanceof ImageBitmap || (image instanceof HTMLImageElement && image.src.includes('/textures/'))) {
            const name = image.src?.split('/').at(-1).split('_')[0] ?? 'bitmap';
            window.uploads.push({ name, width: image.naturalWidth || image.width, frame: window.rows.length });
          }
          return upload.apply(this, args);
        };
      });
    }
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.rows = [];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (gl, scene, camera) => {
          if (!window.pair || !camera.isPerspectiveCamera || !scene.getObjectByName('planet-axis-earth'))
            return;
          window.scene = s;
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
      if (process.env.CHECK_UPLOADS && !touch && c === 'saturn') {
        const moons = ['dione', 'enceladus', 'hyperion', 'iapetus', 'mimas', 'rhea', 'tethys', 'titan'];
        const maps = (await p.evaluate(() => uploads)).filter((m) => moons.includes(m.name));
        console.table(maps);
        assert.deepEqual(maps.map((m) => m.name).sort(), moons);
        assert(maps.every((m) => m.width === 2048), 'lost moon detail');
        assert.equal(new Set(maps.map((m) => m.frame)).size, moons.length, 'batched moon uploads');
      }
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
    if (process.env.CHECK_UPLOADS && !touch) {
      await compareFlightMaps(p, 'earth');
      await p.evaluate(() => { window.uploads = []; });
      await click('Next stop');
      await p.locator('.journey[data-scene="home-sky"]').waitFor({ timeout: 9000 });
      const repeats = await p.evaluate(() => uploads.filter(m => m.name === 'earth' || m.width === 3600));
      assert.deepEqual(repeats, [], 'Earth maps uploaded again during descent');
    }
    await p.close();
  }
} finally {
  await b.close();
}
