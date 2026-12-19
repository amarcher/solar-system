// Read positions and orbit geometry at render time, including the first
// frame. Reject any request for the four old binary element tables.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import * as A from 'astronomy-engine';
import { Vector3 } from 'three';

const ids = ['io', 'europa', 'ganymede', 'callisto'];
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1080, height: 720 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.route('**/*', async (r) => {
    const url = new URL(r.request().url());
    if (/\/astronomy-[^/]+\.js$/.test(url.pathname))
      await new Promise((resolve) => setTimeout(resolve, 1200));
    if (ids.some((id) => url.pathname === '/data/moon-orbits/' + id + '.bin')) {
      errors.push(url.pathname);
      return r.abort();
    }
    return url.origin === new URL(baseURL).origin ? r.continue() : r.abort();
  });
  await page.addInitScript((ids) => {
    window.framesSeen = [];
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (!detail.isScene) return;
      detail.onBeforeRender = (_r, root, camera) => {
        const sample = {};
        root.traverseVisible((group) => {
          const id = group.userData.satelliteId;
          if (!ids.includes(id)) return;
          const path = group.children.find((o) => o.isLineLoop && o.visible);
          const moon = group.children.find((o) => o.isGroup);
          if (!moon?.visible || !path) return;
          const origin = group.getWorldPosition(camera.position.clone());
          const pos = moon.getWorldPosition(origin.clone()).sub(origin);
          const attr = path.geometry.attributes.position;
          const vertex = (i) =>
            origin.clone().fromBufferAttribute(attr, i).applyMatrix4(path.matrixWorld).sub(origin);
          const pole = vertex(0)
            .cross(vertex(attr.count / 4))
            .normalize();
          // Locate the nearest segment of the drawn polyline.
          let gap = Infinity,
            prev = vertex(attr.count - 1);
          for (let i = 0; i < attr.count; i++) {
            const next = vertex(i),
              segment = next.clone().sub(prev);
            const delta = pos.clone().sub(prev);
            const t = Math.max(0, Math.min(1, delta.dot(segment) / segment.lengthSq()));
            gap = Math.min(gap, delta.addScaledVector(segment, -t).length());
            prev = next;
          }
          sample[id] = { pos: pos.toArray(), pole: pole.toArray(), gap: gap / pos.length() };
        });
        if (Object.keys(sample).length === 4) framesSeen.push(sample);
      };
    });
  }, ids);
  const start = '2020-12-21T17:20:00Z';
  await page.clock.setFixedTime(new Date(start));
  await page.goto('/planets/jupiter', { waitUntil: 'networkidle' });
  const read = async (count) => {
    await page.waitForFunction((n) => framesSeen.length >= n, count);
    return page.evaluate(() => framesSeen.splice(0));
  };
  const vector = (a) => new Vector3(...a);
  const check = (frames, iso) => {
    const moons = A.JupiterMoons(new Date(iso));
    let max = 0,
      offset = 0;
    for (const id of ids) {
      const s = A.RotateState(A.Rotation_EQJ_ECL(), moons[id]);
      const expected = new Vector3(s.x, s.z, -s.y);
      const pole = expected.clone().cross(new Vector3(s.vx, s.vz, -s.vy));
      for (const frame of frames) {
        const item = frame[id];
        max = Math.max(max, vector(item.pos).angleTo(expected), vector(item.pole).angleTo(pole));
        offset = Math.max(offset, item.gap);
      }
    }
    console.log({
      iso,
      frames: frames.length,
      worstDegrees: (max * 180) / Math.PI,
      relativeTrackGap: offset,
    });
    assert.ok(max < 1e-6 && offset < 0.0002);
  };
  check(await read(10), start);
  // Open and close the layered scene without resetting the orbital clock.
  await page.mouse.move(240, 220);
  await page.getByRole('button', { name: 'Explore scenes at Jupiter' }).click();
  await page.getByRole('button', { name: 'Inside Jupiter', exact: true }).click();
  await page.getByRole('button', { name: 'Show magnetic field' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Back to Jupiter', exact: true }).click();
  await page.evaluate(() => (framesSeen.length = 0));
  check(await read(6), start);
  await page.getByRole('button', { name: 'Time controls' }).click();
  // The precise clock preserves the UTC minute on a date-only jump.
  const time = page.getByLabel('UTC time');
  const originalTime = start.slice(11, 16);
  for (const day of ['2100-01-01', '1980-01-01', '2026-12-17']) {
    await page.getByLabel('Jump to date').fill(day);
    await page.waitForTimeout(170);
    await page.evaluate(() => (framesSeen.length = 0));
    assert.equal(await time.inputValue(), originalTime);
    check(await read(6), day + 'T' + originalTime + 'Z');
    await time.fill('12:00');
    await page.waitForTimeout(170);
    await page.evaluate(() => (framesSeen.length = 0));
    check(await read(6), day + 'T12:00Z');
    await time.fill(originalTime);
    await page.waitForTimeout(170);
  }
  await page.getByRole('radio', { name: '1 hr/s' }).click();
  await page.evaluate(() => (framesSeen.length = 0));
  const moving = await read(75);
  for (const id of ids) {
    const swept = vector(moving[0][id].pos).angleTo(vector(moving.at(-1)[id].pos));
    assert.ok(swept > 0.001);
    assert.ok(moving.every((frame) => frame[id].gap < 0.0002));
    console.log(id, moving.length, 'frames, degrees moved', (swept * 180) / Math.PI);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
