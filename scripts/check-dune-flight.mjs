// Drive the actual landing and takeoff at a fixed simulation rate. Compare
// uncompressed WebGL readbacks before writing any optional preview frames.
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
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(-400));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (_, scene, eye) => {
        if (!scene.children.some((m) => m.material?.uniforms?.gridCenter)) return;
        window.position = eye.position.toArray();
      };
    });
  });
  await p.goto(new URL('/?scene=titan', base).href);
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => window.position, {}, { timeout: 8000 });
  await p.evaluate(() => {
    const src = document.querySelector('[data-solar-canvas] canvas');
    const copy = document.createElement('canvas');
    copy.width = 960;
    copy.height = 600;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    let prev;
    window.sample = async (n, save) => {
      const frames = [];
      for (let i = 0; i < n; i++) {
        window.ms += 1000 / 30;
        await new Promise(requestAnimationFrame);
        ctx.drawImage(src, 0, 0, 960, 600);
        const pix = ctx.getImageData(80, 394, 800, 186).data;
        let jumps = 0,
          diff = 0,
          texture = 0;
        for (let j = 1; j < pix.length - 16; j += 8) {
          const d = prev ? Math.abs(pix[j] - prev[j]) : 0;
          diff += d;
          if (d > 28) jumps++;
          texture += Math.abs(pix[j] - pix[j + 16]);
        }
        const scale = 8 / pix.length;
        frames.push({
          pos: window.position,
          texture: texture * scale,
          jumps: jumps * scale * 100,
          diff: diff * scale,
          jpg: save ? copy.toDataURL('image/jpeg', 0.96).split(',')[1] : undefined,
        });
        prev = pix;
      }
      return frames;
    };
  });
  let index = 0;
  async function measure(name, count) {
    const rows = [];
    for (let i = 0; i < count; i += 30) {
      const batch = await p.evaluate(
        ([n, save]) => window.sample(n, save),
        [Math.min(30, count - i), !!folder],
      );
      if (folder)
        await Promise.all(
          batch.map(({ jpg }) => writeFile(folder + '/' + index++ + '.jpg', Buffer.from(jpg, 'base64'))),
        );
      rows.push(...batch.map(({ pos, diff, jumps, texture }) => ({ pos, diff, jumps, texture })));
    }
    const mean = (key) => rows.reduce((sum, row) => sum + row[key], 0) / count;
    console.log(name, {
      end: rows.at(-1).pos,
      texture: mean('texture'),
      jumpPercent: mean('jumps'),
      maxDelta: Math.max(...rows.map((r) => r.diff)),
    });
    return rows;
  }
  const arrival = await measure('approach', 228);
  const still = await measure('landed', 32);
  const [x, y, z] = still.at(-1).pos;
  assert.ok(Math.abs(x) + Math.abs(z) < 1e-5 && y > 1 && y < 10);
  assert.ok(arrival[0].pos[2] - z > 40);
  assert.ok(
    still.every((r) => r.diff === 0 && r.texture > 2.4),
    'ground changed or disappeared after touchdown',
  );
  await p.keyboard.press('f');
  const flight = await measure('takeoff', 150);
  assert.ok(flight.at(-1).pos[2] < -50);
  assert.ok(
    flight.every((r) => r.diff < 20),
    'abrupt change during flight',
  );
  await p.keyboard.press('l');
  const descent = await measure('second landing', 300);
  assert.ok(descent.at(-1).pos[1] < flight.at(-1).pos[1] - 2);
  assert.ok(descent.every((row) => row.pos[2] === flight.at(-1).pos[2]));
  // Large per-pixel changes include genuine travel as well as aliasing.
  // Guard the same route and speed, rather than assuming all motion is noise.
  assert.ok(flight.reduce((sum, row) => sum + row.jumps, 0) / flight.length < 3.2);
  const again = await measure('landed again', 15);
  assert.ok(again.every((r) => r.diff === 0 && r.texture > 2.4));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
