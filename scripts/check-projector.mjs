import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const shots = process.env.SHOTS;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
try {
  const p = await browser.newPage({
    ...(shots ? { recordVideo: { dir: shots, size: { width: 900, height: 720 } } } : {}),
    baseURL: process.env.BASE_URL || 'http://localhost:4396',
    viewport: { width: 1200, height: 740 },
  });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('https://pagead2.googlesyndication.com/**', (r) => r.abort());
  await p.addInitScript(() => {
    const capture = HTMLCanvasElement.prototype.captureStream;
    HTMLCanvasElement.prototype.captureStream = function (...args) {
      const stream = capture.apply(this, args);
      window.lastTrack = stream.getVideoTracks()[0];
      return stream;
    };
  });
  const ended = () => p.waitForFunction(() => window.lastTrack?.readyState === 'ended');
  const button = (name) => p.getByRole('button', { name, exact: true }).first();
  const menu = async () => {
    await p.keyboard.press('m');
    await button('More').click();
    await p.waitForTimeout(400);
  };
  const start = async () => {
    await menu();
    const popup = p.waitForEvent('popup');
    await button('Present in another window').click();
    const view = await popup;
    view.setDefaultTimeout(7000);
    view.on('pageerror', (e) => errors.push(e.message));
    await view.setViewportSize({ width: 900, height: 720 });
    await view.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
    assert.deepEqual(
      await view.evaluate(() => [
        document.body.innerText.trim(),
        document.querySelector('video').srcObject.getAudioTracks().length,
        window.opener,
      ]),
      ['', 0, null],
    );
    await p.bringToFront();
    return view;
  };
  await p.goto('/?scene=resonance', { waitUntil: 'networkidle' });
  const view = await start();
  const read = () =>
    view.evaluate(() => {
      const v = document.querySelector('video');
      const ctx = new OffscreenCanvas(150, 90).getContext('2d');
      ctx.drawImage(v, 0, 0, 150, 90);
      return Array.from(ctx.getImageData(0, 0, 150, 90).data.filter((_, i) => i % 4 === 0));
    });
  const first = await read();
  await p.waitForTimeout(1400);
  const last = await read();
  const changed = last.filter((v, i) => Math.abs(v - first[i]) > 4).length;
  console.log({ changed, peak: Math.max(...last) });
  assert.ok(changed > 15);
  await p.keyboard.down('Shift');
  await p.mouse.move(420, 275);
  await p.waitForTimeout(300);

  await view.locator('div').waitFor();
  const ring = await view.locator('div').boundingBox();
  console.log(ring);
  assert.ok(Math.abs(ring.x + ring.width / 2 - 315) < 2);
  assert.ok(Math.abs(ring.y + ring.height / 2 - (360 + (275 - 370) * 0.75)) < 2);
  if (shots) await view.screenshot({ path: shots + '/audience.png' });
  if (shots) {
    await p.mouse.move(600, 370, { steps: 32 });
    await p.waitForTimeout(550);
  }
  await p.keyboard.up('Shift');
  await view.locator('div').waitFor({ state: 'hidden' });
  await menu();
  if (shots) await p.screenshot({ path: shots + '/presenter.png' });
  await button('Stop presenting').click();
  await p.waitForTimeout(300);
  assert.ok(view.isClosed());
  await ended();
  if (shots) await view.video().saveAs(shots + '/audience.webm');
  const again = await start();
  await again.locator('video').dblclick();
  await again.waitForFunction(() => document.fullscreenElement !== null);
  await again.evaluate(() => document.exitFullscreen());
  await again.setViewportSize({ width: 1000, height: 500 });
  await p.bringToFront();
  await p.setViewportSize({ width: 900, height: 740 });
  await again.waitForFunction(() => {
    const v = document.querySelector('video');
    return Math.abs(v.videoWidth / v.videoHeight - 900 / 740) < 0.01;
  });
  await p.keyboard.down('Shift');
  await p.mouse.move(300, 320);
  await again.locator('div').waitFor();
  const wide = await again.locator('div').boundingBox();
  assert.ok(Math.abs(wide.x + wide.width / 2 - (500 - (150 * 500) / 740)) < 2);
  await p.keyboard.up('Shift');
  await again.close();
  await ended();
  await p.evaluate(() => {
    window.open = () => null;
  });
  await menu();
  await button('Present in another window').click();
  await p.getByText(/Allow pop-ups/).waitFor();
  await p.goto('/?scene=kraken', { waitUntil: 'networkidle' });
  const flight = await start();
  const playback = flight.evaluate(async () => {
    const v = document.querySelector('video');
    const ctx = new OffscreenCanvas(80, 50).getContext('2d', { willReadFrequently: true });
    let first,
      lowest = 255,
      change = 0;
    for (let i = 0; i < 90; i++) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Stalled audience video')), 3500);
        v.requestVideoFrameCallback(() => {
          clearTimeout(timer);
          resolve();
        });
      });
      ctx.drawImage(v, 0, 0, 80, 50);
      const data = ctx.getImageData(0, 0, 80, 50).data;
      first ??= data;
      let sum = 0,
        diff = 0;
      for (let j = 0; j < data.length; j += 4) {
        sum += data[j];
        diff += Math.abs(data[j] - first[j]);
      }
      lowest = Math.min(lowest, sum / 4000);
      change = Math.max(change, diff / 4000);
    }
    return { lowest, change };
  });
  await p.waitForTimeout(650);
  await p.setViewportSize({ width: 1150, height: 690 });
  await flight.setViewportSize({ width: 860, height: 540 });
  const stats = await playback;
  console.log('Kraken, 90 decoded frames', stats);
  assert.ok(stats.lowest > 30 && stats.change > 1);
  await menu();
  const closed = flight.waitForEvent('close');
  await button('Exit exploration').click();
  await closed;
  if (shots) await flight.video().saveAs(shots + '/flight.webm');
  await ended();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
