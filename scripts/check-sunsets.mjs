// Read the actual solar disc above the dots and the reflection. Capture
// optional fixed-step frames for visual review without the dialog overlay.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.argv[2] ?? 'http://localhost:4326');
const folder = process.env.SUNSET_FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({
    viewport: { width: 960, height: 600 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.clock = 0;
    performance.now = () => window.clock;
  });
  await p.goto(new URL('/?observation=sunsets', base).href, { waitUntil: 'networkidle' });
  const stage = p.getByRole('dialog', { name: 'A year of sunsets' });
  await stage.waitFor();
  const read = () =>
    p.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      for (let i = 0; i < 4; i++) {
        window.clock += 40;
        await new Promise(requestAnimationFrame);
      }
      ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 960, 600);
      const pixels = ctx.getImageData(0, 328, 960, 1).data;
      const hot = [];
      for (let x = 0; x < 960; x++) if (pixels[4 * x + 2] > 205 && pixels[4 * x + 1] > 243) hot.push(x);
      return [hot.length, (hot.at(-1) + hot[0] + 1) / 2];
    });
  const bearings = [
    241.964, 246.672, 258.29, 271.377, 285.405, 295.506, 299.312, 295.282, 284.769, 270.882, 257.168, 246.069,
    241.963,
  ];
  let maximum = 0;
  for (const [index, az] of bearings.entries()) {
    if (index) await p.keyboard.press('ArrowRight');
    const [span, center] = await read();
    assert.ok(span > 8 && span < 35, 'disc width ' + span + ' px at ' + index);
    maximum = Math.max(maximum, Math.abs(center - (0.5 + (az - 270) / 86) * 960));
  }
  console.log('Maximum horizontal error at 960px:', maximum);
  assert.ok(maximum < 2);
  await p.touchscreen.tap(807, 339);
  assert.equal(await stage.locator('input').inputValue(), '6');
  await stage.getByRole('slider').fill('0');
  await stage.getByRole('button', { name: 'Play', exact: true }).tap();
  const frames = await p.evaluate(async (record) => {
    const source = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    const frames = [];
    for (let i = 0; i < 376; i++) {
      if (i) window.clock += 40;
      await new Promise(requestAnimationFrame);
      if (record) {
        ctx.drawImage(source, 0, 0, 960, 600);
        frames.push(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]);
      }
    }
    return frames;
  }, !!folder);
  await stage.getByRole('button', { name: 'Replay' }).waitFor({ timeout: 4000 });
  if (folder)
    await Promise.all(frames.map((f, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(f, 'base64'))));
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'A year of sunsets' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Thirteen directions, touch selection, replay and story return passed');
} finally {
  await browser.close();
}
