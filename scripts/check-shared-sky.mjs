// Compare the WebGL scene at clipboard write time to an independent page.
// No replacement clock, traffic outside the preview or real clipboard writes.
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
const errors = [];
async function open(url, id, reduce = false) {
  const p = await browser.newPage({
    hasTouch: !!process.env.TOUCH,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
    viewport: { width: 900, height: 580 },
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(9000);
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript((id) => {
    // Keep the last completed GL image available to the copy callback.
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return getContext.call(
        this,
        type,
        type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
      );
    };
    window.photo = () => document.querySelector('[data-solar-canvas] canvas').toDataURL();
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (_, scene, eye) => {
        const bodies = {};
        scene.traverseVisible((m) => {
          const name = m.userData.destination?.id;
          if (name && m.geometry?.type === 'SphereGeometry') bodies[name] = m;
        });
        if (!bodies[id] || !bodies.jupiter) return;
        const trio = ['io', 'europa', 'ganymede'];
        window.trio = trio.every(name => scene.getObjectByName('resonance-plane-' + name) && bodies[name])
          ? trio.map(name => bodies[name].parent.position.toArray()) : null;
        const pos = (m) => m.getWorldPosition(eye.position.clone());
        const target = pos(bodies[id]);
        const radius = bodies[id].geometry.parameters.radius;
        if (eye.position.distanceTo(target) > radius * 1.02) return;
        const rays = {};
        for (const [name, m] of Object.entries(bodies)) {
          rays[name] = pos(m)
            .sub(eye.position)
            .normalize()
            .applyQuaternion(eye.quaternion.clone().invert())
            .toArray();
        }
        window.sample = {
          rays,
          spin: bodies.jupiter.rotation.y,
          site: bodies[id].worldToLocal(eye.position.clone()).toArray(),
        };
      };
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (link) => {
          window.shared = { link, frame: window.sample, photo: window.photo() };
        },
      },
    });
  }, id);
  await p.goto(url);
  if (new URL(url).searchParams.has('follow')) {
    await p.waitForLoadState("networkidle");
    await p.waitForFunction(() => window.trio);
    const before = await p.evaluate(() => window.trio);
    await dock(p, 'More');
    await p.getByRole('button', {name: 'Land on ' + id[0].toUpperCase() + id.slice(1)}).click();
    await p.waitForFunction(() => window.sample?.rays.callisto);
    await p.waitForTimeout(1800);
    const landed = await p.evaluate(() => window.trio);
    assert.deepEqual(landed, before, 'paused descent changed orbital geometry');
    if (process.env.SURFACE_MAP) await surfaceMap(p,id);
    await dock(p, 'Resume');
  }
  await p.waitForFunction(() => window.sample?.rays.callisto);
  await p.waitForTimeout(2300);
  return p;
}
async function dock(p, label) {
  const b = p.getByRole('button', { name: label, exact: true });
  if (!(await b.isVisible())) await p.keyboard.press('m');
  await b.click();
}
const difference = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const compare = (a, b) => ({
  angles: Object.fromEntries(
    Object.entries(a.rays).map(([id, ray]) => [
      id,
      (2 * Math.asin(Math.min(1, difference(ray, b.rays[id]) / 2)) * 180) / Math.PI,
    ]),
  ),
  spin: (Math.abs(Math.atan2(Math.sin(a.spin - b.spin), Math.cos(a.spin - b.spin))) * 180) / Math.PI,
  site: difference(a.site, b.site),
});
try {
  for (const [id, scene] of process.env.CYCLE ? [
    ['europa', 'resonance&follow=europa&pace=0.5&viewpoint=1,0,0,1,1,8,0,0,0'],
    ['io', 'io-flex&follow=io&pace=0.5&viewpoint=1,0,0,1,1,4,0,0,0'],
    ['ganymede', 'resonance&follow=ganymede&pace=0.5&viewpoint=1,0,0,1,1,16,1,0,0'],
  ] : [
    ['europa', 'europa'],
    ['io', 'io-plains'],
    ['ganymede', 'ganymede-grooves'],
    ['callisto', 'callisto-basin'],
  ]) {
    const sender = await open(new URL('/?scene=' + scene, base).href, id);
    await sender.waitForTimeout(1400);
    if (process.env.LOCAL_TIDE) {
      await dock(sender, 'More');
      await sender.getByRole('button', { name: 'Show the local tide' }).click();
      await sender.getByRole('button', { name: 'Visit the near diamond' }).click();
      await sender.waitForTimeout(1500);
    }
    await dock(sender, 'More');
    await sender.getByRole('button', { name: 'Copy view link' }).click();
    const { link, frame, photo } = await sender.evaluate(() => window.shared);
    await sender.waitForTimeout(600);
    const ongoing = await sender.evaluate(() => window.sample);
    assert.ok(compare(frame, ongoing).spin > 1, 'copy interrupted sender');
    await sender.close();
    const recipient = await open(link, id, id === 'ganymede');
    if (process.env.CYCLE) assert.ok(await recipient.evaluate(() => window.trio));
    assert.equal(new URL(link).searchParams.get('localTide'), process.env.LOCAL_TIDE ? '1' : null);
    if (process.env.LOCAL_TIDE) await recipient.locator('.local-tide').waitFor();
    const restored = await recipient.evaluate(() => window.sample);
    const error = compare(frame, restored);
    const result = await recipient.evaluate(async (before) => {
      const after = window.photo();
      const pixels = async (data) => {
        const image = new Image();
        image.src = data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 900;
        canvas.height = 580;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, 900, 580);
        return ctx.getImageData(0, 0, 900, 580).data;
      };
      const [a, b] = await Promise.all([pixels(before), pixels(after)]);
      let difference = 0,
        brightness = 0;
      for (let i = 0; i < a.length; i++)
        if (i % 4 !== 3) {
          difference += Math.abs(a[i] - b[i]);
          brightness += a[i];
        }
      return {
        after,
        delta: (difference * 4) / (3 * a.length),
        brightness: (brightness * 4) / (3 * a.length),
      };
    }, photo);
    if (process.env.SHOTS)
      await Promise.all(
        [photo, result.after].map((data, i) =>
          writeFile('/tmp/' + id + '-shared-' + i + '.png', Buffer.from(data.split(',')[1], 'base64')),
        ),
      );
    console.log(
      id,
      {
        delta: result.delta,
        brightness: result.brightness,
        maxAngle: Math.max(...Object.values(error.angles)),
        spin: error.spin,
      },
      link,
    );
    assert.ok(result.brightness > 4 && result.delta < 1, 'image mismatch');
    assert.equal(Object.keys(error.angles).length, 20);
    assert.ok(new URL(link).searchParams.get('phases'));
    assert.ok(
      Math.max(...Object.values(error.angles)) < 0.002 && error.spin < 0.005 && error.site < 0.000005,
    );
    await recipient.waitForTimeout(600);
    const frozen = await recipient.evaluate(() => window.sample);
    assert.ok(compare(frozen, restored).spin < 0.0001);
    await dock(recipient, 'Resume');
    await recipient.waitForTimeout(700);
    const resumed = await recipient.evaluate(() => window.sample);
    const movement = compare(frozen, resumed);
    assert.ok(movement.spin > 1 && Math.max(movement.angles.io, movement.angles.europa) > 1);
    assert.ok(movement.site < 0.000005, 'resume started flight');
    if (process.env.LOCAL_TIDE) {
      await recipient.locator('.local-tide__hide').press('Enter');
      await recipient.locator('.local-tide').waitFor({ state: 'detached' });
      await dock(recipient, 'More');
      await recipient.getByRole('button', { name: 'Copy view link' }).click();
      assert.ok(!new URL(await recipient.evaluate(() => window.shared.link)).searchParams.has('localTide'));
    }
    if (process.env.CYCLE) {
      await recipient.keyboard.press('Space');
      await recipient.keyboard.press(']');
      await recipient.waitForTimeout(150);
      const phase = await recipient.evaluate(() => window.trio);
      await recipient.keyboard.press('ArrowUp');
      await recipient.waitForTimeout(1800);
      assert.deepEqual(await recipient.evaluate(() => window.trio), phase, 'pullback changed paused geometry');
      await dock(recipient, 'More');
      await recipient.getByRole('button', {name: 'Half speed', exact:true}).waitFor();
      await recipient.getByRole('button', {name:'Copy view link'}).click();
      assert.equal(new URL(await recipient.evaluate(() => window.shared.link)).pathname.split('/')[2],
        id === 'io' ? 'io-heat' : 'resonance');
    }
    if (process.env.LOCAL_TIDE && id === 'europa') {
      await recipient.goto(link);
      await recipient.locator('.local-tide').waitFor();
      await dock(recipient, 'More');
      await recipient.getByRole('button', { name: 'Save view to journal' }).click();
      await recipient.getByRole('button', { name: 'Save on this device' }).click();
      const card = recipient.locator('dialog.logbook[open] article').first();
      assert.match(await card.innerText(), /local tide/i);
      const href = await card.locator('a').first().getAttribute('href');
      assert.equal(new URL(href, base).searchParams.get('localTide'), '1');
      await card.locator('a').first().click();
      await recipient.locator('dialog.logbook[open]').waitFor({ state: 'detached' });
      await recipient.locator('.local-tide').waitFor();
    }
    await recipient.close();
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}

// Match the interactive diagram against the rendered moon centers, then
// check what the observer sees after a quarter turn and after rewinding.
async function surfaceMap(p, id) {
  const map = p.locator('.io-orbit-guide');
  assert.equal(await map.count(), 0);
  await dock(p, 'More');
  await p.getByRole('button', { name: 'Show the orbit map', exact: true }).click();
  await map.waitFor();
  await p.waitForTimeout(500);
  const shot = async (name) => {
    if (process.env.MAP_SHOTS)
      await p.screenshot({ path: process.env.MAP_SHOTS + '/' + id + '-' + name + '.png' });
  };
  const read = async () => {
    const frame = await map.evaluate((root) => ({
      focus: root.dataset.follow,
      angles: ['io', 'europa', 'ganymede'].map((name) => {
        const group = root.querySelector('[data-moon="' + name + '"]');
        const m = group.transform.baseVal.getItem(0).matrix;
        return Math.atan2(-m.b, m.a);
      }),
      centers: window.trio,
      ...window.sample,
    }));
    assert.equal(frame.focus, id);
    for (const [i, [x, , z]] of frame.centers.entries()) {
      const delta = frame.angles[i] - Math.atan2(-z, x);
      assert.ok(Math.cos(delta) > 0.999999, 'Map drifted from the 3D orbit');
    }
    return frame;
  };
  const initial = await read();
  await shot('open');
  const rect = await map.boundingBox();
  const cx = rect.x + rect.width / 2,
    cy = rect.y + rect.height / 2;
  const touch = !!process.env.TOUCH;
  const client = await p.context().newCDPSession(p);
  const finger = (type, x, y) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  async function drag(from, to) {
    for (let i = 0; i <= 24; i++) {
      const a = from + ((to - from) * i) / 24;
      const x = cx + (Math.cos(a) * 35 * rect.width) / 168,
        y = cy - (Math.sin(a) * 35 * rect.height) / 168;
      if (touch) await finger(i ? 'touchMove' : 'touchStart', x, y);
      else {
        await p.mouse.move(x, y);
        if (!i) await p.mouse.down();
      }
      await p.waitForTimeout(35);
    }
    if (touch) await finger('touchEnd');
    else await p.mouse.up();
    await p.waitForTimeout(380);
    const result = await read();
    assert.ok(Math.cos(result.angles[0] - to) > 0.999);
    assert.ok(difference(result.site, initial.site) < 0.0001, 'Observer moved on the moon');
    return result;
  }
  const neighbor = id === 'io' ? 'europa' : 'io';
  const dot = map.locator('[data-moon="' + neighbor + '"] ellipse');
  const select = () => touch ? dot.tap() : dot.click();
  await select();
  await map.locator('[data-gradient="' + id + '"]').waitFor();
  assert.equal(await map.getAttribute('data-tide-source'), neighbor);
  assert.deepEqual((await read()).centers, initial.centers);
  const stroke = () => map.locator('[data-gradient="' + id + '"] path').last().getAttribute('stroke-width');
  const before = Number(await stroke());
  const offsets = await map.locator('[data-gradient]').evaluateAll(arcs => arcs.map(arc => {
    const disk = arc.ownerSVGElement.querySelector('[data-moon="' + arc.dataset.gradient + '"] ellipse');
    const point = new DOMPoint(disk.cx.baseVal.value, 0).matrixTransform(disk.getCTM());
    const center = arc.getCTM();
    return Math.hypot(point.x - center.e, point.y - center.f);
  }));
  assert.equal(offsets.length, 2);
  assert.ok(offsets.every(d => d < 0.01), 'Tide arcs must be centered on their moons at selection');
  const start = initial.angles[0];
  const turned = await drag(start, start + Math.PI / 2);
  await shot('turned');
  assert.ok(Math.abs(Number(await stroke()) - before) > .01);
  assert.deepEqual((await read()).centers, turned.centers);
  const skyMove = difference(
    turned.rays[id === 'io' ? 'europa' : 'io'],
    initial.rays[id === 'io' ? 'europa' : 'io'],
  );
  assert.ok(skyMove > 0.05);
  const restored = await drag(start + Math.PI / 2, start);
  console.log(id, 'sky direction change', skyMove, 'restored angles', restored.angles);
  assert.ok(restored.angles.every((angle, i) => Math.cos(initial.angles[i] - angle) > 0.999));
  const after = Number(await stroke());
  console.log(id, 'arc widths at selection and on return', before, after);
  assert.ok(Math.abs(after - before) < .01);
  await select();
  await map.locator('[data-gradient]').first().waitFor({ state: 'detached' });
  if (touch) await p.touchscreen.tap(cx, cy);
  else await p.mouse.click(cx, cy);
  await map.waitFor({ state: 'detached' });
  await client.detach();
}
