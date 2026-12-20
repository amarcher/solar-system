import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const origin = new URL(process.env.BASE_URL ?? 'http://localhost:4326').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 670 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.time = 0;
      performance.now = () => time;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const arcs = ['io', 'europa', 'ganymede'].map((id) =>
            scene.getObjectByName(id + ' equal-time arc'),
          );
          if (!arcs.every(Boolean)) return;
          window.read = () =>
            arcs.map((arc) => {
              const path = arc.geometry.attributes.position;
              const point = arc.position.clone().fromBufferAttribute(path, 48);
              const v = arc.localToWorld(point.clone()).project(eye);
              return {
                moon: arc.parent.children.find((c) => c.isGroup).position.toArray(),
                past: point.toArray(),
                xy: [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2],
                preview: arc.material.uniforms.preview.value,
              };
            });
        };
      });
    });
    await p.goto(origin + '/?scene=resonance&alignment=opposite-sides');
    await p.waitForFunction(() => window.read);
    const step = (ms) =>
      p.evaluate(async (ms) => {
        for (let t = 0; t < ms; t += 50) {
          window.time += 50;
          await new Promise(requestAnimationFrame);
        }
        return read();
      }, ms);
    const before = await step(8500);
    const xy = before[0].xy;
    console.log(touch, xy);
    if (!touch) {
      await p.mouse.move(...xy);
      const marks = await step(150);
      console.log(marks.map((m) => m.preview));
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/sweep-web.png' });
      assert.ok(marks.every((m) => Math.abs(m.preview - 0.5) < 0.01));
      await p.mouse.click(...xy);
    } else await p.touchscreen.tap(...xy);
    const after = await step(500);
    const differences = after.map((m, i) => Math.hypot(...m.moon.map((x, j) => x - before[i].past[j])));
    console.log('Position errors', differences);
    assert.ok(differences.every((d) => d < (touch ? 0.3 : 0.01)));
    if (!touch) {
      await p.keyboard.press('Space');
      const playing = await step(2000);
      await p.mouse.click(...playing[0].xy);
      const resumed = await step(500);
      const moved = await step(500);
      for (const [i, moon] of resumed.entries()) {
        const distance = (from,to) => Math.hypot(...from.map((x,j)=>x-to[j]));
        assert.ok(distance(moon.moon,playing[i].past)<distance(moon.moon,playing[i].moon));
        assert.ok(distance(moved[i].moon,moon.moon)>.05);
      }
      console.log('Trail selection during playback kept all three moons moving');
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
