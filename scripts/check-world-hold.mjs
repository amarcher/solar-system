import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 750 },
    });
    page.setDefaultTimeout(7500);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    const errors = [];
    page.on('pageerror', (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera || !scene.getObjectByName('planet-axis-saturn')) return;
          window.positionOf = (id) => {
            let hit;
            scene.traverseVisible((m) => {
              if (m.userData.destination?.id !== id && !(m.isGroup && m.parent?.userData.satelliteId === id))
                return;
              const p = m.getWorldPosition(m.position.clone()).project(eye);
              hit = {
                x: Math.round(((p.x + 1) * innerWidth) / 2),
                y: Math.round(((1 - p.y) * innerHeight) / 2),
              };
            });
            return hit;
          };
        };
      });
    });
    const cdp = await page.context().newCDPSession(page);
    const finger = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const down = async (pos) => {
      if (touch) await finger('touchStart', pos);
      else {
        await page.mouse.move(pos.x, pos.y);
        await page.mouse.down();
      }
    };
    const up = () => (touch ? finger('touchEnd') : page.mouse.up());
    const peek = page.locator('.world-peek');
    const dialog = page.locator('.world-scenes[open]');
    const at = async (id) => {
      await page.waitForFunction((id) => window.positionOf?.(id), id);
      return page.evaluate((id) => positionOf(id), id);
    };
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + name + touch + '.jpg', quality: 95 });
    };
    await page.goto('/', { waitUntil: 'networkidle' });
    if (process.env.EXPLORE) {
      await page.getByRole('button', { name: 'Change view' }).click();
      await page.getByRole('radio', { name: 'Explore', exact: true }).click();
    }
    await page.waitForTimeout(1500);
    if (touch) {
      const point = await at('saturn');
      await down(point);
      await peek.waitFor();
      await finger('touchStart', point, { x: point.x - 100, y: point.y });
      await peek.waitFor({ state: 'hidden' });
      await finger('touchCancel');
      assert.equal(await dialog.count(), 0);
    }
    const saturn = await at('saturn');
    console.log(touch, saturn);
    await down(saturn);
    await peek.waitFor();
    await peek.locator('img').evaluateAll((nodes) => Promise.all(nodes.map((n) => n.decode())));
    await shot('peek');
    await up();
    await dialog.waitFor();
    await page.waitForTimeout(1300);
    await shot('choices');
    await dialog.getByRole('button', { name: 'Close scenes' }).click();
    const titan = await at('titan');
    console.log('Titan', titan);
    await down(titan);
    await peek.waitFor();
    await up();
    await page.getByRole('dialog', { name: 'Titan scenes' }).waitFor();
    await dialog.locator('[data-scene-id=kraken]').click();
    await page.locator('.pilot').waitFor({ state: 'attached' });
    await page.goBack();
    await page.getByRole('button', { name: 'Explore scenes at Titan' }).waitFor();
    await page.goBack();
    await page.waitForURL('**/planets/saturn');
    await page.goBack();
    await page.waitForURL(baseURL + '/');
    await page.waitForTimeout(1600);
    const jupiter = await at('jupiter');
    await down(jupiter);
    await peek.waitFor();
    const away = { x: jupiter.x - 42, y: jupiter.y + 28 };
    if (touch) await finger('touchMove', away);
    else await page.mouse.move(away.x, away.y, { steps: 4 });
    await peek.waitFor({ state: 'hidden' });
    await up();
    assert.equal(await dialog.count(), 0);
    await page.waitForTimeout(750);
    assert.equal(new URL(page.url()).pathname, '/');
    await down(await at('jupiter'));
    await peek.waitFor();
    await up();
    await page.getByRole('dialog', { name: 'Jupiter scenes' }).waitFor();
    await dialog.locator('[data-scene-id=resonance]').click();
    await page.waitForURL((url) => url.searchParams.get('scene') === 'resonance');
    await page.locator('.pilot').waitFor({ state: 'attached' });
    await page.goBack();
    await page.waitForURL('**/planets/jupiter');
    await page.goBack();
    await page.waitForURL(baseURL + '/');
    await page.waitForTimeout(1600);
    const target = await at('saturn');
    if (touch) await page.touchscreen.tap(target.x, target.y);
    else await page.mouse.click(target.x, target.y);
    await page.waitForURL('**/planets/saturn');
    await page.waitForTimeout(550);
    assert.equal(await dialog.count(), 0);
    assert.equal(await peek.count(), 0);
    console.log(touch ? 'Touch' : 'Mouse', 'hold, cancel, flight, back, resonance and ordinary focus passed');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
