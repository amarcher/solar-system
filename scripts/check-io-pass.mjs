import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const origin = new URL(process.env.BASE_URL ?? 'http://localhost:4318').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const reduced = !!process.env.REDUCED;
  const portrait = reduced || !!process.env.PORTRAIT;
  const p = await browser.newPage({
    viewport: portrait ? { width: 390, height: 844 } : { width: 960, height: 600 },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    hasTouch: portrait,
  });
  const errors = [];
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|THREE/i.test(m.text())) errors.push(m.text());
  });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (renderer, scene, eye) => {
        if (!eye.isPerspectiveCamera) return;
        const disks = {};
        let light;
        scene.traverse((m) => {
          const id = m.userData.destination?.id;
          if ((id !== 'io' && id !== 'jupiter' && id !== 'europa') || m.geometry?.type !== 'SphereGeometry')
            return;
          const v = m.getWorldPosition(eye.position.clone()).sub(eye.position);
          if (id === 'jupiter') light = renderer.properties.get(m.material).uniforms;
          disks[id] = {
            v,
            screen: m.getWorldPosition(eye.position.clone()).project(eye).toArray(),
            size: m.geometry.parameters.radius * m.getWorldScale(v.clone()).x,
            r: Math.asin((m.geometry.parameters.radius * m.getWorldScale(v.clone()).x) / v.length()),
          };
        });
        const { io, jupiter, europa } = disks;
        const path = scene.getObjectByName('Io shadow path');
        const second = scene.getObjectByName('Europa shadow path');
        let alignment, other;
        if (io && jupiter && light?.localMoons) {
          const caster = light.localMoons.value.find((v) => Math.abs(v.w - io.size) < 1e-6);
          if (window.omitIo && caster) caster.w = 0;
          if (window.omitEuropa && europa) {
            const ice = light.localMoons.value.find((v) => Math.abs(v.w - europa.size) < 1e-6);
            if (ice) ice.w = 0;
          }
          if (second?.visible) {
            const end = (y) => second.localToWorld(eye.position.clone().set(0, y, 0)).sub(eye.position);
            const hit = end(-0.5);
            other = [
              end(0.5).distanceTo(europa.v),
              Math.abs(hit.distanceTo(jupiter.v) - jupiter.size),
              europa.v.clone().sub(hit).normalize().distanceTo(light.solarDirection.value),
              Math.abs(second.scale.x - europa.size),
            ];
          }
          if (path?.visible) {
            const end = (y) => path.localToWorld(eye.position.clone().set(0, y, 0)).sub(eye.position);
            const hit = end(-0.5);
            alignment = [
              end(0.5).distanceTo(io.v),
              Math.abs(hit.distanceTo(jupiter.v) - jupiter.size),
              io.v.clone().sub(hit).normalize().distanceTo(light.solarDirection.value),
            ];
          }
        }
        const cone = scene.getObjectByName('Europa sightline');
        const tip = cone?.localToWorld(eye.position.clone().set(0, 0.5, 0));
        const tangent = cone?.localToWorld(eye.position.clone().set(1, -0.5, 0));
        if (io && jupiter && europa)
          window.gap = {
            clouds: light?.opalMix?.value,
            alignment, other,
            fades: [path, second].map((mesh) => mesh?.visible ? mesh.material.uniforms.fade.value : 0),
            tangent: cone?.visible
              ? tangent.distanceTo(jupiter.v.clone().add(eye.position)) / jupiter.size
              : null,
            site: cone?.visible ? tip.distanceTo(europa.v.clone().add(eye.position)) / europa.size : null,
            ioSize: io.size,
            radius: io.v.distanceTo(jupiter.v),
            position: io.v.clone().sub(jupiter.v).toArray(),
            screens: [io.screen, europa.screen, jupiter.screen],
            gap: io.v.angleTo(jupiter.v) - io.r - jupiter.r,
            near: io.v.length() < jupiter.v.length(),
            r: io.r,
            j: jupiter.r,
          };
      };
    });
  });
  await p.goto(origin + '/?scene=io-transit');
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => window.gap);
  await p.mouse.move(5, 5);
  const folder = process.env.FRAMES;
  if (folder) await mkdir(folder, { recursive: true });
  const run = async (n, save = false) =>
    p.evaluate(
      async ([n, save]) => {
        const out = [];
        const canvas = document.querySelector('[data-solar-canvas] canvas');
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 24;
          await new Promise((r) => requestAnimationFrame(r));
          out.push({
            ...window.gap,
            image: save ? canvas.toDataURL('image/jpeg', 0.94).split(',')[1] : null,
          });
        }
        return out;
      },
      [n, save],
    );
  if (reduced) {
    const still = await run(18);
    assert.ok(still.every((sample) => Math.abs(sample.gap - still[0].gap) < 1e-7));
    await p.keyboard.press('Space');
  }
  if (process.env.SHADOW) {
    const pass = await run(190);
    if (process.env.OPAL) assert.equal(pass.at(-1).clouds, 1, 'Hubble map unavailable during shadow check');
    await p.keyboard.press('Space');
    await run(5);
    // Same camera and instant, omitting just Io from the shader's blockers.
    const changes = await p.evaluate(async () => {
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      async function read(omit) {
        window.omitIo = omit;
        await new Promise((resolve) => requestAnimationFrame(resolve));
        ctx.drawImage(source, 0, 0);
        return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      }
      const before = await read(false),
        without = await read(true),
        after = await read(false);
      let lighter = 0,
        drift = 0;
      for (let i = 1; i < before.length; i += 4) {
        if (without[i] - before[i] > 15) lighter++;
        if (Math.abs(after[i] - before[i]) > 2) drift++;
      }
      return { lighter, drift };
    });
    console.log('Shadow pixels', changes);
    assert.ok(changes.lighter > 100 && changes.drift < 10);
    await p.keyboard.press('ArrowUp');
    const held = (await run(55)).at(-1);
    await p.screenshot({ path: '/tmp/io-shadow-path.jpg' });
    console.log('Io, Jupiter surface and lamp direction errors', held.alignment);
    assert.ok(held.alignment?.every((error) => error < 1e-6));
    await p.keyboard.press('c');
    assert.equal((await run(4)).at(-1).alignment, undefined);
    assert.deepEqual(errors, []);
  } else if (process.env.ABOVE) {
    const frames = await run(194, !!folder);
    const start = frames.at(-1);
    if (portrait) {
      await p.touchscreen.tap(22, 77);
      await p.getByRole('button', { name: 'Pull back', exact: true }).tap({ timeout: 3000 });
    } else await p.keyboard.press('ArrowUp');
    const above = await run(55, !!folder);
    const last = above.at(-1);
    console.log('size', start.ioSize, last.ioSize, 'framing', last.screens);
    await p.screenshot({ path: '/tmp/above-' + reduced + '.jpg' });
    assert.ok(Math.abs(last.tangent - 1) < 1e-6 && Math.abs(last.site - 1.0068) < 1e-6);
    const speed = (a, b) => Math.hypot(...a.position.map((x, i) => x - b.position[i]));
    const initial = speed(start, frames.at(-2));
    console.log('motion', initial, speed(above[0], start), speed(last, above.at(-2)));
    assert.ok(Math.abs(start.ioSize - last.ioSize) < 1e-10);
    assert.ok(last.screens.every(([x, y]) => Math.abs(x) < 0.98 && Math.abs(y) < 0.98));
    let prev = start;
    for (const f of above) {
      assert.ok(Math.abs(speed(f, prev) / initial - 1) < 0.04, 'unexpected speed change');
      prev = f;
    }
    if (portrait) await p.getByRole('button', { name: 'Back', exact: true }).tap({ timeout: 3000 });
    else await p.keyboard.press('ArrowDown');
    const back = await run(70, !!folder);
    if (folder)
      await Promise.all(
        [...frames, ...above, ...back].map((v, i) =>
          writeFile(folder + '/' + i + '.jpg', Buffer.from(v.image, 'base64')),
        ),
      );
    assert.ok(Math.abs(back.at(-1).ioSize - start.ioSize) < 1e-10);
    assert.ok(back.at(-1).j > 0.4);
    for (const f of [...above, ...back]) {
      const [x, y, z] = f.screens[2];
      assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1, 'lost Jupiter during the turn');
    }
    await p.keyboard.press('Space');
    const frozen = (await run(3)).at(-1);
    await p.keyboard.press('ArrowUp');
    const held = await run(45);
    assert.ok(
      held.every((sample) => speed(sample, frozen) < 1e-8),
      'pullback advanced a paused transit',
    );
    assert.ok(held.at(-1).site);
    await p.keyboard.press('c');
    assert.equal((await run(4)).at(-1).site, null);
    await p.keyboard.press('c');
    assert.ok((await run(4)).at(-1).site);
    assert.deepEqual(errors, []);
  } else {
    const rows = await run(24 * 15, !!folder);
    function checkPass(samples) {
      const contacts = samples.filter((row) => row.near && row.gap < 0);
      assert.ok(contacts.length > 48 && contacts.length < 130);
      assert.ok(samples[0].gap > 0 && samples.at(-1).gap > 0);
      assert.ok(
        contacts.some((row) => row.gap < -2 * row.r),
        'Io never cleared the near limb',
      );
      console.log(
        'First and last overlap frames',
        samples.indexOf(contacts[0]),
        samples.indexOf(contacts.at(-1)),
      );
    }
    checkPass(rows);
    await p.keyboard.press('Space');
    const stopped = await run(14);
    assert.ok(stopped.every((frame) => Math.abs(frame.gap - stopped[0].gap) < 1e-7));
    await p.keyboard.press('v');
    const field = p.getByRole('textbox', { name: 'Command' });
    await field.fill('Replay the Io transit');
    await field.press('Enter');
    await field.waitFor({ state: 'hidden' });
    if (reduced) await p.keyboard.press('Space');
    checkPass(await run(300));
    if (portrait) {
      await p.touchscreen.tap(35,155);
      await p.getByRole('button',{name:'More',exact:true}).tap();
      await p.getByRole('button',{name:'Replay and pause at full transit'}).tap();
    } else {
      await p.keyboard.press('v');
      await field.fill('Pause at full transit');
      await field.press('Enter');
      await field.waitFor({ state:'hidden' });
    }
    const held = await run(228);
    const first = held.findIndex(row => row.near && row.gap < -2 * row.r);
    assert.ok(first > 0 && first < held.length - 24);
    const final = held.at(-1);
    assert.ok(final.near && final.gap < -2 * final.r);
    assert.ok(Math.abs(held[first+5].gap - final.gap) < 1e-7, 'stop overshot full contact');
    assert.ok(held.slice(-24).every(row => Math.abs(row.gap - final.gap) < 1e-7));
    console.log('Full disk from Europa, first contact and stop', first, final.gap, final.r);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/io-held-'+(portrait?'phone':'desktop')+'.png'});
    if (!process.env.PAIR || !portrait) {
      await p.keyboard.press('Space');
      assert.ok(Math.abs((await run(20)).at(-1).gap - final.gap) > .001);
    }
    if (process.env.PAIR) {
      if (portrait) {
        const stop = p.getByRole('button', { name: 'Replay and pause at both shadows' });
        if (!(await stop.isVisible())) {
          const more = p.getByRole('button', { name: 'More', exact: true });
          if (!(await more.isVisible())) await p.touchscreen.tap(35, 155);
          await more.tap();
        }
        await stop.tap();
      } else {
        await p.keyboard.press('v');
        await field.fill('Show me both shadows');
        await field.press('Enter');
        await field.waitFor({ state: 'hidden' });
      }
      const pair = await run(300);
      const last = pair.at(-1);
      console.log('Io and Jupiter centers', last.screens[0], last.screens[2]);
      assert.ok(last.gap > 0 && pair.some((row) => row.gap < -2 * row.r));
      assert.ok(pair.slice(-24).every((row) => Math.abs(row.gap - last.gap) < 1e-7));
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-pair-' + (portrait ? 'phone' : 'desktop') + '.png' });
      // Disable one caster at a time in the same held frame. Each should
      // reveal a separate patch of brighter clouds, with Europa's larger.
      const pixels = await p.evaluate(async () => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const { width, height } = source;
        const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
        async function read(id) {
          window.omitIo = id === 'io';
          window.omitEuropa = id === 'europa';
          await new Promise(requestAnimationFrame);
          ctx.drawImage(source, 0, 0);
          return ctx.getImageData(0, 0, width, height).data;
        }
        const before = await read(), io = await read('io'), europa = await read('europa'), after = await read();
        const centers = { io: [0, 0], europa: [0, 0] };
        const counts = { io: 0, europa: 0, overlap: 0, drift: 0 };
        const mark = (id, i) => {
          counts[id]++;
          centers[id][0] += Math.floor(i / 4) % width;
          centers[id][1] += Math.floor(i / (4 * width));
        };
        for (let i = 1; i < before.length; i += 4) {
          const a = io[i] - before[i] > 15, b = europa[i] - before[i] > 15;
          if (a) mark('io', i);
          if (b) mark('europa', i);
          if (a && b) counts.overlap++;
          if (Math.abs(after[i] - before[i]) > 2) counts.drift++;
        }
        const rect = source.getBoundingClientRect();
        for (const id of ['io', 'europa']) {
          centers[id][0] = rect.left + rect.width * centers[id][0] / (width * counts[id]);
          centers[id][1] = rect.top + rect.height * centers[id][1] / (height * counts[id]);
        }
        return { ...counts, centers };
      });
      console.log('Shadow pair pixels', pixels);
      assert.ok(pixels.io > 100 && pixels.europa > pixels.io && pixels.overlap < 10 && pixels.drift < 10);
      for (const id of ['io', 'europa']) {
        const [x, y] = pixels.centers[id];
        if (portrait) await p.touchscreen.tap(x, y);
        else await p.mouse.click(x, y);
        const up = (await run(60)).at(-1);
        console.log('Paths from', id, up.alignment, up.other, up.fades);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-path-' + id + '-' + portrait + '.png' });
        assert.ok(up.alignment?.every((e) => e < 1e-6) && up.other?.every((e) => e < 1e-6));
        assert.ok(id === 'io' ? up.fades[0] > up.fades[1] : up.fades[1] > up.fades[0]);
        assert.ok(up.position.every((v, i) => Math.abs(v - last.position[i]) < 1e-8));
        await p.keyboard.press('c');
        assert.deepEqual((await run(3)).at(-1).fades, [0, 0]);
        await p.keyboard.press('c');
        await run(4);
        await p.keyboard.press('ArrowDown');
        const back = (await run(65)).at(-1);
        assert.deepEqual(back.fades, [0, 0]);
        assert.ok(Math.abs(back.gap - last.gap) < 1e-7);
      }
      await p.keyboard.press('Space');
      assert.ok(Math.abs((await run(15)).at(-1).gap - last.gap) > .001);
    }
    if (folder)
      await Promise.all(
        rows.map((v, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(v.image, 'base64'))),
      );
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}
