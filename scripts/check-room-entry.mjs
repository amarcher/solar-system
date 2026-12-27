// Shared planet and orbit components also run in the installed app. Keep
// this check independent of any new Quest scenes or controller layout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const runtime = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ baseURL: base.href });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && /shader|THREE\./i.test(m.text())) errors.push(m.text());
  });
  await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
  await page.addInitScript({content: runtime + '\n;(' + install.toString() + ')()'});
  function install() {
    const device = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: true });
    device.installRuntime({ forceInstall: true, polyfillLayers: false });
    window.sessions = [];
    const start = navigator.xr.requestSession.bind(navigator.xr);
    navigator.xr.requestSession = (mode, options) => {
      sessions.push(mode);
      return start(mode, options);
    };
    window.stereoFrames = 0;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
      if (!detail.isScene) return;
      detail.onAfterRender = (renderer, scene, camera) => {
        if (!renderer.xr.isPresenting || camera.cameras?.length !== 2) return;
        const planets = new Set();
        scene.traverseVisible(o => {
          if (o.name.startsWith('planet-axis-')) planets.add(o.name);
        });
        if (planets.has('planet-axis-earth') && planets.has('planet-axis-jupiter')) stereoFrames++;
      };
    });
  }
  await page.goto('/ar');
  await page.locator('canvas').first().waitFor({state:'attached'});
  assert.deepEqual(await page.evaluate(()=>sessions), []);
  await page.goto('/ar?scene=kraken');
  await page.getByRole('button', {name:'In my room'}).waitFor();
  await page.getByRole('button', {name:'In space · VR'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>sessions), []);
  await page.goto('/ar?launch=app');
  await page.waitForFunction(()=>stereoFrames >= 3, null, {timeout:60000});
  assert.deepEqual(await page.evaluate(()=>sessions), ['immersive-ar']);
  assert.deepEqual(errors, []);
  console.log('Browser waited for input. Installed room rendered Earth and Jupiter in stereo.');
} finally {
  await browser.close();
}
