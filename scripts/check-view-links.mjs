import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await b.newPage({ baseURL, viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(6500);
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (link) => {
          window.copied = link;
        },
      },
    });
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (_, scene, eye) => {
        const land = scene.children.find((m) => m.material?.uniforms?.gridCenter);
        if (land)
          window.local = [
            ...eye.position.toArray(),
            eye.rotation.x,
            eye.rotation.y,
            eye.fov,
            land.material.uniforms.seconds.value,
          ];
        if (!eye.isPerspectiveCamera) return;
        scene.traverseVisible((m) => {
          if (m.userData.destination?.id === 'io' && m.isMesh)
            window.io = [...m.parent.position.toArray(), m.scale.x];
        });
      };
    });
  });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const open = async (url) => {
    await p.goto(url);
    await p.locator('.pilot').waitFor({ state: 'attached' });
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(1900);
  };
  const copy = async () => {
    if (!(await button('More').isVisible())) await p.keyboard.press('m');
    await button('More').click();
    await button('Copy view link').click();
    await button('Link copied').waitFor();
    const href = await p.evaluate(() => window.copied);
    assert.ok(!href.includes('private'));
    await p.keyboard.press('Escape');
    return href;
  };
  const read = () => p.evaluate(() => window.local || window.io);
  const pixels = () =>
    p.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 150;
      const ctx = canvas.getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 240, 150);
      return [...ctx.getImageData(0, 0, 240, 150).data].filter((_, i) => i % 4 === 1);
    });
  for (const scene of ['kraken', 'titan', 'resonance', 'io-flex']) {
    const titan = ['kraken', 'titan'].includes(scene);
    await open('/?scene=' + scene + '&private=excluded');
    if (titan) {
      if (scene === 'titan') await p.waitForTimeout(5000);
      else await p.keyboard.press('f');
      await p.mouse.move(450, 230);
      await p.mouse.down();
      await p.mouse.move(505, 205, { steps: 6 });
      await p.mouse.up();
      await p.keyboard.press('2');
      await p.waitForTimeout(1200);
    } else if (scene === 'resonance') await p.keyboard.press('o');
    await p.keyboard.press('Space');
    await p.waitForTimeout(500);
    const before = await read();
    const frame = await pixels();
    const href = await copy();
    assert.ok(new URL(href).pathname.startsWith('/view/' + scene + '/'));
    await open(href);
    assert.equal(new URL(p.url()).searchParams.get('scene'),scene);
    const after = await read();
    const target = await pixels();
    const delta = target.reduce((sum, v, i) => sum + Math.abs(v - frame[i]), 0) / target.length;
    console.log(href, before, after, 'delta', delta);
    assert.ok(after.every((n, i) => Math.abs(n - before[i]) < 0.001));
    if (titan) assert.ok(delta < 1);
    await p.waitForTimeout(250);
    assert.deepEqual(await read(), after);
    await p.keyboard.press('Space');
    await p.waitForTimeout(350);
    if (scene !== 'titan') assert.notDeepEqual(await read(), after);
  }
  await open('/?scene=resonance&viewpoint=1,0,0,1,1,8,0,1,0');
  const aligned = await read();
  await p.keyboard.press('m');
  await button('Replay alignment').click();
  await p.waitForTimeout(1250);
  assert.notDeepEqual(await read(), aligned);
  await p.waitForTimeout(3800);
  assert.deepEqual(await read(), aligned);
  await open('/?scene=io-flex&viewpoint=1,0,0,1,1,8,0,1,0');
  await p.keyboard.press('m');
  await button('Io farthest from Jupiter').waitFor();
  console.log('Shared alignment replay and closest Io stop passed');
  await p.setViewportSize({ width: 390, height: 844 });
  await open('/?scene=titan&private=ignored');
  await p.keyboard.press('m');
  await button('Kraken Mare').click();
  await p.waitForURL((url) => url.searchParams.get('scene') === 'kraken');
  await p.keyboard.press('m');
  await button('More').click();
  await p.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error('denied');
    };
  });
  await button('Copy view link').click();
  const field = p.getByRole('textbox', { name: 'View link' });
  const url = new URL(await field.inputValue());
  assert.match(url.pathname, /^\/view\/kraken\/1,/);
  assert.ok(!url.href.includes('private') && !url.search);
  assert.ok(await field.evaluate((el) => el.selectionEnd === el.value.length && el.selectionStart === 0));
  await button('Flight controls').click();
  await button('Back').click();
  await p.waitForURL((url) => url.searchParams.get('scene') === 'titan');
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
