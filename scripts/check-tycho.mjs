// Run against the built preview. Read the rendered WebGL canvas without the
// controls, so their moving time label and slider cannot affect registration.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const url = new URL(
  '/planets/earth?pilot=1&moon=moon&shot=tycho-eclipse&framing=crater&utc=2025-03-14T03:50:00Z',
  base,
);
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 985, height: 895 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await page.goto(url.href);
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Panoramic').waitFor();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    const source = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    const w = (canvas.width = 985),
      h = (canvas.height = 895);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const patches = [
      [300, 420],
      [80, 540],
      [300, 620],
      [60, 785],
      [770, 775],
      [770, 615],
    ];
    const frames = [];
    let reference,
      last = -Infinity;
    // Zero-mean normalized cross-correlation ignores gain and offset. Use red
    // because it retains the most terrain detail in copper-colored totality.
    function compare(pixels, x, y) {
      let best = -Infinity,
        center,
        dx,
        dy;
      for (let v = -3; v <= 3; v++)
        for (let u = -3; u <= 3; u++) {
          let a = 0,
            b = 0,
            aa = 0,
            bb = 0,
            ab = 0,
            n = 0;
          for (let j = y; j < y + 70; j += 2)
            for (let i = x; i < x + 110; i += 2) {
              const p = reference[4 * (j * w + i)],
                q = pixels[4 * ((j + v) * w + i + u)];
              a += p;
              b += q;
              aa += p * p;
              bb += q * q;
              ab += p * q;
              n++;
            }
          const score = (ab * n - a * b) / Math.sqrt((aa * n - a * a) * (bb * n - b * b));
          if (!u && !v) center = score;
          if (score > best) {
            best = score;
            dx = u;
            dy = v;
          }
        }
      return { center, best, dx, dy };
    }
    function sample(now) {
      const minute = Number(document.querySelector('.tycho-eclipse input').value);
      // Every available frame around the reported ripple and its counterpart
      // on egress. Sample the remaining six-hour sequence at 5 Hz.
      if (now - last >= 200 || Math.abs(minute - 73) < 13 || Math.abs(minute - 287) < 13) {
        last = now;
        ctx.drawImage(source, 0, 0, w, h);
        const pixels = ctx.getImageData(0, 0, w, h).data;
        reference ??= pixels;
        let floor = 0,
          sky = 0,
          moment = 0;
        for (let j = 540; j < h; j += 5) for (let i = 0; i < w; i += 5) floor += pixels[4 * (j * w + i)];
        for (let j = 100; j < 300; j++)
          for (let i = 380; i < 600; i++) {
            const value = pixels[4 * (j * w + i)];
            sky += value;
            moment += value * i;
          }
        frames.push({
          minute,
          width: source.width,
          floor,
          skyX: moment / sky,
          regions: patches.map(([x, y]) => compare(pixels, x, y)),
        });
      }
      window.tychoFrame = requestAnimationFrame(sample);
    }
    window.tychoFrames = frames;
    window.tychoFrame = requestAnimationFrame(sample);
  });
  await button('Play').click();
  await button('Replay').waitFor({ timeout: 60000 });
  const frames = await page.evaluate(() => {
    cancelAnimationFrame(window.tychoFrame);
    return window.tychoFrames;
  });
  assert.deepEqual(errors, []);
  const first = frames[0],
    last = frames.at(-1),
    mid = frames.find((f) => f.minute >= 180);
  const failures = frames.filter((f) => f.regions.some((r) => !(r.center > 0.8) || r.best - r.center > 0.01));
  console.log({
    samples: frames.length,
    minutes: [first.minute, last.minute],
    widths: [...new Set(frames.map((f) => f.width))],
    floorRelativeToStart: [1, mid.floor / first.floor, last.floor / first.floor],
    skyShift: last.skyX - first.skyX,
    minimumCorrelation: Math.min(...frames.flatMap((f) => f.regions.map((r) => r.center))),
    unstableFrames: failures.length,
  });
  assert.ok(frames.length > 100 && first.minute <= 2 && last.minute >= 355, 'Incomplete replay');
  assert.ok(
    mid.floor < first.floor * 0.4 && last.floor > first.floor * 0.85,
    'Expected dimming and recovery',
  );
  assert.ok(Math.abs(last.skyX - first.skyX) > 2, 'Expected the eclipse to move across the sky');
  assert.ok(
    frames.every((f) => f.width === first.width),
    'Resolution changed during replay',
  );
  assert.equal(failures.length, 0, JSON.stringify(failures[0]));
} finally {
  await browser.close();
}
