// Render the same app routes the gallery opens. Only the animation clock
// is controlled. Requires a local production preview and ffmpeg with x264 and cwebp.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE_URL || 'http://localhost:4318';
const studies = {
  'mercury-dawn': '/planets/mercury?dawn=1',
  prokofiev: '/planets/mercury?dawn=1&site=prokofiev',
  'venus-descent': '/planets/venus?descent=1',
  'uranus-year': '/planets/uranus?seasons=1',
  'neptune-pass': '/planets/neptune?encounter=1',
  'io-footprint': '/planets/jupiter?inside=1&footprint=io',
};
const starts = {
  'orion-flyby': 0,
  'mercury-dawn': 1,
  prokofiev: 3,
  'venus-descent': 40,
  'uranus-year': 1,
  'neptune-pass': 11,
  'io-footprint': 1,
  'earth-night': 6,
  'earth-day': 6,
  'io-plains': 4.35,
  'ganymede-grooves': 2.2,
  'callisto-basin': 2.45,
  voyager: 3,
  bennu: 0.5,
  kraken: 53.75,
  survey: 6.25,
  'kraken-headland': 2,
  'kraken-basin': 1.5,
  'kraken-islands': 2.25,
  'kraken-narrows': 1.5,
  titan: 4.1,
  resonance: 5,
  'io-transit': 6.5,
  'europa-eclipse': 0.23,
  'europa-rise': 0,
  'tide-lineup': 2,
  'io-flex': 3.8,
  'inside-io': 1.6,
  'ring-ice': 1.55,
  'europa-flex': 2.3,
  'ganymede-flex': 2.3,
  'io-heat': 4,
  europa: 2.2,
};
const fps = 24;
const output = process.env.OUTPUT || 'public/scenes';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [scene, start] of Object.entries(starts)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(scene)) continue;
    const folder = await mkdtemp(join(tmpdir(), 'scene-preview-'));
    const page = await browser.newPage({
      viewport: { width: 960, height: 600 },
      reducedMotion: 'no-preference',
    });
    try {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && /shader|THREE/i.test(m.text())) errors.push(m.text());
      });
      await page.route('**/*', (r) =>
        new URL(r.request().url()).origin === base ? r.continue() : r.abort(),
      );
      await page.addInitScript(() => {
        window.ms = 0;
        performance.now = () => window.ms;
      });
      if (scene === 'orion-flyby') {
        await page.goto(base + '/?observation=orion-flyby');
        await page.locator('.flyby input').waitFor();
      } else if (Object.hasOwn(studies,scene)) {
        await page.goto(base + studies[scene]);
        await page.locator('dialog.ice-view[open]').waitFor();
      } else if (scene === 'survey' || scene.startsWith('earth-')) {
        // The aerial renderer uses the animation timestamp directly.
        await page.addInitScript(() => {
          const next = requestAnimationFrame.bind(window);
          window.requestAnimationFrame = callback => next(() => callback(window.ms));
        });
        if (scene === 'survey') {
          await page.goto(base + '/?observation=survey');
          await page.locator('.dragonfly-map__coast canvas').waitFor();
        } else {
          // Copy while WebGL still owns this frame. A later animation
          // callback can see a cleared back buffer on the bright hemisphere.
          await page.addInitScript(() => {
            window.__THREE_DEVTOOLS__ = new EventTarget();
            window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
              if (detail.isScene) detail.onAfterRender = renderer => {
                if (window.copyEarth && detail.getObjectByName('planet-axis-earth'))
                  window.copyEarth(renderer.domElement);
              };
            });
          });
          await page.clock.setFixedTime(new Date('2026-12-17T09:00:00Z'));
          await page.goto(base + '/planets/earth?shot=' + scene.slice(6));
          await page.getByRole('button', { name: 'Time controls' }).click();
          await page.getByRole('radio', { name: '1 hr/s', exact: true }).click();
          await page.keyboard.press('Escape');
        }
      } else if (scene === 'ring-ice') {
        await page.goto(base + '/planets/saturn?rings=1');
        await page.locator('dialog.ice-view').waitFor();
      } else if (scene === 'bennu' || scene === 'voyager') {
        await page.goto(base + '/?observation=' + scene);
        await page.locator('dialog.bennu').waitFor();
        await page.locator('dialog.bennu [role=status]').waitFor({ state: 'detached' });
      } else {
        const route = scene==='europa-rise' ? 'resonance&rise=europa' : scene==='inside-io' ? 'io-flex&section=io' : scene.startsWith('kraken-') ? 'kraken&reach=' + scene.slice(7) : scene;
        await page.goto(base + '/?scene=' + route);
        await page.locator('.pilot').waitFor({ state: 'attached' });
      }
      await page.waitForLoadState('networkidle');
      if (scene === 'io-flex' || scene === 'io-heat') await page.keyboard.press('3');
      // Look just below the horizon so the approaching rotorcraft clears
      // the caption on the shallow mobile tile.
      if (scene === 'titan') {
        await page.mouse.move(460, 300);
        await page.mouse.down();
        await page.mouse.move(398, 238, { steps: 5 });
        await page.mouse.up();
      }
      if (scene === 'europa') {
        await page.keyboard.press('f');
        await page.mouse.move(460, 240);
        await page.mouse.down();
        await page.mouse.move(460, 309, { steps: 5 });
        await page.mouse.up();
      }
      const frames = await page.evaluate(
        async ({ start, fps, scene }) => {
          const src = document.querySelector(scene === 'survey' ? '.dragonfly-map__coast canvas' : '[data-solar-canvas] canvas');
          const canvas = document.createElement('canvas');
          canvas.width = 960;
          canvas.height = 600;
          const ctx = canvas.getContext('2d');
          const frames = [];
          const earth = scene.startsWith('earth-');
          if (earth) window.copyEarth = source => ctx.drawImage(source, 0, 0, 960, 600);
          for (let i = -Math.round(start * fps); i < fps * (scene === 'europa-rise' ? 30 : scene === 'europa-eclipse' ? 9 : scene === 'ring-ice' ? 6 : 4); i++) {
            if (scene === 'bennu' && i === fps)
              document
                .querySelector('dialog.bennu')
                .dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
            if (scene === 'orion-flyby') {
              // Scrub the simulated Earthset across the lunar limb.
              const slider = document.querySelector('.flyby input');
              const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
              set.call(slider, String(567 + Math.round(i * 65 / fps)));
              slider.dispatchEvent(new Event('input', { bubbles: true }));
            }
            window.ms += 1000 / fps;
            await new Promise(requestAnimationFrame);
            if (i < 0 || (scene === 'europa-rise' && i % 5 !== 0)) continue;
            if (earth) {
              const disk = ctx.getImageData(360, 180, 240, 240).data;
              if (!disk.some((value, index) => index % 4 === 0 && value > 50))
                throw Error('Empty Earth frame ' + i);
            } else ctx.drawImage(src, 0, 0, 960, 600);
            frames.push(canvas.toDataURL('image/jpeg', 0.97).split(',')[1]);
          }
          return frames;
        },
        { start, fps, scene },
      );
      assert.deepEqual(errors, []);
      assert.ok(new Set(frames).size > fps);
      await Promise.all(
        frames.map((frame, i) => writeFile(join(folder, i + '.jpg'), Buffer.from(frame, 'base64'))),
      );
      const size = scene.startsWith('kraken-') ? '192:120' : scene === 'kraken' || scene === 'io-transit' ? '608:380' : '416:260';
      const encode = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
      encode(
        '-framerate',
        String(fps),
        '-i',
        join(folder, '%d.jpg'),
        '-vf',
        'scale=' + size + ':flags=lanczos',
        '-an',
        '-c:v',
        'libx264',
        '-crf',
        '23',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        join(output, scene + '.mp4'),
      );
      // Keep the hand-framed posters already used by the journey gallery.
      if (Object.hasOwn(studies,scene) && scene !== 'io-footprint') {
        console.log(scene, 'captured');
        continue;
      }
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '90',
        '-resize',
        scene.startsWith('kraken-') ? '240' : '720',
        scene.startsWith('kraken-') ? '150' : '450',
        // Three seconds into the descent Dragonfly fills the phone thumbnail.
        join(folder, (scene === 'titan' ? 3 * fps : scene === 'europa-rise' ? 2 * fps : 0) + '.jpg'),
        '-o',
        join(output, scene + '.webp'),
      ]);
      console.log(scene, 'captured');
    } finally {
      await page.close();
      await rm(folder, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
}
