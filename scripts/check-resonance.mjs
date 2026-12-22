// Capture matching phases in the actual scene, controlling only the frame clock.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const folder = process.env.FRAMES;
const fps = folder ? 30 : 12;
try {
  const flex = !!process.env.FLEX;
  for (const circular of flex ? [false] : [false, true]) {
    const mode = flex ? 'flex' : circular ? 'circular' : 'eccentric';
    const p = await browser.newPage({ baseURL: base.href, viewport: { width: 960, height: 600 } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(0, 200));
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.clock = 0;
      performance.now = () => clock;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (gl, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          scene.traverseVisible((o) => {
            // Io's plume shares its parent's destination ID. Only
            // the globe under Io's orbital plane carries the tidal scale.
            if (o.userData.destination?.id === 'io' && o.isMesh && o.parent.parent?.name === 'resonance-plane-io') {
              const center = o.getWorldPosition(o.position.clone()).project(eye);
              const planet = o.parent.parent.getWorldPosition(o.position.clone()).project(eye);
              window.reading = {
                reference: !!scene.getObjectByName('Io equal-volume reference'),
                x: (center.x + 1) * 480,
                y: (1 - center.y) * 300,
                planetX: (planet.x + 1) * 480,
                stretch: o.scale.x,
                volume: o.scale.x * o.scale.y * o.scale.z,
                distance: o.parent.position.length(),
                angle: Math.atan2(-o.parent.position.z, o.parent.position.x),
              };
            }
          });
        };
      });
    });
    await p.goto(flex ? '/?scene=io-flex' : '/?scene=resonance');
    await p.waitForFunction(() => window.reading);
    await p.waitForLoadState('networkidle');
    const sample = async (count, record = false) =>
      p.evaluate(
        async ({ count, fps, record }) => {
          const source = document.querySelector('[data-solar-canvas] canvas');
          const out = [];
          const canvas = document.createElement('canvas');
          canvas.width = 960;
          canvas.height = 600;
          const ctx = canvas.getContext('2d');
          for (let n = 0; n < count; n++) {
            window.clock += 1000 / fps;
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const snap = { ...window.reading };
            if (record) {
              ctx.drawImage(source, 0, 0, 960, 600);
              snap.jpg = canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
            }
            out.push(snap);
          }
          return out;
        },
        { count, fps, record },
      );
    const [pos] = (await sample(2 * fps)).slice(-1);
    if (!flex) {
      await p.mouse.click(pos.x, pos.y);
      const toggle = p.getByRole('button', { name: 'Compare circular orbits' });
      await toggle.waitFor();
      if (circular) await toggle.click();
    }
    await p.mouse.move(14, 14);
    await sample(2 * fps);
    if (folder) await mkdir(folder + '/' + mode, { recursive: true });
    const data = [];
    for (let batch = 0; batch < 8; batch++) {
      const frames = await sample(fps, !!folder);
      if (folder)
        await Promise.all(
          frames.map((row, i) =>
            writeFile(folder + '/' + mode + '/' + (batch * fps + i) + '.jpg', Buffer.from(row.jpg, 'base64')),
          ),
        );
      data.push(...frames);
    }
    const span = (key) => Math.max(...data.map((s) => s[key])) - Math.min(...data.map((s) => s[key]));
    const travel = data
      .slice(1)
      .reduce((sum, s, i) => sum + ((s.angle - data[i].angle + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, 0);
    console.log(mode, {
      travel,
      stretch: span('stretch'),
      distance: span('distance'),
      maxPlanetX: Math.max(...data.map((s) => s.planetX)),
    });
    assert.ok(travel > 6.1 && travel < 6.3);
    assert.ok(
      data.every(
        (s) =>
          s.planetX < 350 &&
          Math.abs(s.x - 480) < 0.01 &&
          Math.abs(s.y - 300) < 0.01 &&
          Math.abs(s.volume - 1) < 1e-6,
      ),
    );
    assert.ok(
      circular
        ? span('stretch') < 1e-6 && span('distance') < 1e-6
        : span('stretch') > 0.16 && span('distance') > 0.12,
    );
    if (flex) {
      assert.ok(data.every((frame) => frame.reference));
      for (const [name, expected] of [
        ['Io closest to Jupiter', 1.19],
        ['Io farthest from Jupiter', 1.019],
      ]) {
        await p.mouse.click(880, 530);
        await p.getByRole('button', { name }).click();
        const frames = await sample(fps * 6);
        const end = frames.at(-1);
        console.log(name, end);
        assert.deepEqual(end, frames.at(-2));
        assert.ok(Math.abs(end.stretch - expected) < 1e-6 && end.reference);
      }
      await p.keyboard.press('o');
      const circularHold = await sample(fps);
      assert.deepEqual(circularHold.at(-1), circularHold.at(-2));
      await p.keyboard.press('Space');
      const round = await sample(fps * 3);
      assert.ok(round.every((f) => Math.abs(f.stretch - circularHold.at(-1).stretch) < 1e-6));
      assert.notEqual(round.at(-1).angle, round[0].angle);
      await p.keyboard.press('h');
      await sample(fps);
      await p.keyboard.press('i');
      await p.getByText(/266 volcanic hot spots/).waitFor();
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    await p.keyboard.press('Space');
    const paused = await sample(5);
    assert.deepEqual(paused.at(-1), paused.at(-2));
    await p.keyboard.press('o');
    const alternative = await sample(5);
    assert.deepEqual(alternative.at(-1), alternative.at(-2));
    assert.ok(Math.abs(alternative.at(-1).stretch - paused.at(-1).stretch) > 0.02);
    await p.keyboard.press('o');
    const restored = await sample(5);
    assert.ok(Math.abs(restored.at(-1).stretch - paused.at(-1).stretch) < 1e-8);
    await p.keyboard.press('Escape');
    await sample(fps);
    assert.ok((await p.evaluate(() => window.reading)).x !== 480);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
