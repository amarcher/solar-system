import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

const baseURL = new URL(process.argv[2] ?? 'http://localhost:4331').origin;
assert.ok(['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
const gaps = [];
try {
  for (const [planet, title, file] of [
    ['The Moon', 'Shackleton crater', 'shackleton.bin'],
    ['Venus', 'Descent to Venus', 'venus.bin'],
    ['Mercury', 'Double sunrise', 'mercury.bin'],
    ['Mercury', 'Ice on Mercury', 'prokofiev.bin'],
    ['Neptune', 'Voyager 2 at Neptune', 'neptune-1989.bin'],
  ]) {
    const p = await browser.newPage({ baseURL, viewport: { width: 960, height: 640 }, serviceWorkers: 'block' });
    let requested = false;
    await p.route('**/*', async (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== baseURL) return r.abort();
      if (url.pathname.endsWith('/' + file)) {
        requested = true;
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
      await r.continue();
    });
    await p.goto(planet === 'The Moon' ? '/planets/earth/moons/moon' : '/planets/' + planet.toLowerCase());
    await p.getByRole('button', { name: 'Explore scenes at ' + planet, exact: true }).click();
    await p.waitForTimeout(1400);
    const cdp = await p.context().newCDPSession(p);
    const frames = [];
    cdp.on('Page.screencastFrame', ({ sessionId, data }) => {
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      frames.push(data);
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
    await p.locator('[data-scene-title="' + title + '"]').click();
    await p.waitForTimeout(1900);
    await cdp.send('Page.stopScreencast');
    assert.ok(requested, file);
    assert.ok(frames.length > 5);
    if (process.env.FRAMES)
      await writeFile(
        process.env.FRAMES + '/' + file + '.mjpeg',
        Buffer.concat(frames.map((data) => Buffer.from(data, 'base64'))),
      );
    // Ignore the controls. A bright toolbar can hide a completely empty scene.
    const { dark, finalChannels } = await p.evaluate(async (frames) => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 100;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const dark = [];
      let finalChannels = 0;
      for (const [index, data] of frames.entries()) {
        const img = new Image();
        img.src = 'data:image/jpeg;base64,' + data;
        await img.decode();
        ctx.drawImage(img, 160, 120, 640, 400, 0, 0, 160, 100);
        // A faint star field alone can also mean that the planet is missing.
        finalChannels = ctx
          .getImageData(0, 0, 160, 100)
          .data.reduce((n, v, i) => n + Number(i % 4 !== 3 && v > 36), 0);
        if (finalChannels < 15) dark.push(index);
      }
      return { dark, finalChannels };
    }, frames);
    console.log(title, frames.length, 'frames,', dark.length, 'empty, first', dark[0]);
    if (dark.length) gaps.push(title);
    assert.ok(finalChannels > 1000, title + ' did not fill the frame');
    await p.close();
  }
  assert.deepEqual(gaps, []);
} finally {
  await browser.close();
}
