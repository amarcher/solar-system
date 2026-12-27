import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
  );
  const client = await p.context().newCDPSession(p);
  const panel = p.locator('.pilot-panel');
  const button = (name) => panel.getByRole('button', { name, exact: true });
  const show = () => p.touchscreen.tap(35, 155);
  async function inspect(single) {
    // The inactive projector is intentionally hidden on touch screens.
    const boxes = await panel.locator('button:visible').evaluateAll((buttons) =>
      buttons.map((b) => {
        const { x, y, width, height } = b.getBoundingClientRect();
        return { x, y, width, height, label: b.getAttribute('aria-label') };
      }),
    );
    if (single) {
      assert.ok(boxes.length <= 6);
      assert.ok(boxes.every((b) => b.y === boxes[0].y));
      assert.equal(boxes[0].label, 'Back');
      assert.equal(boxes.at(-1).label, 'More');
    }
    for (const box of boxes) {
      assert.ok(
        box.label &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.width >= 44 &&
          box.height >= 44 &&
          box.x + box.width <= p.viewportSize().width &&
          box.y + box.height <= p.viewportSize().height,
        JSON.stringify(box),
      );
    }
    assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  for (const scene of ['resonance', 'io-flex', 'kraken', 'europa', 'titan']) {
    await p.goto('http://localhost:4318/?scene=' + scene);
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(1250);
    assert.equal(await panel.count(), 0);
    await show();
    await panel.waitFor();
    await p.waitForTimeout(250);
    await inspect(true);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/dock-' + scene + '.jpg', quality: 94 });
    if (scene === 'resonance') {
      const { x, y, width, height } = await button('Next alignment').boundingBox();
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
      });
      await panel.getByText('Next alignment', { exact: true }).waitFor();
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/dock-hint.jpg' });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(300);
      await button('Next alignment').waitFor();
      assert.equal(await panel.locator('.pilot-hint').count(), 0);
      assert.equal(await button('Next alignment').getAttribute('data-on'), 'false');
    }
    await button('More').tap();
    await button('Flight controls').waitFor();
    await p.waitForTimeout(260);
    await inspect(false);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/dock-' + scene + '-more.jpg', quality: 94 });
    await p.setViewportSize({ width: 320, height: 568 });
    await inspect(false);
    await button('Flight controls').tap();
    await button('More').waitFor();
    await inspect(true);
    if (scene === 'kraken') {
      await button('More').tap();
      await button('Inspect Dragonfly').tap();
      await panel.waitFor({ state: 'detached' });
      await p.waitForTimeout(1400);
      await show();
      await button('Back').tap();
      await panel.waitFor({ state: 'detached' });
      await p.waitForTimeout(1400);
      await show();
      await button('Fly').waitFor();
      await button('More').tap();
      await button('Approach shoreline').tap();
      await panel.waitFor({ state: 'detached' });
      await p.waitForTimeout(750);
      await show();
      await button('Hover').tap();
      await panel.waitFor({ state: 'detached' });
      await show();
      await button('Fly').waitFor();
      await button('More').tap();
      await button('Pull back').tap();
      await button('Back').waitFor();
      await p.waitForTimeout(290);
      const back = await button('Back').boundingBox();
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: back.x + back.width / 2, y: back.y + back.height / 2 }],
      });
      await panel.getByText('Return to your spot').waitFor();
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(200);
      await button('Back').tap();
      await panel.waitFor({ state: 'detached' });
      await p.waitForTimeout(1600);
      await show();
      await button('Titan dunes').waitFor();
    }
    if (scene === 'europa') {
      await button('Lens').tap();
      await button('Telephoto').tap();
      await panel.waitFor({ state: 'detached' });
      await show();
      await panel.waitFor();
      await panel.waitFor({ state: 'detached', timeout: 5000 });
    }
    await p.setViewportSize({ width: 390, height: 844 });
    console.log(scene, 'passed');
  }
  const desktop = await b.newPage({ viewport: { width: 1180, height: 750 } });
  desktop.setDefaultTimeout(7000);
  desktop.on('pageerror', (e) => errors.push(e.message));
  await desktop.route('**/*', (r) =>
    new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
  );
  await desktop.goto('http://localhost:4318/?scene=europa');
  await desktop.locator('.pilot').waitFor({ state: 'attached' });
  await desktop.waitForTimeout(1600);
  for (const keyboard of [true, false]) {
    await desktop.keyboard.press('ArrowUp');
    const back = desktop.locator('.pilot-panel').getByRole('button', { name: 'Back', exact: true });
    await back.hover();
    await desktop.getByText('Return to your spot').waitFor();
    if (keyboard) await desktop.keyboard.press('ArrowDown');
    else await back.click();
    await desktop.locator('.pilot-panel').waitFor({ state: 'detached' });
    await desktop.waitForTimeout(1300);
    await desktop.keyboard.press('m');
    await desktop.getByRole('button', {name:'Fly',exact:true}).waitFor();
    await desktop.keyboard.press('m');
  }
  await desktop.goto('http://localhost:4318/?scene=resonance');
  await desktop.locator('.pilot').waitFor({ state: 'attached' });
  await desktop.keyboard.press('m');
  const toolbar = desktop.locator('.pilot-panel');
  await toolbar.getByRole('button', { name: 'Next alignment' }).hover();
  await toolbar.getByText('Next alignment', { exact: true }).waitFor();
  await desktop.mouse.move(10, 10);
  await toolbar.locator('.pilot-hint').waitFor({ state: 'hidden' });
  await toolbar.getByRole('button', { name: 'Back' }).focus();
  await desktop.keyboard.press('Tab');
  await toolbar.getByText('Next alignment', { exact: true }).waitFor();
  await desktop.keyboard.press('Enter');
  await toolbar.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
