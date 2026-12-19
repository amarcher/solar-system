import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1150, height: 720 },
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|Maximum update depth|React has detected/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.scenes = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (name) => scenes.map((s) => s.getObjectByName(name)).find(Boolean);
    });
    const press = async (name, role = 'button') => {
      if (await p.locator('.journey[data-idle],.ice-view[data-idle]').count()) {
        if (touch) await p.touchscreen.tap(15, 300);
        else await p.mouse.move(52, 57);
      }
      await p.getByRole(role, { name, exact: true })[touch ? 'tap' : 'click']();
    };
    try {
      const shot = async (n) => {
        await p.waitForTimeout(800);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/seaw-' + touch + n + '.jpg', quality: 95 });
      };
      await p.goto(touch ? '/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds' : '/');
      if (!touch) {
        await press('Explore scenes');
        await press('The Ocean Worlds journey', 'link');
      }
      await press('Find the fractures');
      await shot(1);
      await press('Next stop');
      await press('Visit the possible vents');
      await p.waitForFunction(() => find('Beneath the ice of Enceladus')?.position.y === 31);
      await shot(2);
      await press('Pause motion');
      if (!touch) {
        await p.keyboard.press('c');
        await p.waitForTimeout(450);
        const a = await p.screenshot();
        await p.waitForTimeout(480);
        assert.ok(a.equals(await p.screenshot()), 'motion continued during pause');
        await p.keyboard.press('c');
      }
      await press('Resume motion');
      await press('Next stop');
      await press('Start a methane shower');
      await shot(3);
      await press('Next stop');
      await p.getByTitle('Ice that hides a sea').waitFor();
      await shot(4);
      await press('Next stop');
      await press('See without the probe lamp');
      await p.waitForFunction(
        () => find('Beneath the ice of Europa')?.children[0].material.uniforms.lamp.value < 0.025,
      );
      await press('Turn on the lamp');
      await shot(5);
      await p.reload();
      await press('About this stop · A hidden conductor');
      await press('Pause journey');
      await press('Resume journey');
      await press('Previous stop');
      await p.getByTitle('Ice that hides a sea').waitFor();
      await press('End journey');
      await p.goto('/planets/jupiter/moons/europa?ocean=1');
      await press('About the ocean');
      await p.getByText(/Artist’s impression under/).waitFor();
      await press('About the ocean');
      await press('Back to Europa');
      await p.waitForFunction(() => !location.search.includes('ocean=1'));
      assert.deepEqual(errors, []);
      console.log('Ocean journey OK', touch);
    } catch (e) {
      console.error(
        p.url(),
        errors,
        await p.locator('.journey button').evaluateAll((a) => a.map((b) => b.ariaLabel)),
      );
      await p.screenshot({ path: '/tmp/ow-fail.jpg' });
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
