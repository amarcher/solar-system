import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const folder = process.env.SHOTS;
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const phone of [false, true]) {
    const p = await b.newPage({
      baseURL,
      viewport: phone ? { width: 390, height: 844 } : { width: 1120, height: 700 },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const errors = [],
      requests = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    let fail = phone;
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== new URL(baseURL).origin) return r.abort();
      if (u.pathname.startsWith('/audio/jezero/')) {
        requests.push(u.pathname);
        if (fail) return r.fulfill({ status: 503, body: '' });
      }
      return r.continue();
    });
    // Tap both gain nodes feeding the real audio output without replacing it.
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      window.gains = [];
      AudioNode.prototype.connect = function (dest, ...args) {
        if (this instanceof GainNode && dest === this.context.destination) {
          const ctx = this.context;
          if (window.out?.context !== ctx) {
            window.out = ctx.createAnalyser();
            out.fftSize = 4096;
            if (!window.recorded) {
              const stream = ctx.createMediaStreamDestination();
              connect.call(out, stream);
              const recorder = new MediaRecorder(stream.stream);
              window.recorded = new Promise(
                (resolve) =>
                  (recorder.ondataavailable = async (e) =>
                    resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))),
              );
              window.finish = () => recorder.stop();
              recorder.start();
            }
          }
          gains.push(this);
          connect.call(this, out);
        }
        return connect.call(this, dest, ...args);
      };
      window.rms = () => {
        const d = new Float32Array(out.fftSize);
        out.getFloatTimeDomainData(d);
        return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length);
      };
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => (phone ? button(name).tap() : button(name).click());
    await p.goto('/planets/mars', { waitUntil: 'networkidle' });
    if (phone) await p.touchscreen.tap(24, 125);
    else await p.mouse.move(252, 120);
    await press('Explore scenes at Mars');
    await press('Perseverance’s panorama');
    await p.locator('.curiosity__image img').first().waitFor();
    await p.waitForTimeout(500);
    assert.equal(requests.length, 0);
    await press('Hear Martian wind');
    if (fail) {
      await button('Retry Mars audio').waitFor();
      fail = false;
      await press('Retry Mars audio');
    }
    const seek = p.getByRole('slider', { name: 'Seek in Mars audio' });
    await seek.waitFor();
    const scrub = async (n) => {
      const r = await seek.boundingBox();
      const coords = [r.x + r.width * n, r.y + r.height / 2];
      if (phone) await p.touchscreen.tap(...coords);
      else await p.mouse.click(...coords);
    };
    await scrub(0.3);
    await p.waitForFunction(() => window.out && rms() > 0.02);
    const time = async () => Number(await seek.inputValue());
    const t = await time();
    assert.ok(t > 255 && t < 485, t);
    const sample = () => p.evaluate(() => ({ rms: rms(), levels: gains.slice(-2).map((g) => g.gain.value) }));
    const wind = await sample();
    if (folder) await p.screenshot({ path: folder + '/wind' + phone + '.png' });
    await press('Play original audio');
    await p.waitForTimeout(220);
    const rover = await sample();
    assert.ok((await time()) > t);
    assert.ok(wind.levels[0] > 0.7 && wind.levels[1] < 0.01 && rover.levels[1] > 0.7 && rover.levels[0] < 0.01);
    assert.ok(rover.rms > 0.005);
    await press('Find wheel tracks');
    await p.waitForFunction(() => document.querySelector('.curiosity').dataset.zoom === '1.75');
    await press('Filter rover noise');
    await p.waitForTimeout(350);
    if (folder) await p.screenshot({ path: folder + '/tracks' + phone + '.png' });
    assert.equal(requests.filter((u) => u.endsWith('original.mp3')).length, phone ? 2 : 1);
    await p.evaluate(() => finish());
    if (folder) await writeFile(folder + '/mix' + phone + '.webm', Buffer.from(await p.evaluate(() => recorded)));
    await scrub(0.99);
    await button('Hear Martian wind').waitFor();
    await p.waitForFunction(() => out.context.state === 'closed');
    await press('Hear Martian wind');
    await seek.waitFor();
    await press('Back to story');
    await p.waitForFunction(() => out.context.state === 'closed');
    assert.deepEqual(errors, []);
    console.log({ phone, wind, rover, t });
    await p.close();
  }
} finally {
  await b.close();
}
