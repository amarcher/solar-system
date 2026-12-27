// Inspect the actual scene camera, including the first draw on a cold link.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { delayPlanet, observePlanets } from './hold-planet-map.mjs';

const baseURL = new URL(process.env.BASE_URL || 'http://localhost:4318').origin;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [id, portrait, reduced, query = ''] of [
    ['earth', false, false], ['saturn', false, false], ['mars', true, false, '?utm_source=ig'],
    ['jupiter', true, false], ['earth', true, true], ['saturn', false, true],
  ]) {
    const page = await browser.newPage({
      baseURL, serviceWorkers: 'block', reducedMotion: reduced ? 'reduce' : 'no-preference',
      viewport: portrait ? {width: 390, height: 844} : {width: 960, height: 600},
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    const check = await delayPlanet(page, id);
    await page.addInitScript(observePlanets);
    await page.addInitScript(id => {
      window.shots = [];
      window.__THREE_DEVTOOLS__ ??= new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
        if (!detail.isScene) return;
        detail.onAfterRender = (_, scene, eye) => {
          const mesh = scene.getObjectByName('planet-axis-' + id)?.children.find(m => m.userData.destination?.id === id);
          if (!mesh || !eye.isPerspectiveCamera) return;
          const pos = mesh.getWorldPosition(mesh.position.clone());
          const radius = mesh.geometry.parameters.radius * mesh.getWorldScale(pos.clone()).x;
          const diameter = innerHeight * radius * eye.projectionMatrix.elements[5] / pos.distanceTo(eye.position);
          const {x,y} = pos.project(eye);
          shots.push({diameter, error: Math.hypot(x,y), width: mesh.material.map?.image?.width});
        };
      });
    }, id);
    await page.goto('/planets/' + id + query, {waitUntil: 'domcontentloaded'});
    await check(async () => {
      await page.waitForTimeout(1900);
      const frames = await page.evaluate(() => shots);
      const first = frames[0], last = frames.at(-1);
      const ratio = first.diameter / last.diameter;
      const drift = Math.max(...frames.map(f => f.error));
      console.log(id, {portrait, reduced, first, last, ratio, drift});
      assert.ok(frames.length > 5 && drift < .09);
      assert.ok(first.width && first.width < 2048);
      assert.ok(reduced ? Math.abs(ratio-1) < .02 : ratio > .65 && ratio < .85);
    });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
