// Capture actual local camera transforms and height texels during real GPU
// playback. Advance the clock explicitly to cover a full terrain repeat.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({
    viewport: { width: 700, height: 460 },
    hasTouch: !!process.env.GLANCE,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.samples = [];
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      scene.onBeforeRender = (_renderer, _scene, eye) => {
        const map = scene.children.find((m) => m.material?.uniforms?.coast?.value)?.material.uniforms.coast
          .value;
        if (!map) return;
        const { width: n, height: rows, data } = map.image;
        // Independent cubic reconstruction from the texture the GPU received.
        const offset = (x, z) => 4 * (((z + rows / 2) & (rows - 1)) * n + ((x + n / 2) & (n - 1)));
        const basis = (u) => {
          const t = Math.abs(u);
          return t < 1 ? (4 - 6 * t * t + 3 * t * t * t) / 6 : (2 - t) ** 3 / 6;
        };
        const read = (x, z) => {
          let sum = 0;
          for (let j = Math.floor(z / 4) - 1; j <= Math.floor(z / 4) + 2; j++)
            for (let i = Math.floor(x / 4) - 1; i <= Math.floor(x / 4) + 2; i++) {
              const k = offset(i, j);
              sum += (data[k] * 256 + data[k + 1]) * basis(x / 4 - i) * basis(z / 4 - j);
            }
          return sum / 1024 - 20 + 0.088 * (data[offset(x, z) + 2] / 255 - 0.5);
        };
        const { x, y, z } = eye.position;
        // Sample the mesh's actual triangle diagonal, not a smooth height average.
        const ground = (x, z) => {
          x *= 4;
          z *= 4;
          const i = Math.floor(x),
            j = Math.floor(z),
            u = x - i,
            v = z - j;
          return (
            (1 - Math.max(u, v)) * read(i, j) +
            Math.min(u, v) * read(i + 1, j + 1) +
            Math.abs(u - v) * (u > v ? read(i + 1, j) : read(i, j + 1))
          );
        };
        const forward = eye.getWorldDirection(eye.position.clone());
        const near = ground(x + forward.x * 2, z + forward.z * 2);
        // Conservative stone envelope, independent of GPU random seeds.
        // Wet slabs anchor at <= .55 m and extend up <= .67 m (radius
        // .78, flattened shell). Small debris also fits under 1.30 m.
        // Higher scree has radius <= .287, rises < .38 m and reaches
        // < .60 m sideways after shear. Include every knot of every
        // triangle that could anchor one over the camera's ground point.
        // Bound the possible anchor height locally. A global 1.3 m slab
        // above deep open water produces a fictitious near miss.
        let ceiling = -Infinity;
        for (let i = Math.floor((x - .6) * 4); i <= Math.ceil((x + .6) * 4); i++)
          for (let j = Math.floor((z - .6) * 4); j <= Math.ceil((z + .6) * 4); j++)
            ceiling = Math.max(ceiling, read(i, j) + .38);
        if (ceiling < 1.3) {
          // Include a two-metre footprint for the largest sheared slabs.
          let bed = -Infinity;
          for (let i = Math.floor((x - 2) * 4); i <= Math.ceil((x + 2) * 4); i++)
            for (let j = Math.floor((z - 2) * 4); j <= Math.ceil((z + 2) * 4); j++)
              bed = Math.max(bed, read(i, j));
          ceiling = Math.max(ceiling, Math.min(1.3, bed + 0.7));
        }
        // Include side walls and terrain behind us after an abrupt turn.
        let surround = -Infinity;
        for (let n = 0; n < 16; n++) {
          const angle = (n * Math.PI) / 8;
          surround = Math.max(surround, ground(x + Math.cos(angle), z + Math.sin(angle)));
        }
        window.samples.push({ t: window.ms, x, y, z, surround, floor: ground(x, z), near, ceiling, yaw: eye.rotation.y });
      };
    });
  });
  await page.goto(new URL('/planets/saturn?pilot=1&moon=titan&shot=kraken&fly=1', base).href);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => window.samples.length > 0);
  const run = (n, step = 100) =>
    page.evaluate(
      async ([n, step]) => {
        window.samples = [];
        for (let i = 0; i < n; i++) {
          window.ms += step;
          await new Promise((r) => requestAnimationFrame(r));
        }
        return window.samples;
      },
      [n, step],
    );
  function summary(label, frames) {
    let min = frames[0].y - Math.max(0.33, frames[0].floor),
      ahead = Infinity,
      climb = 0,
      peak = 0;
    for (let i = 1; i < frames.length; i++) {
      const { y, floor, near, t } = frames[i],
        last = frames[i - 1];
      min = Math.min(min, y - Math.max(0.33, floor));
      ahead = Math.min(ahead, y - near);
      peak = Math.max(peak, floor);
      if (t > last.t) climb = Math.max(climb, (Math.abs(y - last.y) * 1000) / (t - last.t));
    }
    const rocks = Math.min(...frames.map(f => f.y - f.ceiling));
    const around = Math.min(...frames.map(f => f.y - f.surround));
    console.log(label, frames.length, JSON.stringify({ around, min, ahead, peak, climb, rocks, end: frames.at(-1) }));
    assert.ok(around > 1, "terrain within a metre rose too close to eye level");
    assert.ok(rocks > .1, 'camera approached the conservative rock envelope');
    return { min, ahead, peak, climb, rocks, around };
  }
  if (process.env.HEADLAND) {
    await page.goto(new URL('/?scene=kraken&reach=headland', base).href);
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => window.samples.length > 0);
    assert.equal(await page.evaluate(() => performance.getEntriesByName('kraken-coast-ready').length), 1);
    const approach = await run(121);
    const inlet = summary('headland approach', approach);
    assert.ok(inlet.min > 1 && inlet.peak === 0);
    assert.ok(Math.abs(approach.at(-1).z + 1105) < 3);
    await page.mouse.move(160, 200);
    await page.mouse.down();
    await page.mouse.move(422, 200, {steps: 7});
    await page.mouse.up();
    const turn = await run(420, 50);
    const crossing = summary('stack and main cliff', turn);
    assert.ok(turn.some(f => f.x > 30 && f.x < 47 && f.floor > 12));
    assert.ok(turn.some(f => f.x > 47 && f.x < 57 && f.floor < 0));
    assert.ok(crossing.peak > 25 && crossing.min > 1 && crossing.climb < 6);
    assert.deepEqual(errors, []);
  } else if (process.env.GLANCE) {
    const command = async (text) => {
      await page.keyboard.press('v');
      const field = page.getByRole('textbox', { name: 'Command' });
      await field.fill(text);
      await field.press('Enter');
      await field.waitFor({ state: 'hidden', timeout: 3000 });
    };
    const measure = async (label, yaw, count = 52) => {
      const frames = await run(count, 33);
      const first = frames[0],
        last = frames.at(-1);
      console.log(label, last.yaw.toFixed(3), last.x.toFixed(3), last.z.toFixed(3));
      assert.ok(Math.abs(last.yaw - yaw) < 0.04, label);
      assert.ok(frames.every((f) => Math.abs(f.x) < 1e-6 && f.y - f.floor > 1));
      assert.ok(last.z < first.z - 0.25 * count);
      if (process.env.SHOTS) await page.screenshot({ path: '/tmp/flight-' + label + '.jpg' });
      return last;
    };
    await run(35);
    await command('Look left');
    await measure('left', Math.PI / 2);
    await command('Look behind us');
    await measure('behind', Math.PI);
    await command('Look ahead');
    await measure('ahead', 0);
    await page.keyboard.down('Shift');
    await page.mouse.move(160, 200);
    await page.mouse.down();
    await page.mouse.move(320, 200, { steps: 12 });
    await measure('mouse', -1.44, 10);
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await measure('released', 0);
    const cdp = await page.context().newCDPSession(page);
    const fingers = (type, x) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x
          ? [
              { x, y: 210, id: 1 },
              { x: x + 100, y: 210, id: 2 },
            ]
          : [],
      });
    await fingers('touchStart', 440);
    for (let x = 400; x >= 280; x -= 40) await fingers('touchMove', x);
    const side = await measure('touch', 1.44, 10);
    assert.ok(Math.abs(side.y - 3.8) < 0.05, 'two-finger look changed clearance');
    await fingers('touchEnd');
    await measure('forward', 0);
    const spread = (type, dx) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: [
          { x: 250 - dx, y: 210, id: 1 },
          { x: 350 + dx, y: 210, id: 2 },
        ],
      });
    await spread('touchStart', 0);
    await spread('touchMove', 25);
    await fingers('touchEnd');
    const low = await measure('pinch', 0);
    assert.ok(low.y < 3, 'pinch did not lower flight');
    await command('Fly higher');
    await command('Fly higher');
    const higher = await measure('higher', 0);
    assert.ok(higher.y > 4.8);
    await command('Slow down');
    const slow = await run(80, 33);
    assert.ok(slow.at(-1).z - slow.at(-10).z > -3);
    assert.deepEqual(errors, []);
  } else if (process.env.SHORE) {
    await page.goto(new URL('/?scene=kraken', base).href);
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => window.samples.length > 0);
    const command = async () => {
      await page.keyboard.press('v');
      const field = page.getByRole('textbox', { name: 'Command' });
      await field.fill('Take me to the shore');
      await field.press('Enter');
      await field.waitFor({ state: 'hidden' });
    };
    const still = (frames) => {
      const last = frames.at(-1);
      assert.ok(
        frames.every((f) => f.x === last.x && f.z === last.z && f.y === last.y),
        'hover drift',
      );
    };
    await run(26);
    await command();
    await run(15, 33);
    await page.mouse.move(290, 220);
    await page.mouse.down();
    await page.mouse.move(362, 234, { steps: 6 });
    await page.mouse.up();
    still(await run(25, 33));
    await command();
    await run(15, 33);
    await page.keyboard.press('Space');
    still(await run(18, 33));
    await page.keyboard.press('Space');
    const approach = await run(360, 33);
    const arrival = summary('shore', approach);
    assert.ok(arrival.min > 1 && arrival.peak === 0);
    assert.ok(Math.abs(approach.at(-1).y - 2.1) < 0.001);
    still(approach.slice(-25));
    if (process.env.SHORE_SHOT) await page.screenshot({ path: process.env.SHORE_SHOT });
    await page.keyboard.press('f');
    const resume = await run(20, 33);
    const distance = Math.hypot(resume[0].x - resume.at(-1).x, resume[0].z - resume.at(-1).z);
    assert.ok(distance > 1, 'flight failed to resume');
    assert.deepEqual(errors, []);
  } else {
    const auto = [];
    if (process.env.FULL) {
      // Cross the new 4096 m seam, then approach the same headland as
      // the shorter regression run, one full circuit later.
      for (let i = 0; i < 3740; i += 40) {
        auto.push(...await run(Math.min(40, 3740 - i)));
        if (process.env.STILLS)
          await page.screenshot({ path: process.env.STILLS + '/' + i + '.jpg', quality: 95 });
      }
      assert.ok(auto.length >= 3700 && auto.at(-1).z < -5150);
    } else auto.push(...await run(770));
    const route = summary('auto', auto);
    await page.mouse.wheel(0, -600);
    await page.mouse.wheel(0, -600);
    await page.mouse.wheel(0, -600);
    await page.mouse.move(160, 200);
    await page.mouse.down();
    await page.mouse.move(422, 200, { steps: 7 });
    await page.mouse.up();
    const turn = [];
    if (process.env.BANK_FRAMES) {
      for (let i = 0; i < 280; i++) {
        turn.push(...await run(1, 50));
        await page.screenshot({ path: process.env.BANK_FRAMES + '/' + i + '.jpg', quality: 95 });
      }
    } else turn.push(...await run(280, 50));
    const bank = summary('bank', turn);
    if (process.env.ROUTE) await writeFile(process.env.ROUTE, JSON.stringify({ auto, turn }));
    assert.deepEqual(errors, []);
    assert.ok(auto.length >= 750 && auto.at(-1).z < -1024 && route.min > 1 && route.peak === 0);
    assert.ok(bank.rocks > 1.8 && bank.around > 2, 'low turn crowded the rock face');
    assert.ok(bank.peak > 3 && bank.min > 1 && bank.ahead > 0 && bank.climb < 7);
  }
} finally {
  await browser.close();
}
