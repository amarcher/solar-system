// Replay one low pass at a fixed simulation speed, independent of GPU readback cost.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|three\.|react/i.test(m.text())) errors.push(m.text());
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.clockMs = 0;
    performance.now = () => window.clockMs;
  });
  await p.goto(new URL('/?scene=io-plains', base).href);
  await p.waitForLoadState('networkidle');
  const result = await p.evaluate(async (record) => {
    const source = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let last, previous, lastLight;
    let maxLightStep = 0;
    let jitter = 0,
      hot = 0,
      dark = 0,
      texture = 0,
      jumps = 0,
      count = 0;
    const frames = [];
    for (let frame = 0; frame < 216; frame++) {
      window.clockMs += 1000 / 30;
      await new Promise(requestAnimationFrame);
      ctx.drawImage(source, 0, 0);
      if (record) frames.push(canvas.toDataURL('image/jpeg', 0.96).split(',')[1]);
      const pixels = ctx.getImageData(0, 285, 960, 315).data;
      // Distant ridge moves slowly. Measure second differences there,
      // excluding the rapidly passing foreground from the shimmer check.
      if (previous) {
        for (let y = 0; y < 56; y += 2)
          for (let x = 0; x < 960; x += 2) {
            const i = 4 * (y * 960 + x) + 1;
            jitter += Math.abs(pixels[i] - 2 * last[i] + previous[i]);
          }
      }
      previous = last;
      last = pixels;
      if (frame < 120 || frame >= 180) continue;
      // The crust moves quickly under the camera. Check for a whole
      // foreground flash separately from individual moving edges.
      let light = 0, samples = 0;
      for (let y = 90; y < 315; y += 2)
        for (let x = 0; x < 956; x += 2) {
          const i = 4 * (y * 960 + x);
          if (Math.abs(pixels[i + 1] - previous[i + 1]) > 28) jumps++;
          light += .2126 * pixels[i] + .7152 * pixels[i+1] + .0722 * pixels[i+2];
          samples++;
          if (pixels[i] > 185 && pixels[i + 1] < 165) hot++;
          if (pixels[i] < 60) dark++;
          texture += Math.abs(pixels[i + 1] - pixels[i + 17]);
          count++;
        }
      light /= samples;
      if (lastLight !== undefined) maxLightStep = Math.max(maxLightStep, Math.abs(light - lastLight));
      lastLight = light;
    }
    return {
      frames,
      ridge: jitter / (214 * 28 * 480),
      hot: hot / count,
      dark: dark / count,
      detail: texture / count,
      maxLightStep,
      jumps: (100 * jumps) / count,
    };
  }, !!folder);
  const { frames, ...metrics } = result;
  console.log(metrics);
  // The orbit clock and local flight are independent on Io. Stop both.
  await p.keyboard.press('f');
  // Hover over the same ground. A plume should keep moving until time stops.
  const plumeChange = () => p.evaluate(async () => {
    const source = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    canvas.width = 110;
    canvas.height = 100;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let before, previous;
    let maxStep = 0;
    for (let i = 0; i <= 60; i++) {
      window.clockMs += 1000 / 30;
      await new Promise(requestAnimationFrame);
      if (i < 30) continue;
      ctx.drawImage(source, 165, 115, 110, 100, 0, 0, 110, 100);
      const data = ctx.getImageData(0, 0, 110, 100).data;
      // A moving grain may change a pixel rapidly. Track the whole
      // canopy crop on every frame so a one-frame flash cannot hide.
      let brightness = 0;
      for (let j = 0; j < data.length; j += 4)
        brightness += (data[j] + 2 * data[j + 1] + data[j + 2]) / 4;
      brightness /= 11000;
      if (previous !== undefined) maxStep = Math.max(maxStep, Math.abs(brightness - previous));
      previous = brightness;
      if (!before) before = data;
      if (i < 60) continue;
      let blue = 0, delta = 0;
      for (let j = 2; j < data.length; j += 4) {
        blue += data[j] - data[j - 2];
        delta += Math.abs(data[j] - before[j]);
      }
      return { blue: blue / 11000, delta: delta / 11000, maxStep };
    }
  });
  const active = await plumeChange();
  await p.keyboard.press('Space');
  const frozen = await plumeChange();
  console.log('Canopy', {active, frozen});
  assert.ok(active.maxStep < 5 && frozen.maxStep < .1, 'unexpected flash in the plume');
  assert.ok(active.blue > 25 && active.delta > 4, 'expected moving blue plume in hover');
  assert.ok(frozen.blue > 25 && frozen.delta < 0.1, 'plume vanished or moved while paused');
  const paused = await p.evaluate(async () => {
    const source = document.querySelector('[data-solar-canvas] canvas');
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let reference,
      max = 0,
      sum = 0,
      n = 0;
    for (let i = 0; i < 48; i++) {
      window.clockMs += 1000 / 30;
      await new Promise(requestAnimationFrame);
      if (i < 30) continue;
      ctx.drawImage(source, 0, 0);
      const frame = ctx.getImageData(0, 375, 960, 225).data;
      if (!reference) {
        reference = frame;
        continue;
      }
      for (let j = 1; j < frame.length; j += 4) {
        const d = Math.abs(frame[j] - reference[j]);
        max = Math.max(max, d);
        sum += d;
        n++;
      }
    }
    return { max, mean: sum / n };
  });
  console.log('Paused foreground change', paused);
  assert.deepEqual(errors, []);
  assert.ok(paused.max <= 1 && paused.mean < 0.001, 'ground changed while both clocks were stopped');
  assert.ok(metrics.maxLightStep < 6, 'abrupt change in foreground brightness');
  assert.ok(metrics.jumps < 8.5, 'frequent large brightness changes across the flow');
  assert.ok(metrics.ridge < 5, 'shimmer along the ridge');
  assert.ok(metrics.hot > 0.02 && metrics.dark > 0.06, 'missing glowing channels or dark crust');
  assert.ok(metrics.detail > 4.2, 'foreground has lost fine detail');
  await Promise.all(
    frames.map((frame, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(frame, 'base64'))),
  );
} finally {
  await browser.close();
}
