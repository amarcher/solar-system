// Check the rendered camera and the water shader while inspecting Cassini images.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 680 },
      hasTouch: touch, isMobile: touch,
    });
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, model, camera) => {
          const site = model.children.find(m => m.material?.uniforms?.gridCenter)?.material.uniforms;
          if (site && camera.isPerspectiveCamera) window.flight = {
            eye: camera.position.toArray(), direction: camera.quaternion.toArray(),
            wave: site.seconds.value, wet: site.mare.value,
          };
        };
      });
    });
    const sample = () => page.evaluate(() => window.flight);
    const press = async name => {
      const button = page.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    await page.goto(new URL('/?scene=kraken', base).href);
    await page.waitForFunction(() => window.flight?.wet && window.flight.wave > 1);
    for (const [question, preview, view, close] of [
      ['Are these cliffs real?', 'Vid Flumina radar', 'canyons', 'Close image'],
      ['Is this water?', 'Cassini radar', 'polar', 'Close map'],
      ['Did Cassini see a glint?', 'Cassini sunglint', 'vims', 'Close photo'],
      ['Will Dragonfly land here?', 'Dragonfly landing map', 'titan', 'Close map'],
      ['Is this where Dragonfly will land?', 'Dragonfly landing map', 'titan', 'Close map'],
      ['What did Huygens see?', 'Huygens surface photo', 'huygens', 'Close photo'],
    ]) {
      const paused = question === 'Will Dragonfly land here?';
      const sea = !['huygens','titan'].includes(view) || paused;
      if (paused) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(250);
      }
      if (!sea) {
        await page.goto(new URL(view === 'huygens' ? '/planets/saturn?pilot=1&moon=titan&land=1' : '/?scene=titan', base).href);
        await page.waitForFunction(() => window.flight?.wet === false);
        if (view === 'huygens') await page.waitForFunction(() => Math.abs(window.flight.eye[2]) < .001, undefined, {timeout:15000});
      }
      const held = paused && await sample();
      await page.keyboard.press('v');
      const input = page.getByRole('textbox', { name: 'Command' });
      await input.fill(question);
      await input.press('Enter');
      await page.locator('.pilot-nearby img').evaluate(el => el.decode());
      await page.waitForTimeout(450);
      assert.equal(await page.locator('dialog.dragonfly-map').count(), 0);
      if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + (paused ? 'paused' : view) + touch + '.jpg', quality: 95});
      await press(preview);
      await page.locator('.dragonfly-map[data-view=' + view + '] img').evaluate(el => el.decode());
      await page.waitForTimeout(400);
      const start = await sample();
      await page.waitForTimeout(450);
      assert.deepEqual(await sample(), start, 'drift under ' + view);
      if (paused) {
        await press('Zoom into landing region');
        await press('Locate Selk Crater');
        await press('Start illustrated landing');
        await page.waitForFunction(() => window.flight?.wet === false);
        await page.waitForTimeout(1200);
        await page.keyboard.press('v');
        await input.fill('Back to the map');
        await input.press('Enter');
        await page.locator('.dragonfly-map[data-view=selk]').waitFor();
        await page.waitForFunction(() => window.flight?.wet);
        await press('Show Titan');
      }
      if (view === 'canyons') {
        assert.equal(await page.locator('.dragonfly-map img').evaluate(el => el.naturalWidth),1400);
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + 'full' + touch + '.jpg', quality: 95 });
        await press('Inspect channels');
        await page.waitForTimeout(650);
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + 'branches' + touch + '.jpg', quality: 95 });
        await press('Show full image');
      }
      if (view === 'huygens') {
        if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'plate'+touch+'.jpg',quality:95});
        await press('Inspect pebbles');
        await page.waitForTimeout(550);
        if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'detail'+touch+'.jpg',quality:95});
        await press('Show full photo');
      }
      await press(close);
      await page.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      await page.waitForTimeout(450);
      const end = await sample();
      if (view === 'huygens') {
        assert.deepEqual(start.eye,end.eye);
        assert.deepEqual(start.direction,end.direction);
      }
      if (paused) {
        assert.deepEqual(start, held);
        assert.deepEqual(end, held);
      } else if (sea) {
        assert.ok(end.wave > start.wave && end.wave - start.wave < 1);
        assert.ok(start.eye[2] - end.eye[2] > 0 && start.eye[2] - end.eye[2] < 15);
      }
      console.log(touch ? 'Touch' : 'Mouse', view, start.eye, end.eye, start.wave, end.wave);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
