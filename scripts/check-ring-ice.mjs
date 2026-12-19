// node scripts/check-ring-ice.mjs http://127.0.0.1:4324
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2] || 'http://127.0.0.1:4324');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 680 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, cam) => {
          const mesh = scene.getObjectByName('A ring ice');
          if (mesh)
            window.ring = {
              sheet: scene.getObjectByName('Approach to Encke')?.visible,
              distance: scene.getObjectByName('Approach to Encke')?.material.uniforms.travel.value,
              scale: scene.getObjectByName('Saturn from Encke').scale.x,
              height: -mesh.parent.position.y,
              t: mesh.material.uniforms.elapsed.value,
              yaw: cam.rotation.y,
            };
        };
      });
    });
    await p.goto(new URL('/planets/saturn', base).href);
    const press = (label) => {
      const b = p.getByRole('button', { name: label, exact: true });
      return touch ? b.tap() : b.click();
    };
    await p.waitForTimeout(1800);
    if (!touch) await p.mouse.move(450, 300);
    await press('Explore scenes at Saturn');
    await press('Visit the ring ice');
    await p.waitForFunction(() => window.ring?.t > 0.3);
    const initial = await p.evaluate(() => ring);
    assert.equal(initial.height, 10);
    assert.ok(initial.sheet && initial.distance > 100000 && initial.scale < 0.5);
    await press('Pause approach');
    await p.waitForTimeout(200);
    const held = await p.evaluate(() => ring);
    await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => ring), held);
    await press('Resume approach');
    await p.waitForFunction(() => ring.distance < 500 && ring.sheet);
    assert.ok(await p.evaluate(() => ring.scale > 0.99));
    await p.waitForFunction(() => !ring.sheet);
    assert.equal(await p.evaluate(() => ring.scale), 1);
    if (touch) await p.touchscreen.tap(190, 320);
    else await p.mouse.move(420, 310);
    await press('Replay approach');
    await p.waitForFunction(() => ring.distance > 100000 && ring.sheet);
    await press('Skip approach');
    await press('Descend to ring plane');
    await p.waitForFunction(() => ring.height === 0);
    if (touch) await p.touchscreen.tap(190, 320);
    else await p.mouse.move(440, 290);
    await press('Pause drift');
    await p.waitForTimeout(300);
    const stopped = await p.evaluate(() => ring);
    assert.ok(stopped.t > initial.t + 3);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => ring.t), stopped.t);
    if (touch) {
      const client = await p.context().newCDPSession(p);
      const drag = (type, x) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 350 }] : [] });
      await drag('touchStart', 100);
      await drag('touchMove', 200);
      await drag('touchEnd');
    } else {
      await p.mouse.move(400, 310);
      await p.mouse.down();
      await p.mouse.move(620, 350);
      await p.mouse.up();
    }
    await p.waitForFunction((y) => Math.abs(ring.yaw - y) > 0.1, initial.yaw);
    await press('Resume drift');
    await p.waitForFunction((t) => ring.t > t, stopped.t);
    if (touch) await press('Back to Saturn');
    else await p.keyboard.press('Escape');
    await p.locator('.ice-view').waitFor({ state: 'detached' });
    await p.locator('[data-world=saturn]').waitFor();
    assert.deepEqual(errors, []);
    console.log({ touch, initial, stopped });
    await p.close();
  }
} finally {
  await browser.close();
}
