import { holdCoast } from './hold-coast.mjs';
// Exercise the normal flight menus and read the actual terrain camera.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 320, height: 568 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    const clips = new Set();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== baseURL) return r.abort();
      if (url.pathname.endsWith('.mp4')) clips.add(url.pathname);
      return r.continue();
    });
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, s, eye) => {
          if (s.children.some((o) => o.material?.uniforms?.coast?.value)) {
            window.south = eye.position.z;
            window.eye = { x: eye.position.x, yaw: eye.rotation.y, pitch: eye.rotation.x };
          }
        };
      });
    });
    const show = () => touch ? p.touchscreen.tap(35, 140) : p.mouse.click(35, 140);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => touch ? button(name).tap() : button(name).click();
    const strip = p.getByRole('group', { name: 'Kraken Mare passages' });
    const menu = async () => {
      await show();
      await press('More');
      await strip.waitFor();
      await p.waitForTimeout(510);
    };
    if (process.env.EARLY_COAST) {
      await p.addInitScript(holdCoast);
      await p.goto('/?scene=titan');
      await p.waitForTimeout(1500);
      await show();
      await press('Kraken Mare');
      await p.waitForFunction(()=>window.releaseShore);
      await button('Cancel Kraken Mare').waitFor();
      assert.equal(await p.evaluate(()=>window.south),undefined);
      if (touch) await press('Cancel Kraken Mare');
      else await p.keyboard.press('Escape');
      await p.evaluate(()=>releaseShore());
      await p.waitForFunction(()=>performance.getEntriesByName('kraken-coast-ready').length===1);
      await p.waitForTimeout(450);
      assert.equal(await p.evaluate(()=>window.south),undefined);
      await show();
      await press('Kraken Mare');
      await p.waitForFunction(()=>window.south !== undefined);
      assert.deepEqual(errors,[]);
      console.log('Cancelled cold Kraken switch and returned',touch?'touch':'keyboard');
      await p.close();
      continue;
    }
    await p.goto('/?scene=kraken');
    await p.waitForFunction(() => window.south < -1);
    await menu();
    assert.equal(clips.size, 0);
    assert.equal(await strip.locator('img').evaluateAll((images) =>
      images.filter((el) => el.complete && el.naturalWidth > 0).length), 4);
    await press('Cassini radar');
    const radar = p.getByRole('dialog', { name: 'Cassini radar of Titan' });
    await button('Zoom to Kraken Mare').waitFor();
    const flightZ = await p.evaluate(() => window.south);
    const shot = async (id) => {
      if (process.env.RADAR) await p.screenshot({ path: '/tmp/radar-' + id + '-' + touch + '.jpg' });
    };
    await shot('polar');
    for (const sea of ['Punga', 'Ligeia', 'Kraken']) {
      await press('Zoom to ' + sea + ' Mare');
      await radar.getByText(sea + ' Mare', { exact: true }).waitFor();
      await p.waitForTimeout(790);
      await shot(sea);
      if (sea !== 'Kraken') {
        await press('Show northern seas');
        await p.waitForTimeout(790);
      }
    }
    await press('Explore coastline without labels');
    await p.locator('.dragonfly-map__coast img').evaluate(i=>i.decode());
    await p.keyboard.press('+');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.evaluate(() => window.south), flightZ);
    await press('Show labels');
    await press('Cassini sunglint');
    await button('Zoom to the sunglint').waitFor();
    await shot('vims');
    await press('Zoom to the sunglint');
    await p.waitForTimeout(970);
    await shot('glint');
    await press('Kraken Mare on radar');
    await radar.waitFor();
    await press('Cassini sunglint');
    await press('Enlarge reflection');
    assert.equal(await p.evaluate(() => window.south), flightZ);
    await press('Fly over Kraken Mare');
    await radar.waitFor({state:'detached'});
    await p.waitForFunction((z) => window.south < z - 1 && window.south > z - 12, flightZ);
    await menu();
    await press('Look at the reflection');
    await p.waitForFunction(() => Math.abs(window.eye.yaw - Math.atan2(.26,.94)) < .001 &&
      Math.abs(window.eye.pitch + Math.atan2(.24,Math.hypot(.26,.94))) < .001);
    await p.waitForTimeout(480);
    await shot('glint-model');
    assert.equal(await p.evaluate(() => window.eye.x), 0);
    assert.ok(await p.evaluate((z) => window.south < z - 5, flightZ));
    await show();
    await press('Pause');
    await menu();
    const stoppedZ = await p.evaluate(() => window.south);
    await press('Cassini radar');
    await press('Zoom into Kraken Mare');
    await press('Show northern seas');
    await press('Close map');
    await p.waitForTimeout(260);
    assert.equal(await p.evaluate(() => window.south), stoppedZ);
    await show();
    await press('Resume');
    await menu();
    const before = await p.evaluate(() => window.south);
    const cdp = await p.context().newCDPSession(p);
    if (touch) {
      const box = await button('Narrows').boundingBox();
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
    } else await button('Narrows').hover();
    await p.waitForFunction(() => {
      const video = document.querySelector('.pilot-passages video');
      return video?.muted && video.currentTime > 0.25 && video.dataset.ready;
    });
    await p.getByText('Narrows', { exact: true }).waitFor();
    assert.deepEqual([...clips], ['/scenes/kraken-narrows.mp4']);
    if (process.env.SHOTS)
      await p.screenshot({ path: '/tmp/passage-' + (touch ? 'touch' : 'mouse') + '.jpg', quality: 96 });
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await p.mouse.move(5, 5);
    await strip.locator('video').waitFor({ state: 'detached' });
    const after = await p.evaluate(() => window.south);
    assert.ok(after < before && after > -400, 'browsing changed course or stopped flight');
    await press('Islands');
    await p.waitForFunction(() => window.south < -2262);
    assert.equal(new URL(p.url()).searchParams.get('reach'), 'islands');
    await show();
    await press('Back');
    await p.waitForFunction(() => window.south > -400);
    assert.ok(!new URL(p.url()).searchParams.has('reach'));
    await show();
    await press('Hover');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await menu();
    if (touch) await press('Basin');
    else {
      await button('Headland').focus();
      await p.keyboard.press('Tab');
      await p.waitForTimeout(550);
      assert.equal(await button('Basin').evaluate((el) => el === document.activeElement), true);
      await p.keyboard.press('Enter');
    }
    await p.waitForFunction(() => window.south === -1500);
    await p.waitForTimeout(450);
    assert.equal(await p.evaluate(() => window.south), -1500);
    assert.equal(clips.size, 1);
    await p.reload();
    await p.waitForFunction(() => window.south === -1500);
    const held = '/?scene=kraken&coast=2&viewpoint=1,0,0,1,0,-2430,3.8,3.8,8,1,0';
    await p.goto(held);
    await p.waitForFunction(() => window.south === -2430);
    await menu();
    await press('Narrows');
    await p.waitForFunction(() => window.south === -2810);
    assert.ok(!new URL(p.url()).searchParams.has('viewpoint'));
    await show();
    await press('Back');
    await p.waitForFunction(() => window.south === -2430);
    const restored = new URL(p.url());
    assert.equal(restored.searchParams.get('coast'), '2');
    assert.equal(restored.searchParams.get('viewpoint'), new URL(held, baseURL).searchParams.get('viewpoint'));
    await p.goto('/?observation=sunglint');
    await button('Zoom to the sunglint').waitFor();
    await p.keyboard.press('+');
    await button('Show full photo').waitFor();
    await p.keyboard.press('Escape');
    await button('Close photo').waitFor();
    await press('Close photo');
    assert.ok(!new URL(p.url()).searchParams.has('observation'));
    await p.goto('/?observation=cassini');
    await button('Zoom to Kraken Mare').waitFor();
    await p.keyboard.press('+');
    await press('Fly over Kraken Mare');
    await p.waitForFunction(() => window.south !== undefined);
    assert.ok(!new URL(p.url()).searchParams.has('observation'));
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch' : 'Mouse and keyboard', 'preview, flight, Back and reduced motion passed');
    await p.close();
  }
} finally {
  await browser.close();
}
