import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const url = new URL('/?scene=europa-eclipse', base);
console.log(url.href);
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const phone = !!process.env.PHONE;
  const p = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 840, height: 560 },
    hasTouch: phone,
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|THREE/.test(m.text())) errors.push(m.text().slice(0, 400));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (_, scene, eye) => {
        if (eye.layers.mask !== 1024) {
          if (eye.isPerspectiveCamera) {
            window.scene = scene;
            window.eye = eye;
          }
          return;
        }
        const tiles = scene.getObjectByName('surface-tiles-europa');
        if (!tiles?.visible) return;
        const eyePos = eye.position;
        const up = eyePos.clone().sub(tiles.getWorldPosition(eyePos.clone())).normalize();
        const disk = {};
        scene.traverseVisible((m) => {
          const id = m.userData.destination?.id;
          if (['io', 'jupiter', 'ganymede', 'callisto'].includes(id) && m.geometry?.type === 'SphereGeometry')
            disk[id] = m.getWorldPosition(eyePos.clone()).sub(eyePos);
          if (m.geometry?.type === 'SphereGeometry' && m.geometry.parameters.radius === 2)
            disk.sun = m.getWorldPosition(eyePos.clone()).sub(eyePos);
        });
        const lamp = scene.children.find((o) => o.isDirectionalLight && o.intensity > 1);
        const sun =
          lamp?.position.clone().sub(lamp.target.position).normalize() ??
          disk.jupiter.clone().add(eyePos).negate().normalize();
        const clearance = (m, r) => (m.dot(sun) > 0 ? m.clone().cross(sun).length() - r : 999);
        window.data = {
          io: clearance(disk.io, 0.14572),
          j: clearance(disk.jupiter, 0.9),
          g: clearance(disk.ganymede, 0.211),
          c: clearance(disk.callisto, 0.193),
          sun: (Math.asin(up.dot(sun)) * 180) / Math.PI,
          offset: (disk.sun?.angleTo(sun) * 180) / Math.PI,
        };
      };
    });
  });
  await p.goto(url.href, { waitUntil: 'networkidle' });
  await p.evaluate(async () => {
    for (let i = 0; i < 120 && !(window.data?.offset < 0.001); i++) {
      ms += 40;
      await new Promise(requestAnimationFrame);
    }
  });
  console.log('Settled', await p.evaluate(() => window.data));
  const frames = process.env.FRAMES;
  if (frames) await mkdir(frames, { recursive: true });
  const ask = async () => {
    await p.keyboard.press('v');
    const field = p.getByRole('textbox', { name: 'Command' });
    await field.fill('What is blocking the Sun?');
    await field.press('Enter');
    const answer = await p.locator('.pilot form [role=status]').textContent();
    await p.keyboard.press('Escape');
    console.log(answer);
    return answer;
  };
  const run = (start, end) =>
    p.evaluate(
      async ([save, start, end]) => {
        const cv = document.createElement('canvas');
        cv.width = 840;
        cv.height = 560;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const source = document.querySelector('[data-solar-canvas] canvas');
        const reads = [];
        window.images ??= [];
        for (let i = start; i < end; i++) {
          ms += 1000 / 30;
          await new Promise(requestAnimationFrame);
          ctx.drawImage(source, 0, 0, 840, 560);
          const a = ctx.getImageData(100, 430, 640, 120).data;
          let mean = 0;
          for (let k = 1; k < a.length; k += 4) mean += a[k];
          reads.push({ i, ...window.data, mean: (mean * 4) / a.length });
          if (save) images.push(cv.toDataURL('image/jpeg', 0.94).split(',')[1]);
        }
        return reads;
      },
      [!!frames, start, end],
    );
  const more = async () => {
    await p.keyboard.press('m');
    await p.getByRole('button', { name: 'More', exact: true }).click();
  };
  const step = (n) =>
    p.evaluate(async (n) => {
      for (let i = 0; i < n; i++) {
        ms += 1000 / 30;
        await new Promise(requestAnimationFrame);
      }
      return window.data;
    }, n);

  if (process.env.PULL) {
    const shot = async (label) =>
      p.screenshot({ path: '/tmp/shadow-' + (phone ? 'phone-' : '') + label + '.jpg', quality: 96 });
    const orbit = () =>
      p.evaluate(() => {
        const mark = scene.getObjectByName('Europa observer');
        const path = scene.getObjectByName('Io shadow path');
        if (!mark?.visible) return;
        const pos = mark.getWorldPosition(eye.position.clone());
        const sun = scene
          .getObjectByName('planet-axis-jupiter')
          .getWorldPosition(pos.clone())
          .negate()
          .normalize();
        const io = path.getWorldPosition(pos.clone());
        const ray = io.clone().sub(pos);
        return {
          io: ray.cross(sun).length() - 0.14572,
          guide: path.visible && path.parent.parent.visible,
          points: [pos, io].map((v) => v.project(eye).toArray()),
        };
      });
    const command = async (phrase) => {
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill(phrase);
      await field.press('Enter');
    };
    await step(69);
    await p.keyboard.press('Space');
    const dark = await step(5);
    console.log('Ice', dark);
    await shot('ice');
    if (phone) {
      const touch = await p.context().newCDPSession(p);
      for (const gap of [140, 120, 95, 70, 50, 38]) {
        await touch.send('Input.dispatchTouchEvent', {
          type: gap === 140 ? 'touchStart' : 'touchMove',
          touchPoints: [
            { x: 195 - gap, y: 421, id: 1 },
            { x: 195 + gap, y: 421, id: 2 },
          ],
        });
        await step(1);
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await p.keyboard.press('ArrowUp');
    for (let i = 0; i < 6; i++) {
      await step(8);
      await shot('rise' + i);
    }
    const high = await orbit();
    console.log('Above', high);
    assert.ok(high?.guide && Math.abs(high.io - dark.io) < 0.00001);
    assert.ok(high.points.every(([x, y, z]) => Math.max(Math.abs(x), Math.abs(y)) < 0.91 && z < 1));
    assert.match(await ask(), /Io blocked the Sun/);
    if (phone) {
      await p.touchscreen.tap(24, 150);
      await p.getByRole('button', { name: 'Back to the ice' }).tap({ timeout: 3000 });
    } else await p.keyboard.press('ArrowDown');
    const returned = await step(55);
    await shot('returned');
    console.log('Returned', returned);
    assert.ok(Math.abs(returned.io - dark.io) < 0.00001);
    if (phone) await command('Show me the eclipse from above');
    else {
      await p.mouse.move(340, 220);
      for (let i = 0; i < 4; i++) {
        await p.mouse.wheel(0, 320);
        await step(2);
      }
    }
    await step(52);
    const second = await orbit();
    assert.ok(second?.guide);
    assert.ok(
      Math.abs(second.points[0][0] - high.points[0][0]) < 0.001,
      'gesture continued through the lift',
    );
    await p.keyboard.press('Space');
    await step(37);
    console.log('Advancing', await orbit());
    await command('Back to the ice');
    const progress = await p.evaluate(async () => {
      const positions = [];
      for (let i = 0; i < 66; i++) {
        ms += 1000 / 30;
        await new Promise(requestAnimationFrame);
        positions.push(
          scene.getObjectByName('planet-axis-jupiter').getWorldPosition(eye.position.clone()).toArray(),
        );
      }
      return positions.slice(1).map((v, i) => Math.hypot(...v.map((x, j) => x - positions[i][j])));
    });
    console.log('Stationary steps', progress.filter((x) => x < 1e-6).length);
    assert.ok(progress.every((x) => x > 1e-6));
    const moved = await step(1);
    assert.equal(await orbit(), undefined);
    const later = await step(45);
    console.log('After return', moved.io, later.io);
    assert.ok(later.io > moved.io + 0.02);
    await shot('after');
    assert.deepEqual(errors, []);
  } else {
    const result = await run(0, 80);
    assert.match(await ask(), /Io blocked the Sun/);
    result.push(...(await run(80, 300)));
    assert.match(await ask(), /clear of Jupiter and the other large moons/);
    // Compare lighting on the rendered ice with a geometric limb check
    // from the eye. Exclude grazing contacts as the shadow crosses the ridges.
    assert.ok(result.every((f) => f.offset < 0.001 && f.sun > 15 && f.j > 0 && f.c > 0 && f.g > 0));
    const shadow = result.filter((f) => f.io < -0.025);
    const bright = result.filter((f) => f.io > 0.04);
    assert.ok(shadow.length > 100 && bright.length > 90);
    assert.ok(result[0].io > 0.04 && result.at(-1).io > 0.04);
    assert.ok(Math.max(...shadow.map((f) => f.mean)) < 0.7 * Math.min(...bright.map((f) => f.mean)));
    console.log('First and last full-shadow samples', shadow[0], shadow.at(-1));
    for (const f of result.filter((f) => f.i % 15 === 0))
      console.log(
        Object.values(f)
          .map((v) => v?.toFixed(3))
          .join(' '),
      );
    if (frames)
      for (let i = 0; i < 300; i += 15) {
        const pics = await p.evaluate((i) => images.slice(i, i + 15), i);
        await Promise.all(
          pics.map((jpg, j) => writeFile(frames + '/' + (i + j) + '.jpg', Buffer.from(jpg, 'base64'))),
        );
      }
    await p.keyboard.press('m');
    await p.getByRole('button', { name: 'Replay Europa eclipse' }).click();
    assert.ok((await step(5)).io > 0.08);
    const dark = await step(69);
    assert.ok(dark.io < -0.03);
    await p.keyboard.press('Space');
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (url) => {
            window.link = url;
          },
        },
      }),
    );
    await more();
    await p.getByRole('button', { name: 'Copy view link' }).click();
    const link = await p.evaluate(() => window.link);
    await p.goto(link, { waitUntil: 'networkidle' });
    const resolved = p.url();
    assert.ok(new URL(resolved).searchParams.has('phases'));
    const restored = await step(82);
    assert.ok(Math.abs(restored.io - dark.io) < 0.0001);
    assert.match(await ask(), /Io blocked the Sun/);
    await p.keyboard.press('m');
    await p.getByRole('button', { name: 'Replay Europa eclipse' }).click();
    assert.ok((await step(5)).io > 0.08);
    await p.keyboard.press('Escape');
    const back = await step(10);
    assert.ok(Math.abs(back.io - dark.io) < 0.0001);
    console.log('Replayed, shared and returned to paused alignment', dark.io, restored.io, back.io);
    assert.equal(p.url(), resolved);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto(url.href, { waitUntil: 'networkidle' });
    const held = await step(30);
    assert.ok(held.io > 0.1 && Math.abs(held.io - (await step(42)).io) < 1e-6);
    await p.keyboard.press('Space');
    assert.ok((await step(65)).io < -0.03);
    console.log('Reduced motion held until explicit play.');
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}
