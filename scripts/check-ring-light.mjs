import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 1000, height: 680 },
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|webgl|three\./i.test(m.text())) errors.push(m.text());
  });
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (renderer, scene, cam) => {
        const ring = scene
          .getObjectsByProperty('name', 'rings')
          .find((o) => o.userData.destination.id === 'saturn');
        if (!ring) return;
        window.ring = ring;
        window.eye = cam;
        const globe=ring.parent.children.find(m=>m.isMesh && m!==ring && m.userData.destination?.id==='saturn');
        window.shadowUniforms=renderer.properties.get(globe.material).uniforms;
      };
    });
  });
  await p.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  await p.goto('/planets/saturn');
  const press = (name) => p.getByRole('button', { name, exact: true }).click();
  await press('Change view');
  await p.getByRole('radio', { name: 'Orrery', exact: true }).evaluate((e) => e.click());
  await press('Time controls');
  await p.getByRole('radio', { name: 'Paused', exact: true }).evaluate((e) => e.click());
  await p.waitForFunction(() => window.ring?.material.uniforms.ringSun.value.length() > 0.99);
  await p.mouse.move(490, 300);
  await p.mouse.wheel(0, -240);
  const readings = [];
  for (const date of ['2017-05-24', '2025-05-06', '2029-11-01']) {
    await p.locator('#time-controls-date').evaluate((e, d) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, d);
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, date);
    await p.waitForTimeout(850);
    const result = await p.evaluate(async (date) => {
      const u = ring.material.uniforms;
      const pole = ring.position.clone().set(0, 0, -1).transformDirection(ring.matrixWorld);
      const elevation = pole.dot(u.ringSun.value);
      const source = document.querySelector('[data-solar-canvas] canvas');
      const target = document.createElement('canvas');
      target.width = 1000;
      target.height = 680;
      const ctx = target.getContext('2d', { willReadFrequently: true });
      const read = async () => {
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        ctx.drawImage(source, 0, 0);
        return ctx.getImageData(0, 0, 1000, 680).data;
      };
      const before = await read();
      // Move the shadow sampler out of range. The visible rings, phase,
      // surface map and camera remain identical throughout this comparison.
      const {ringInner,ringOuter}=shadowUniforms;
      if (shadowUniforms.ringBands.value!==u.ringBands.value) throw Error('Shadow lost its ring texture');
      shadowUniforms.ringInner={value:100};
      shadowUniforms.ringOuter={value:101};
      const off=await read();
      Object.assign(shadowUniforms,{ringInner,ringOuter});
      const after = await read();
      // Independently back-project the changed pixels onto the planet.
      const center = ring.getWorldPosition(ring.position.clone());
      const radius = u.uPlanetRadius.value * ring.getWorldScale(ring.position.clone()).x;
      const offset = eye.position.clone().sub(center);
      const dir = ring.position.clone();
      let changed = 0,
        brightened = 0,
        drift = 0,
        max = 0,
        correctSide = 0;
      for (let i = 1; i < before.length; i += 4) {
        const change = off[i] - before[i];
        if (change > 4) {
          changed++;
          const pixel = i >> 2;
          dir
            .set(((pixel % 1000) + 0.5) / 500 - 1, 1 - (Math.floor(pixel / 1000) + 0.5) / 340, 0.5)
            .unproject(eye)
            .sub(eye.position)
            .normalize();
          const b = dir.dot(offset);
          const depth = -b - Math.sqrt(Math.max(0, b * b - offset.lengthSq() + radius * radius));
          if ((offset.dot(pole) + depth * dir.dot(pole)) * elevation < 0) correctSide++;
        }
        if (change < -4) brightened++;
        if (Math.abs(after[i] - before[i]) > 1) drift++;
        max = Math.max(max, change);
      }
      return { date, elevation, changed, correctSide, brightened, drift, max };
    }, date);
    console.log(result);
    readings.push(result);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ring-light-' + date + '.jpg', quality: 96 });
  }
  assert.deepEqual(errors, []);
  const [north, edge, south] = readings;
  assert.ok(north.elevation * south.elevation < 0);
  assert.ok(Math.abs(edge.elevation) < 0.02);
  assert.ok(north.changed > 100 && south.changed > 100);
  assert.ok(edge.changed < Math.min(north.changed, south.changed) / 10);
  assert.ok(readings.every((r) => r.brightened === 0 && r.drift === 0 && r.correctSide >= 0.98 * r.changed));
  if (process.env.SHOTS) {
    await press('Time controls');
    await p.mouse.move(110, 110);
    await p.waitForTimeout(4400);
    await p.screenshot({ path: '/tmp/ring-light-clear.jpg', quality: 97 });
  }
} finally {
  await browser.close();
}
