// Real GPU frames at fixed simulation intervals. Read the planet-local eye
// from the weather shader or the rotating terrain group (ROCK_FLIGHT=1).
const smoke = process.argv.includes('--smoke');
const rocky = ['Mercury', 'Venus', 'Mars'];
const giants = ['Saturn', 'Uranus', 'Neptune', 'Jupiter'];
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING
    ? ['--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--disable-gpu-compositing']
    : process.platform === 'darwin'
      ? ['--use-angle=metal']
      : ['--enable-unsafe-swiftshader'],
});
try {
  const worlds = smoke ? [...rocky, ...giants] : process.env.ROCK_FLIGHT ? rocky : giants;
  if (process.env.WORLD) assert.ok(worlds.includes(process.env.WORLD), 'Unknown flight target');
  for (const world of worlds) {
    const rock = rocky.includes(world);
    const id = world.toLowerCase();
    if (process.env.WORLD && process.env.WORLD !== world) continue;
    const touch = !!process.env.TOUCH;
    const page = await browser.newPage({
      baseURL,
      viewport:
        smoke && !touch
          ? { width: 600, height: 480 }
          : touch
            ? { width: 390, height: 844 }
            : { width: 800, height: 500 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: smoke || touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    const assets = new Set();
    page.on('response', (res) => {
      if (res.ok()) assets.add(new URL(res.url()).pathname);
    });
    page.setDefaultTimeout(smoke ? 45000 : 20000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|react/i.test(m.text())) errors.push(m.text().slice(0, 360));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    if (rock)
      await page.route('**/probe.js', (r) =>
        r.fulfill({ path: 'node_modules/three/build/three.core.js', contentType: 'application/javascript' }),
      );
    await page.addInitScript(({ id, smoke }) => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, camera) => {
          if (smoke && camera.isPerspectiveCamera && !window.deck) {
            scene.traverseVisible((obj) => {
              if (obj.userData.destination?.id !== id) return;
              const p = obj.getWorldPosition(obj.position.clone()).project(camera);
              window.center = [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
            });
          }
          const tiles = scene.getObjectByName('surface-tiles-' + id);
          if (tiles) {
            window.deck = tiles;
            window.eye = tiles
              .worldToLocal(camera.getWorldPosition(camera.position.clone()))
              .divideScalar(tiles.parent.geometry.parameters.radius);
          }
          const layer = scene.getObjectByName('weather-' + id);
          if (layer) window.deck = layer;
          const pin = scene.getObjectByName('Return to departure site');
          if (pin && (layer || tiles)) {
            window.pin = pin;
            window.view = camera;
          }
        };
      });
      window.run = async (frames, record) => {
        const c = document.createElement('canvas');
        c.width = 800;
        c.height = 500;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const source = document.querySelector('[data-solar-canvas] canvas');
        const samples = [],
          shots = [];
        let prior,
          priorSky,
          skyJumps = 0,
          skyMotion = 0,
          peak = 0,
          movement = 0,
          jumps = 0,
          count = 0,
          warmth = 0;
        for (let i = 0; i < frames; i++) {
          ms += 1000 / 30;
          await new Promise(requestAnimationFrame);
          const { eye, seconds } = deck.material?.uniforms ?? {
            eye: { value: window.eye },
            seconds: { value: ms },
          };
          samples.push({
            clearance: window.clearance && frames === 123 && i % 6 === 0 ? window.clearance() : undefined,
            height: eye.value.length() - 1,
            normal: eye.value.clone().normalize().toArray(),
            clock: seconds.value,
          });
          if (frames !== 123) continue;
          ctx.drawImage(source, 0, 0, 800, 500);
          const pixels = ctx.getImageData(40, 290, 720, 170).data;
          if (prior)
            for (let j = 0; j < pixels.length; j += 16) {
              const diff = Math.abs(pixels[j + 1] - prior[j + 1]);
              movement += diff;
              warmth += pixels[j] - pixels[j + 2];
              if (diff > 28) jumps++;
              count++;
            }
          if (id === 'neptune') {
            const sky = ctx.getImageData(40, 20, 720, 170).data;
            if (priorSky) {
              let changed = 0;
              for (let j = 1; j < sky.length; j += 16) {
                const delta = Math.abs(sky[j] - priorSky[j]);
                skyMotion += delta;
                if (delta > 28) changed++;
              }
              skyJumps += changed;
              peak = Math.max(peak, (changed * 4) / (720 * 170));
            }
            priorSky = sky;
          }
          prior = pixels;
          if (record) shots.push(c.toDataURL('image/jpeg', 0.94).split(',')[1]);
        }
        return {
          samples,
          shots,
          metrics: count
            ? {
                movement: movement / count,
                jumps: jumps / count,
                warmth: warmth / count,
                skyJumps: skyJumps / count,
                skyMotion: skyMotion / count,
                peak,
              }
            : null,
        };
      };
    }, { id, smoke });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = async (name) => (touch ? button(name).tap() : button(name).click());
    const run = (n, save = false) => page.evaluate(([n, save]) => window.run(n, save), [n, save]);
    const dock = async (name) => {
      if (!(await button(name).isVisible())) await page.keyboard.press('m');
      // After keyboard recall, focus keeps the toolbar available while
      // software WebGL waits for stable frames before the pointer click.
      if (smoke && process.env.SOFTWARE_RENDERING) await button(name).focus();
      await press(name);
    };
    try {
      await page.goto('/planets/' + id, { waitUntil: 'networkidle' });
      if (smoke) {
        await page.waitForFunction(() => window.center);
        const [x, y] = await page.evaluate(() => window.center);
        const finger = touch ? await page.context().newCDPSession(page) : null;
        if (finger)
          await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        else {
          await page.mouse.move(x, y);
          await page.mouse.down();
        }
        const peek = page.locator('.world-peek img').first();
        await peek.waitFor();
        await peek.evaluate((img) => img.decode());
        if (finger) await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await page.mouse.up();
      } else await press('Explore scenes at ' + world);
      const dialog = page.getByRole('dialog', { name: world + ' scenes' });
      await dialog.waitFor();
      // A fixed delay can sample the translated panel mid-reveal under
      // GPU load. Measure its resting bounds after the finite animations.
      await dialog.evaluate(el => Promise.all(el.getAnimations({ subtree: true })
        .filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight),
      );
      await press(
        id === 'mars'
          ? 'Fly through Valles Marineris on Mars'
          : rock
            ? 'Fly over ' + world
            : 'Fly through ' + world + '’s clouds',
      );
      await page.waitForURL(
        (url) =>
          url.pathname === '/planets/' + id &&
          url.searchParams.get('scene') === 'orbit' &&
          url.searchParams.get(rock ? 'terrain' : 'clouds') === '1',
      );
      // Keep the pull-request check short enough for software WebGL.
      // The full GPU run below measures motion, clearance and return drift.
      if (smoke) {
        await page.waitForFunction(
          () => window.deck?.visible && (!window.eye || window.deck.children.length),
        );
        if (rock) {
          assert.ok(assets.has('/terrain/' + id + '.bin'), 'missing elevation data');
          if (id === 'mars') assert.ok(assets.has('/terrain/melas.bin'), 'missing canyon data');
        }
        await run(3);
        // The opening dock can expire mid-click on a slow renderer. Let
        // it fade, then exercise the same recall and Fly action each time.
        await page.mouse.move(12, 12);
        await button('Fly').waitFor({ state: 'hidden' });
        await dock('Fly');
        const { samples } = await run(10);
        const start = samples[0].normal;
        assert.ok(
          Math.hypot(...samples.at(-1).normal.map((x, i) => x - start[i])) > 1e-6,
          'no flight motion',
        );
        const range = await page.evaluate(() => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 80, 60);
          const green = ctx.getImageData(0, 38, 80, 20).data.filter((_, i) => i % 4 === 1);
          return Math.max(...green) - Math.min(...green);
        });
        assert.ok(range > 5, 'blank foreground');
        await page.keyboard.press('ArrowUp');
        await page.waitForFunction(() => !deck.visible && window.pin?.visible);
        assert.deepEqual(errors, []);
        console.log(world, 'hold, flight and return passed, foreground range', range);
        continue;
      }
      if (rock) {
        await page.evaluate(async () => {
          const { Raycaster } = await import('/probe.js');
          const ray = new Raycaster();
          window.clearance = () => {
            const radius = deck.parent.geometry.parameters.radius;
            const pos = deck.localToWorld(eye.clone().multiplyScalar(radius));
            const down = deck.getWorldPosition(pos.clone()).sub(pos).normalize();
            ray.set(pos, down);
            return ray.intersectObjects(deck.children, false)[0]?.distance / radius;
          };
        });
        await page.waitForFunction(() => window.eye);
        await run(55);
      }
      await page.waitForFunction(() => window.deck?.visible && (!window.eye || window.deck.children.length));
      const { samples: initial } = await run(18);
      if (touch) {
        if (!rock) assert.ok(Math.abs(initial.at(-1).height - 0.03) < 0.0001);
        await dock('Fly');
      }
      const { samples, shots, metrics } = await run(123, !!process.env.FRAMES);
      console.log(id, metrics);
      if (id === 'neptune') {
        assert.ok(
          metrics.skyMotion > 1 && metrics.skyJumps < 0.08 && metrics.peak < 0.4,
          'upper clouds missing or flashing',
        );
        // Hold time still and compare the deep deck with the upper bank's
        // shadow disabled. The upper bank itself stays in both renders.
        const checkShadow = () =>
          page.evaluate(async () => {
            const mat = deck.material;
            const shader = mat.fragmentShader;
            const sample = async () => {
              for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
              const c = document.createElement('canvas');
              c.width = 400;
              c.height = 250;
              const ctx = c.getContext('2d');
              ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 400, 250);
              return ctx.getImageData(10, 155, 380, 85).data;
            };
            const before = await sample();
            mat.fragmentShader = shader.replace('sunlight=1.-.86*shadow;', '');
            mat.needsUpdate = true;
            const after = await sample();
            mat.fragmentShader = shader;
            mat.needsUpdate = true;
            let shaded = 0,
              brighter = 0;
            for (let i = 1; i < after.length; i += 4) {
              if (after[i] - before[i] > 4) shaded++;
              if (before[i] - after[i] > 4) brighter++;
            }
            return { shaded, brighter };
          });
        // A narrow portrait view may be entirely between shadows at
        // this instant. Follow the same heading for up to four more seconds.
        let shadow = await checkShadow();
        for (let i = 0; i < 6 && shadow.shaded <= 50; i++) {
          await run(20);
          shadow = await checkShadow();
        }
        console.log('Upper cloud shadows', shadow);
        assert.ok(shadow.shaded > 50 && shadow.brighter < 10);
      }
      if (!rock) assert.ok(metrics.movement > 0.45 && metrics.jumps < 0.08, 'clouds frozen or flashing');
      if (!rock)
        assert.ok(
          id === 'saturn' || id === 'jupiter' ? metrics.warmth > 8 : metrics.warmth < -8,
          'unexpected cloud palette',
        );
      if (process.env.FRAMES) {
        const folder = process.env.FRAMES + '/' + id;
        await mkdir(folder, { recursive: true });
        await Promise.all(
          shots.map((data, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(data, 'base64'))),
        );
      }
      const end = samples.at(-1);
      console.log(id, { first: samples[0], end });
      if (id === 'mars') {
        const [x, y, z] = samples[0].normal;
        const east = 360 + (Math.atan2(-z, x) * 180) / Math.PI;
        const south = (-Math.asin(y) * 180) / Math.PI;
        console.log('Melas', { east, south });
        assert.ok(Math.abs(east - 284.98) < 0.06 && Math.abs(south - 10.61) < 0.24);
        assert.ok(end.normal[1] < y - 0.007 && metrics.warmth > 40);
      }
      if (rock) {
        const gaps = samples.filter((_, i) => i % 6 === 0).map((s) => s.clearance);
        console.log('range above mesh', Math.min(...gaps), Math.max(...gaps));
        assert.ok(gaps.every((g) => g > 0.00025 && g < 0.00095));
        assert.ok(samples.every((s) => s.height > 0.0005 && s.height < 0.015));
        assert.ok(metrics.movement > 0.1 && metrics.jumps < 0.05);
      } else assert.ok(Math.abs(end.height - 0.013) < 0.0002);
      const travel = (a, b) => Math.hypot(...a.normal.map((v, i) => v - b.normal[i]));
      assert.ok(travel(samples[0], end) > (rock ? 0.007 : 0.04));
      await dock('Hover');
      const { samples: still } = await run(26);
      assert.ok(travel(still[2], still.at(-1)) < 0.00005);
      {
        // No clock advance. Repeated draws at the same pose must be stable.
        const drift = await page.evaluate(async () => {
          const canvas = document.createElement('canvas');
          canvas.width = 400;
          canvas.height = 250;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          const read = async () => {
            for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
            ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 400, 250);
            return ctx.getImageData(20, 148, 360, 70).data;
          };
          const first = await read();
          const last = await read();
          let delta = 0;
          for (let i = 1; i < first.length; i += 4) delta += Math.abs(first[i] - last[i]);
          return (delta * 4) / first.length;
        });
        console.log('Fixed-pose mean change', drift);
        assert.ok(drift < 0.35);
      }
      if (!rock) {
        await dock('More');
        await press('About this scene');
        const note = page.locator('.pilot-note');
        await note.first().waitFor({ state: 'visible' });
        const text = (await note.allInnerTexts()).join(' ');
        assert.match(text, /artist’s impression/i);
        assert.doesNotMatch(text, /Hubble/);
        assert.ok(await note.locator('a[href^="https://science.nasa.gov/"]').count());
        await press('Close');
      }
      if (!touch && !rock) assert.ok(still.at(-1).clock > still[2].clock);
      if (id === 'saturn') {
        // Hold the clock and aim the sunlight through the middle of the
        // B ring. Move only the shadow sampler out of reach for the control.
        const result = await page.evaluate(async () => {
          const { eye, sun, ringWindow } = deck.material.uniforms;
          const windowSize = ringWindow.value.clone();
          const prior = deck.onBeforeRender;
          const source = document.querySelector('[data-solar-canvas] canvas');
          const ctx = new OffscreenCanvas(120, 80).getContext('2d', { willReadFrequently: true });
          async function read(through, rings) {
            deck.onBeforeRender = () => {
              const bank = eye.value.clone().setLength(1.008);
              const light = bank.clone().setY(0).setLength(1.73).sub(bank);
              if (!through) light.y *= -1;
              sun.value.copy(light.normalize());
            };
            if (rings) ringWindow.value.copy(windowSize);
            else ringWindow.value.set(10, 11);
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            ctx.drawImage(source, 0, 0, 120, 80);
            const data = ctx.getImageData(15, 55, 90, 20).data;
            let sum = 0;
            for (let j = 1; j < data.length; j += 4) sum += data[j];
            return sum / (90 * 20);
          }
          try {
            return {
              shade: await read(true, true), clear: await read(true, false),
              opposite: await read(false, true), control: await read(false, false),
            };
          } finally {
            deck.onBeforeRender = prior;
            ringWindow.value.copy(windowSize);
          }
        });
        console.log('Saturn cloud light', result);
        assert.ok(result.shade > 15 && result.clear - result.shade > 12);
        assert.ok(Math.abs(result.control - result.opposite) < 1);
      }
      await dock('Fly');
      await page.keyboard.press('e');
      const higher = await run(36);
      if (!rock) assert.ok(higher.samples.at(-1).height > end.height + 0.001);
      await dock('Hover');
      const before = (await run(10)).samples.at(-1);
      await page.keyboard.press('ArrowUp');
      await run(80);
      assert.ok(await page.evaluate(() => !deck.visible), 'clouds still visible in orbit');
      const position = () =>
        page.evaluate((normal) => {
          const point = pin.position.clone().project(view);
          // Compare the screen position, since the pin is lifted along the
          // sightline to clear the globe. Reproject the actual point left behind.
          const r = deck.material
            ? deck.geometry.parameters.radius / 1.25
            : deck.parent.geometry.parameters.radius;
          const actual = deck
            .localToWorld(pin.position.clone().fromArray(normal).multiplyScalar(r))
            .project(view);
          return {
            visible: pin.visible,
            x: (innerWidth * (point.x + 1)) / 2,
            y: (innerHeight * (1 - point.y)) / 2,
            error: Math.hypot(
              ((point.x - actual.x) * innerWidth) / 2,
              ((point.y - actual.y) * innerHeight) / 2,
            ),
          };
        }, before.normal);
      await page.keyboard.press('c');
      await run(6);
      assert.ok(!(await position()).visible, 'marker in cinema mode');
      await page.keyboard.press('c');
      await run(6);
      if (!touch && id === 'mars') {
        for (const [from, to] of [
          [130, 650],
          [650, 130],
        ]) {
          await page.mouse.move(from, 202);
          await page.mouse.down();
          await page.mouse.move(to, 202, { steps: 12 });
          await page.mouse.up();
          await run(8);
          assert.equal((await position()).visible, to === 130, 'far-side marker');
        }
      }
      const spot = await position();
      console.log('Departure', spot);
      await page.screenshot({ path: '/tmp/return-' + id + '-' + touch + '.png' });
      assert.ok(spot.visible && spot.error < 1);
      if (touch) await page.touchscreen.tap(spot.x, spot.y);
      else await page.mouse.click(spot.x, spot.y);
      const after = (await run(62)).samples.at(-1);
      console.log('Return drift', travel(before, after), before.height - after.height);
      assert.ok(await page.evaluate(() => deck.visible && !pin.visible));
      assert.ok(travel(before, after) < 0.00001 && Math.abs(before.height - after.height) < 0.00001);
      assert.deepEqual(errors, []);
    } catch (e) {
      console.error(world, errors, await page.locator('body').innerText());
      await page.screenshot({ path: '/tmp/cloud-error-' + touch + '.jpg' });
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
