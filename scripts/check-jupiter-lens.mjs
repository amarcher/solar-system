import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ viewport: { width: 930, height: 580 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|THREE|GL_INVALID/i.test(m.text()))
      errors.push(m.text().slice(0, 300));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    localStorage.setItem('graphics-quality', 'detailed');
    window.time = 0;
    performance.now = () => time;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (gl, scene) => {
        const m = scene
          .getObjectByName('planet-axis-jupiter')
          ?.children.find((o) => o.userData.destination?.id === 'jupiter');
        if (!m?.material.map) return;
        const u = gl.properties.get(m.material).uniforms;
        window.wind = {phase:u?.windPhase?.value, ready:u?.windStrength?.value};
        window.opal = u?.opalMix?.value;
      };
    });
  });
  await p.goto(new URL('/?scene=europa', base).href, { waitUntil: 'networkidle' });
  const sample = async (n, measure = false, record = false, dt = 1000 / 30) => {
    const result = await p.evaluate(
      async ([n, measure, save, step]) => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const canvas = document.createElement('canvas');
        canvas.width = 930;
        canvas.height = 580;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        let last,
          contrast = 0,
          delta = 0,
          jumps = 0,
          count = 0;
        const frames = [];
        for (let i = 0; i < n; i++) {
          window.time += step;
          await new Promise(requestAnimationFrame);
          if (!measure) continue;
          ctx.drawImage(source, 0, 0, 930, 580);
          const data = ctx.getImageData(120, 90, 690, 400).data;
          if (last)
            for (let j = 1; j < data.length - 24; j += 8) {
              if (Math.floor(j / 4) % 690 >= 684) continue;
              contrast += Math.abs(data[j] - data[j + 24]);
              const d = Math.abs(data[j] - last[j]);
              delta += d;
              if (d > 28) jumps++;
              count++;
            }
          last = data;
          if (save) frames.push(canvas.toDataURL('image/jpeg', 0.97).split(',')[1]);
        }
        return { contrast: contrast / count, delta: delta / count, jumps: (100 * jumps) / count, frames };
      },
      [n, measure, !!folder && record, dt],
    );
    if (folder)
      await Promise.all(
        result.frames.map((frame, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(frame, 'base64'))),
      );
    delete result.frames;
    return result;
  };
  await sample(60, false, false, 1000 / 60);
  assert.deepEqual(errors, []);
  assert.equal(await p.evaluate(() => window.opal), 1);
  await p.keyboard.press('4');
  await sample(36, false, false, 1000 / 60);
  const initial = await p.evaluate(() => window.wind);
  assert.equal(initial.ready,1);
  const flight = await sample(90, true, true, 1000 / 60);
  console.log('Telescope playback', flight);
  assert.notEqual(await p.evaluate(() => window.wind.phase),initial.phase);
  await p.keyboard.press('Space');
  await sample(20);
  const pausedPhase = await p.evaluate(() => window.wind.phase);
  const held = await sample(10, true);
  console.log('Paused', held);
  assert.equal(await p.evaluate(() => window.wind.phase),pausedPhase);
  assert.ok(
    flight.contrast > 1.2 && flight.delta > 0 && flight.jumps < 0.2,
    'Cloud texture is flat, frozen or flashing',
  );
  assert.ok(held.contrast > 1 && held.delta === 0, 'Paused belts lost contrast or drifted');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
