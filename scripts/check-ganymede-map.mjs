// Track the two sides of the monochrome/color join on the actual orbiting
// ellipsoid. Use source UVs, not a fixed screen-space patch or shadow.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ baseURL, viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(-500));
  });
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (s.isScene)
        s.onBeforeRender = (_, s, c) => {
          if (c.isPerspectiveCamera) {
            window.scene = s;
            window.cam = c;
          }
        };
    });
  });
  await p.goto('/?scene=ganymede-flex');
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => {
    const plane = window.scene?.getObjectByName('resonance-plane-ganymede');
    let ready = false;
    plane?.traverseVisible(o => {
      if (o.userData.destination?.id === 'ganymede' && o.material?.map?.image?.width === 2048) ready = true;
    });
    return ready;
  }, null, { timeout: 8000 });
  assert.equal(await p.evaluate(() => !!scene.getObjectByName('ganymede-aurora')), false);
  await p.evaluate(async () => {
    const src = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let mesh;
    scene.traverseVisible((o) => {
      if (o.isMesh && o.userData.destination?.id === 'ganymede') mesh = o;
    });
    if (mesh.material.map.image.width !== 2048) throw Error(mesh.material.map.image.src);
    const tick = async () => {
      window.ms += 1000 / 24;
      await new Promise(requestAnimationFrame);
    };
    for (let i = 0; i < 48; i++) await tick();
    const v = mesh.position.clone();
    const sample = (data, x, y) => {
      const phi = (2 * Math.PI * x) / 1024,
        t = (Math.PI * y) / 512;
      v.set(-Math.cos(phi) * Math.sin(t), Math.cos(t), Math.sin(phi) * Math.sin(t));
      mesh.localToWorld(v.multiplyScalar(mesh.geometry.parameters.radius)).project(cam);
      const i = (Math.floor((1 - v.y) * 300) * 960 + Math.floor((1 + v.x) * 480)) * 4;
      return (data[i] + data[i + 1] + data[i + 2]) / 3;
    };
    // Measured map coordinates at six-pixel intervals in the 1k source.
    const edges = [
      [322, 426],
      [325, 412],
      [329, 401],
      [332, 392],
      [335, 385],
      [337, 379],
      [339, 373],
      [341, 368],
      [342, 363],
      [344, 359],
      [344, 356],
    ];
    window.measure = async (record) => {
      const rows = [];
      for (let frame = 0; frame < 24; frame++) {
        await tick();
        if (!record && frame % 4) continue;
        ctx.drawImage(src, 0, 0, 960, 600);
        const data = ctx.getImageData(0, 0, 960, 600).data;
        const delta = [],
          detail = [];
        edges.forEach(([left, right], i) => {
          for (let y = 72 + i * 6; y <= 76 + i * 6; y++) {
            for (const d of [3, 4, 5]) {
              delta.push(
                sample(data, left - d, y) - sample(data, left + d, y),
                sample(data, right + d, y) - sample(data, right - d, y),
              );
            }
            for (let x = left + 6; x < right - 6; x += 3)
              detail.push(Math.abs(sample(data, x, y) - sample(data, x, y + 2)));
          }
        });
        rows.push({ delta, detail, jpg: record ? canvas.toDataURL('image/jpeg', 0.95).split(',')[1] : undefined });
      }
      return rows;
    };
  });
  const all = [],
    folder = process.env.FRAMES;
  if (folder) await mkdir(folder, { recursive: true });
  for (let second = 0; second < 32; second++) {
    const record = !!folder && second < 5;
    const rows = await p.evaluate((record) => window.measure(record), record);
    if (record)
      await Promise.all(
        rows.map(({ jpg }, i) => writeFile(folder + '/' + (second * 24 + i) + '.jpg', Buffer.from(jpg, 'base64'))),
      );
    all.push(...rows.filter((_, i) => !record || i % 4 === 0));
  }
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const edge = all.flatMap((r) => r.delta);
  const difference = mean(edge.map(Math.abs)),
    detail = mean(all.flatMap((r) => r.detail));
  console.log({ frames: all.length, difference, bias: mean(edge), detail });
  assert.deepEqual(errors, []);
  // Uncorrected joins measured 7.73 levels absolute and 7.56 signed
  // in this shot. Flattening the entire region would also erase relief.
  assert.equal(all.length, 192);
  assert.ok(difference < 5.6 && Math.abs(mean(edge)) < 4, 'exposure jump at the mosaic join');
  assert.ok(detail > 1.7, 'lost local contrast in the monochrome swath');
} finally {
  await browser.close();
}
