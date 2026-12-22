import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  p.setDefaultTimeout(10000);
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (s.isScene)
        s.onBeforeRender = (_, scene, eye) => {
          const path = scene.getObjectByName('europa guide path');
          if (!path || eye.layers.mask !== 1 || !eye.isPerspectiveCamera) return;
          const { reveal, disks } = path.material.uniforms;
          window.view = { ink: reveal.value, phase: disks.value[1].toArray(), ground: eye.userData.groundId };
        };
    });
  });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const press = (name) => button(name).tap();
  const space = () => p.keyboard.press('Space');
  for (const [path,name] of [['/planets/jupiter','Jupiter'],['/planets/jupiter/moons/europa','Europa']]) {
    await p.goto(path,{waitUntil:'networkidle'});
    await press('Explore scenes at '+name);
    const canvas = await p.locator('[data-solar-canvas] canvas').first().elementHandle();
    await press('Rise from Europa');
    await p.waitForFunction(()=>window.view?.ground === 'europa');
    assert.equal(new URL(p.url()).searchParams.get('rise'), 'europa');
    assert.ok(await canvas.evaluate(el=>el.isConnected));
    await p.keyboard.press('Escape');
    await p.waitForURL(url=>url.pathname===path && !url.searchParams.has('scene') && !url.searchParams.has('rise'));
    await button('Explore scenes at '+name).waitFor();
  }
  await p.goto('/?scene=resonance&rise=europa', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.view?.ground === 'europa');
  const paused = await p.evaluate(() => view);
  await p.waitForTimeout(650);
  assert.deepEqual(await p.evaluate(() => view), paused);
  assert.equal(paused.ink, 0);
  await space();
  await p.waitForFunction((v) => view.phase[0] !== v, paused.phase[0]);
  await space();
  await p.waitForTimeout(350);
  const held = await p.evaluate(() => view);
  await p.waitForTimeout(600);
  assert.deepEqual(await p.evaluate(() => view), held);
  await p.mouse.move(45, 300);
  await p.mouse.down();
  await p.mouse.move(190, 360, { steps: 8 });
  await p.mouse.up();
  await p.waitForFunction(() => view.ink === 1 && !view.ground);
  await p.waitForURL((url) => !url.searchParams.has('rise'));
  await p.goto('/?scene=europa', { waitUntil: 'networkidle' });
  if (!(await button('More').isVisible())) await p.keyboard.press('m');
  await press('More');
  await press('Rise from Europa');
  await p.waitForFunction(() => window.view?.ground === 'europa');
  await p.waitForURL((url) => url.searchParams.get('scene') === 'resonance');
  await p.keyboard.press('Escape');
  await p.waitForURL((url) => url.searchParams.get('scene') === 'europa');
  assert.deepEqual(errors, []);
  console.log('Reduced motion, pause, resume, drag to orbit, touch launch and Back passed');
} finally {
  await browser.close();
}
