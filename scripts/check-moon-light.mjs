import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|THREE/i.test(e.text())) errors.push(e.text());
  });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (renderer, scene, camera) => {
        if (!camera.isPerspectiveCamera) return;
        const items = {};
        // The active WebGL program can disagree with the JS material
        // after the same mesh has been used in another illustration.
        scene.traverseVisible((m) => {
          const id = m.userData.destination?.id;
          if (id === 'jupiter' && m.material?.isMeshStandardMaterial) {
            const field = renderer.properties.get(m.material).uniforms;
            if (field?.localMoons)
              window.jupiter = {
                lamp: field.solarDirection.value.toArray(),
                count: field.localMoons.value.filter((v) => v.w > 0).length,
              };
          }
          if (!['io', 'europa', 'ganymede'].includes(id) || !m.material?.isMeshStandardMaterial) return;
          const mat = m.material;
          const props = renderer.properties.get(mat);
          const program = props.currentProgram;
          const gl = renderer.getContext();
          if (!program) return;
          items[id] = {
            source: mat.map?.image?.src?.split('/').at(-1),
            width: mat.map?.image?.width,
            mapped: !!mat.emissiveMap,
            gain: mat.emissiveIntensity,
            compiled: !!gl.getUniformLocation(program.program, 'emissiveMap'),
            lamp: props.uniforms?.solarDirection?.value?.toArray(),
          };
          if (id === 'io') window.io = m;
        });
        if (items.io) window.items = items;
      };
    });
  });
  const command = async (text) => {
    await page.keyboard.press('v');
    const field = page.getByRole('textbox', { name: 'Command' });
    await field.fill(text, { timeout: 3000 });
    await field.press('Enter');
    await field.waitFor({ state: 'hidden', timeout: 3000 });
    await page.waitForTimeout(1300);
  };
  await page.goto(new URL('/?scene=io-transit', base).href);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => window.items?.io?.mapped === false);
  await command('Show me orbital resonance');
  await command('Show me why Io has volcanoes');
  await command('Show me Io’s volcanoes');
  await page.keyboard.press('Space');
  await page.waitForTimeout(650);
  await page.keyboard.press('h');
  await page.waitForTimeout(300);
  const read = () =>
    page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const src = document.querySelector('[data-solar-canvas] canvas');
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 600;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, 0, 0, 960, 600);
      const pixels = ctx.getImageData(425, 245, 110, 110).data;
      let chroma = 0,
        delta = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        chroma += Math.abs(pixels[i] - pixels[i + 2]);
        if (window.previous) delta += Math.abs(window.previous[i] - pixels[i]);
      }
      window.previous = pixels;
      return { chroma: chroma / 12100, delta: delta / 12100 };
    });
  const initial = await page.evaluate(() => window.items);
  const jupiter = await page.evaluate(() => window.jupiter);
  assert.equal(jupiter.count, 3);
  assert.deepEqual(Object.keys(initial).sort(), ['europa', 'ganymede', 'io']);
  console.log(initial, await read());
  const shot = async (name) =>
    page.screenshot({ path: '/tmp/' + (process.env.SHOTS || 'light') + '-' + name + '.jpg', quality: 95 });
  await shot('entry');
  await page.evaluate(() => (window.io.material.needsUpdate = true));
  await page.waitForTimeout(300);
  const again = await read();
  console.log('after recompilation', await page.evaluate(() => window.items.io), again);
  await shot('recompile');
  assert.deepEqual(errors, []);
  for (const moon of Object.values(initial)) {
    assert.ok(moon.mapped && moon.compiled);
    assert.deepEqual(moon.lamp, jupiter.lamp);
  }
  assert.ok(again.delta < 0.1);
  await command('Replay the Io transit');
  const restored = await page.evaluate(() => ({ io: window.items.io, jupiter: window.jupiter }));
  assert.ok(!restored.io.mapped && !restored.io.compiled);
  assert.equal(restored.jupiter.count, 4);
  assert.deepEqual(restored.io.lamp, restored.jupiter.lamp);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
