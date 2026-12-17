import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /three|shader|webgl/i.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    localStorage.setItem('graphics-quality', 'detailed');
    window.ms = 0;
    performance.now = () => ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (gl, scene, eye) => {
        const m = scene
          .getObjectByName('planet-axis-jupiter')
          ?.children.find((o) => o.userData.destination?.id === 'jupiter');
        if (!m?.material.map || !eye.isPerspectiveCamera) return;
        const u = gl.properties.get(m.material).uniforms;
        // Independent lookup of the nearest sphere vertex by map coordinates.
        if (window.index === undefined) {
          const uv = m.geometry.attributes.uv;
          let best = Infinity;
          for (let i = 0; i < uv.count; i++) {
            const d = Math.hypot(uv.getX(i) - 0.166 - 725 / 3600, uv.getY(i) - 1 + 1128 / 1800);
            if (d < best) {
              best = d;
              window.index = i;
            }
          }
        }
        const center = m.getWorldPosition(m.position.clone());
        const pos = m.localToWorld(
          m.position.clone().fromBufferAttribute(m.geometry.attributes.position, index),
        );
        const dot = pos
          .clone()
          .sub(center)
          .normalize()
          .dot(eye.getWorldPosition(m.position.clone()).sub(pos).normalize());
        pos.project(eye);
        window.reading = {
          dot,
          x: 480 * (1 + pos.x),
          y: 300 * (1 - pos.y),
          cue: u?.stormCue?.value,
          loaded: u?.opalMix?.value,
        };
      };
    });
    window.advance = async (n) => {
      const states = [];
      for (let i = 0; i < n; i++) {
        window.ms += 1000 / 30;
        await new Promise(requestAnimationFrame);
        states.push(window.reading);
      }
      return states;
    };
  });
  await p.goto('http://localhost:4318/?scene=europa', { waitUntil: 'networkidle' });
  const step = (n) => p.evaluate((n) => advance(n), n);
  await step(46);
  console.log('Initial', await p.evaluate(() => reading), errors);
  await p.keyboard.press('v');
  const field = p.getByRole('textbox', { name: 'Command' });
  await field.fill('Where is the Great Red Spot?');
  await field.press('Enter');
  const result = await step(4);
  console.log('Requested', result.at(-1));
  const samples = [];
  let shot = false;
  for (let i = 0; i < 33; i++) {
    const batch = await step(10);
    samples.push(...batch);
    const { dot, x, y, cue } = batch.at(-1);
    if (!shot && dot > 0.65 && cue === 1 && x > 0 && x < 960 && y > 0 && y < 600) {
      console.log('Marked', batch.at(-1));
      await p.screenshot({ path: '/tmp/storm83.jpg', quality: 96 });
      shot = true;
    }
  }
  const cycle = samples.slice(0, 265);
  console.log(
    'Visible',
    cycle.filter((f) => f.cue > 0).length,
    'Hidden',
    cycle.filter((f) => f.dot < -0.08).length,
  );
  assert.ok(shot && cycle.some((f) => f.dot < -0.08));
  assert.ok(cycle.every((f) => Math.abs(f.dot) < 0.08 || f.cue === Number(f.dot > 0)));
  assert.ok(samples.slice(-15).every((f) => f.cue === 0));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
