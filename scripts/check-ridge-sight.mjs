import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ viewport: { width: 860, height: 520 } });
  const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) (window.scenes ??= []).push(detail);
    });
  });
  // A stationary Europa site. Both directions hit Jupiter, but only the lower one crosses the ice.
  for (const pitch of [-0.31, 0.04]) {
    await p.goto(
      new URL(
        '/planets/jupiter/moons/europa?scene=orbit&viewpoint=1,0,' +
          pitch +
          ',1,1,1,0.814935,0.152333,0.285292,-0.48092,0.005367,0.0004,1',
        base,
      ).href,
    );
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(2400);
    // Compare actual rendered pixels with and without the terrain pass.
    const sample = () =>
      p.evaluate(async () => {
        const tiles = scenes.map((s) => s.getObjectByName('surface-tiles-europa')).find(Boolean);
        if (!tiles?.children.length) throw Error('Missing ice tiles');
        const source = document.querySelector('[data-solar-canvas] canvas');
        const ctx = new OffscreenCanvas(1, 1).getContext('2d');
        const colors = [];
        for (const visible of [true, false, true]) {
          for (const mesh of tiles.children) mesh.visible = visible;
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          ctx.drawImage(source, source.width / 2 - 3, source.height / 2 - 3, 6, 6, 0, 0, 1, 1);
          colors.push(Array.from(ctx.getImageData(0, 0, 1, 1).data));
        }
        return colors;
      });
    const samples = await sample();
    console.log('Center with ice, without ice, restored', samples);
    const delta = (color) => Math.max(...color.map((v, i) => Math.abs(v - samples[0][i])));
    assert.ok(delta(samples[2]) < 3);
    assert.ok(pitch < 0 ? delta(samples[1]) > 10 : delta(samples[1]) < 3);
    await p.keyboard.press('v');
    const field = p.getByRole('textbox', { name: 'Command' });
    for (const question of ['Where is Jupiter?', 'What am I looking at?']) {
      await field.fill(question);
      await field.press('Enter');
      const answer = await p.locator('.pilot-panel [role=status]').innerText();
      console.log(pitch, answer);
      if (question.startsWith('Where')) assert.match(answer, /Jupiter was crossing the horizon/);
      else
        assert.match(
          answer,
          pitch < 0 ? /ice filled the center.*Jupiter/ : /Jupiter was in your line of sight/,
        );
    }
    if (pitch < 0) {
      await p.evaluate(() => {
        const scene = scenes.find((s) => s.getObjectByName('surface-tiles-europa'));
        const terrain = scene.getObjectByName('surface-tiles-europa');
        window.poses = [];
        scene.onBeforeRender = (_, __, camera) => {
          if (!camera.isPerspectiveCamera || camera.layers.mask !== 1 << 10) return;
          const eye = terrain.worldToLocal(camera.position.clone());
          const direction = camera.getWorldDirection(eye.clone());
          const up = camera.position.clone().sub(terrain.getWorldPosition(eye.clone())).normalize();
          poses.push({ eye: eye.toArray(), elevation: Math.asin(direction.dot(up)) });
        };
      });
      await field.fill('Look at Jupiter');
      await field.press('Enter');
      await field.waitFor({ state: 'hidden', timeout: 2500 });
      await p.waitForTimeout(1450);
      const poses = await p.evaluate(() => window.poses);
      assert.ok(poses.length > 10);
      const first = poses[0],
        last = poses.at(-1);
      console.log(
        'Turn frames and elevation in degrees',
        poses.length,
        (first.elevation * 180) / Math.PI,
        (last.elevation * 180) / Math.PI,
      );
      assert.ok(last.elevation - first.elevation > 0.2);
      for (const [i, pose] of poses.entries()) {
        assert.ok(
          pose.eye.every((n, j) => Math.abs(n - first.eye[j]) < 1e-7),
          'visitor drifted',
        );
        if (i) assert.ok(pose.elevation >= poses[i - 1].elevation - 1e-6, 'camera turned back');
      }
      const [planet, uncovered] = await sample();
      console.log('After turning, with and without terrain', planet, uncovered);
      assert.deepEqual(planet, uncovered);
      await p.keyboard.press('v');
      await field.fill('What am I looking at?');
      await field.press('Enter');
      assert.match(
        await p.locator('.pilot-panel [role=status]').innerText(),
        /Jupiter was in your line of sight/,
      );
    }
  }
} finally {
  await browser.close();
}
