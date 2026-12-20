import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
const seconds = Number(process.env.CLIP_SECONDS || 6);
const frames = seconds * 30;
const rise = process.env.RISE === '1';
const scenes = {
  eclipse: '/?scene=eclipse&viewpoint=1,0,0,0.125,' + Date.parse('2025-03-14T04:55:00Z') + ',2,0',
  kraken: '/?scene=kraken&coast=2&viewpoint=1,0,-0.115,1,0,-52.385834,3.799999,3.8,3.9782,1,0',
  europa:
    '/planets/jupiter/moons/europa?scene=orbit&phases=12qy5ox3dtvxns6kxkwsjo6ud5ri3vlse0npezeaq0idfiyp0mxeo1twdx8u6tl76fz5mpx1itnn7xepfo9pvz101ncabx8c8m9ht&viewpoint=1,0,0,1,0,1',
  resonance: '/?scene=resonance&viewpoint=1,0,0,1,1,2.4231,1,1,0',
};
try {
  for (const [scene, path] of Object.entries(scenes)) {
    if (rise && !['resonance', 'europa'].includes(scene)) continue;
    if (process.env.SCENE && scene !== process.env.SCENE) continue;
    const touch = scene === 'europa';
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1200, height: 780 },
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    p.setDefaultTimeout(15000);
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = (_, scene, eye) => {
            const path = scene.getObjectByName('europa guide path');
            if (path && eye.layers.mask === 1 && eye.isPerspectiveCamera) {
              const { jupiter, reveal } = path.material.uniforms;
              const center = eye.position.clone().copy(jupiter.value);
              const distance = eye.position.distanceTo(center);
              center.project(eye);
              (window.riseFrames ??= []).push([center.x, center.y, reveal.value, distance]);
            }
            const land = scene.children.find((m) => m.material?.uniforms?.gridCenter);
            if (land)
              (window.traces ??= []).push([
                ...eye.position.toArray(),
                eye.rotation.x,
                eye.fov,
                land.material.uniforms.seconds.value,
              ]);
          };
      });
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));

    const press = async (name) => {
      const el = p.getByRole('button', { name, exact: true });
      await (touch ? el.tap() : el.click());
    };
    try {
      await p.goto(path + '&compose=photo', { waitUntil: 'networkidle' });
      if (touch) await press('9:16');
      await press('Compose video');
      if (rise) await press('Rise from Europa');
      await press(seconds + 's');
      if (scene === 'kraken') await press('Forward flight');
      await p.waitForTimeout(750);
      const before = await p.locator('.scene-photo canvas').evaluate((canvas) => {
        const ctx = new OffscreenCanvas(160, 90).getContext('2d');
        ctx.drawImage(canvas, 0, 0, 160, 90);
        const data = ctx.getImageData(0, 0, 160, 90).data;
        return Array.from(
          { length: 14400 },
          (_, i) => 0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2],
        );
      });
      await p.evaluate(() => (window.traces = []));
      await press('Render MP4');
      const link = p.getByRole('link', { name: 'Download MP4' });
      await p.locator('.scene-photo video,.scene-photo [role=alert]').first().waitFor({ timeout: 120000 });
      assert.equal(await p.locator('.scene-photo [role=alert]').count(), 0);
      const done = p.waitForEvent('download');
      await link.click();
      const dl = await done;
      const file = await dl.path();
      if (process.env.SHOTS) await dl.saveAs(process.env.SHOTS + '/' + scene + '.mp4');
      const probe = JSON.parse(
        execFileSync('ffprobe', [
          '-v',
          'error',
          '-show_streams',
          '-show_format',
          '-show_entries',
          'frame=best_effort_timestamp_time',
          '-of',
          'json',
          file,
        ]),
      );
      const [track] = probe.streams;
      assert.equal(probe.streams.length, 1);
      assert.equal(track.codec_name, 'h264');
      assert.equal(track.width, touch ? 1080 : 1920);
      assert.equal(track.height, touch ? 1920 : 1080);
      assert.equal(probe.frames.length, frames);
      probe.frames.forEach((frame, i) =>
        assert.ok(Math.abs(+frame.best_effort_timestamp_time - i / 30) < 0.00001),
      );
      assert.ok(
        JSON.stringify(probe.format.tags).includes(baseURL + (rise ? '/?scene=resonance&rise=europa' : path)),
      );
      const data = execFileSync(
        'ffmpeg',
        ['-v', 'error', '-i', file, '-vf', 'scale=160:90,format=gray', '-f', 'rawvideo', '-'],
        { maxBuffer: frames * 15000 },
      );
      const first = before.reduce((sum, luma, i) => sum + Math.abs(luma - data[i]), 0) / before.length;
      if (!rise) console.log('First frame luma difference', first);
      if (scene === 'kraken') {
        const trace = await p.evaluate((n) => window.traces.slice(-n), frames);
        assert.equal(trace.length, frames);
        trace.forEach((row, i) => {
          assert.ok(row.every(Number.isFinite));
          assert.ok(Math.abs(row[5] - 3.9782 - i / 30) < 1e-5);
        });
        assert.ok(trace.at(-1)[2] < trace[0][2] - 50);
      }
      if (!rise) assert.ok(first < 8);
      const delta = [];
      for (let i = 14400; i < data.length; i += 14400) {
        let diff = 0;
        for (let j = i; j < i + 14400; j++) diff += Math.abs(data[j] - data[j - 14400]);
        delta.push(diff / 14400);
      }
      console.log(scene, {
        frames: probe.frames.length,
        bytes: probe.format.size,
        low: Math.min(...delta),
        high: Math.max(...delta),
        still: delta.filter((d) => d === 0).length,
      });
      assert.ok(delta.filter((d) => d === 0).length < 10);
      if (rise) {
        assert.ok(Math.max(...delta) < 12);
        const view = await p.evaluate((n) => window.riseFrames.slice(-n), frames);
        assert.equal(view.length, frames);
        assert.ok(view.every(([x, y]) => Math.abs(x) < 0.5 && Math.abs(y) < 0.65));
        assert.equal(view[0][2], 0);
        assert.equal(view.at(-1)[2], 1);
        assert.ok(view.at(-1)[3] > 3 * view[0][3]);
        console.log(
          'Max Jupiter center offset from frame center (NDC)',
          Math.max(...view.map(([x, y]) => Math.hypot(x, y))),
        );
      }
      await p.locator('.scene-photo video').evaluate((v) => v.play());
      await p.waitForFunction(() => document.querySelector('.scene-photo video').currentTime > 1);
      await press('Return to flight');
      await p.waitForURL((url) => !url.searchParams.has('compose'));
      await p.locator('.pilot').waitFor({ state: 'attached' });
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(p.url(), errors, (await p.locator('body').innerText()).slice(0, 260));
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
