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
const music = process.env.TIDE_MUSIC === '1';
const draft = process.env.DRAFT === '1';
const rise = draft || process.env.RISE === '1';
const scenes = {
  eclipse: '/?scene=eclipse&viewpoint=1,0,0,0.125,' + Date.parse('2025-03-14T04:55:00Z') + ',2,0',
  kraken: '/?scene=kraken&coast=2&viewpoint=1,0,-0.115,1,0,-52.385834,3.799999,3.8,3.9782,1,0',
  europa:
    '/planets/jupiter/moons/europa?scene=orbit&phases=12qy5ox3dtvxns6kxkwsjo6ud5ri3vlse0npezeaq0idfiyp0mxeo1twdx8u6tl76fz5mpx1itnn7xepfo9pvz101ncabx8c8m9ht&viewpoint=1,0,0,1,0,1',
  ...(process.env.SCENE === 'lineup'
    ? { lineup: '/?scene=tide-lineup&viewpoint=1,0,0,1,1,2.4231,0,1,0' }
    : {}),
  resonance: '/?scene=resonance&viewpoint=1,0,0,1,1,2.4231,1,1,0',
};
try {
  for (const [scene, path] of Object.entries(scenes)) {
    if (rise && !['resonance', 'europa'].includes(scene)) continue;
    if (process.env.SCENE && scene !== process.env.SCENE) continue;
    if (music && scene !== 'resonance' && scene !== 'lineup' && !rise) continue;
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
    if (process.env.NO_AAC)
      await p.addInitScript(() => {
        delete window.AudioEncoder;
      });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));

    const press = async (name) => {
      const el = p.getByRole('button', { name, exact: true });
      await (touch ? el.tap() : el.click());
    };
    try {
      if (draft) {
        await p.goto(
          '/?scene=resonance&compose=rise-' +
            (touch ? 'vertical' : 'wide') +
            '-' +
            seconds +
            (music || process.env.NO_AAC ? '-music' : ''),
          { waitUntil: 'networkidle' },
        );
        if (process.env.NO_AAC) {
          await p.getByRole('button', { name: 'Continue without music' }).waitFor();
          assert.ok(await p.getByRole('button', { name: 'Render MP4' }).isDisabled());
          await press('Continue without music');
        }
        await p.locator('button[aria-label="Render MP4"]:enabled').waitFor();
        assert.equal(
          await p.getByRole('button', { name: seconds + 's', exact: true }).getAttribute('aria-pressed'),
          'true',
        );
        assert.equal(
          await p.getByRole('button', { name: 'Change framing' }).textContent(),
          touch ? '9:16' : '16:9',
        );
        if (music)
          assert.equal(
            await p.getByRole('button', { name: 'Include tidal music' }).getAttribute('aria-pressed'),
            'true',
          );
      } else {
        await p.goto(path + '&compose=photo', { waitUntil: 'networkidle' });
        if (touch) await press('9:16');
        await press('Compose video');
        if (rise) await press('Rise from Europa');
        if (music) {
          const toggle = p.getByRole('button', { name: 'Include tidal music' });
          await toggle.waitFor();
          assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
          await press('Include tidal music');
          assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
        }
        await press(seconds + 's');
      }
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
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + scene + '.png' });
      if (process.env.NO_AAC)
        assert.equal(await p.getByRole('button', { name: 'Include tidal music' }).count(), 0);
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
          'frame=media_type,best_effort_timestamp_time',
          '-of',
          'json',
          file,
        ]),
      );
      const [track] = probe.streams;
      assert.equal(probe.streams.length, music ? 2 : 1);
      if (music) {
        const audio = probe.streams.find((s) => s.codec_type === 'audio');
        console.log('Soundtrack', audio?.codec_name, audio?.channels, audio?.duration, audio?.start_time);
        assert.equal(audio?.codec_name, 'aac');
        assert.equal(audio.channels, 2);
        assert.ok(Math.abs(+audio.duration - seconds) < 0.08);
        assert.ok(Math.abs(+probe.format.duration - seconds) < 0.002);
        assert.match(probe.format.tags.comment, /synthesized tones/);
        const pcm = execFileSync(
          'ffmpeg',
          ['-v', 'error', '-i', file, '-map', '0:a', '-ar', '48000', '-f', 'f32le', '-'],
          { maxBuffer: (seconds + 1) * 48000 * 8 },
        );
        const frames = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
        // Compare the three fundamentals in the decoded file, independent of render speed.
        const tones = (at) =>
          [490, 294, 196].map((hz) =>
            [0, 1].map((channel) => {
              let x = 0,
                y = 0;
              for (let i = 0; i < 4800; i++) {
                const v = frames[2 * (Math.round(at * 48000) + i) + channel];
                const angle = (2 * Math.PI * i * hz) / 48000;
                x += v * Math.cos(angle);
                y += v * Math.sin(angle);
              }
              return Math.hypot(x, y) / 2400;
            }),
          );
        const start = tones(0.5),
          end = tones(seconds - 0.6);
        assert.ok(end.flat().every((v) => v > 0.0001));
        if (rise) assert.ok(start.flat().every((v) => v < 0.00001));
        else if (scene === 'lineup') {
          assert.ok(start[0][0] > start[0][1] && start[2][0] < start[2][1]);
          assert.ok(Math.abs(start[1][0] - start[1][1]) < 0.001);
        } else {
          const later = tones(3.5);
          assert.ok(start[0][0] > start[0][1] && later[0][0] < later[0][1]);
        }
        assert.equal(await p.locator('.scene-photo video').evaluate((v) => v.muted), false);
      }
      probe.frames = probe.frames.filter((frame) => frame.media_type === 'video');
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
      assert.equal(data.length, frames * 14400);
      if (rise) {
        for (let i = 0; i < frames; i++) {
          assert.ok(
            data.subarray(i * 14400, (i + 1) * 14400).some((v) => v > 12),
            'Dark frame ' + i,
          );
        }
      }
      const first = before.reduce((sum, luma, i) => sum + Math.abs(luma - data[i]), 0) / before.length;
      if (!rise || draft) console.log('First frame luma difference', first);
      if (scene === 'kraken') {
        const trace = await p.evaluate((n) => window.traces.slice(-n), frames);
        assert.equal(trace.length, frames);
        trace.forEach((row, i) => {
          assert.ok(row.every(Number.isFinite));
          assert.ok(Math.abs(row[5] - 3.9782 - i / 30) < 1e-5);
        });
        assert.ok(trace.at(-1)[2] < trace[0][2] - 50);
      }
      if (!rise || draft) assert.ok(first < 8);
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
