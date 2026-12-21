import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = new URL(process.argv[2] ?? 'http://localhost:4318').origin;
assert.ok(['localhost','127.0.0.1'].includes(new URL(baseURL).hostname));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mobile of [true, false]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1160, height: 780 },
    });
    const requests = new Set();
    const errors = [];
    p.setDefaultTimeout(9000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== baseURL) return r.abort();
      if (url.pathname.endsWith('.mp4')) requests.add(url.pathname);
      return r.continue();
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const gallery = p.locator('.scene-picker');
    const tile = (id) => gallery.locator('a[data-scene-id="' + id + '"]');
    await p.goto('/');
    await button('Explore scenes').click();
    await gallery.waitFor();
    await p.waitForTimeout(600);
    assert.equal(requests.size, 0);
    if (mobile) {
      await tile('titan').tap();
      await p.locator('.pilot').waitFor({ state: 'attached' });
      await p.waitForTimeout(550);
      assert.equal(requests.size, 0);
      console.log('Single-tap landing without preview downloads');
      const cdp = await p.context().newCDPSession(p);
      const swipe = async (from, to, id) => {
        const a = await from.boundingBox(), b = await to.boundingBox();
        assert.ok(a.y+a.height*.5>b.y && a.y+a.height*.5<b.y+b.height, 'horizontal preview needs two tiles in the same row');
        const finger = (type, x) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: x ? [{x,y:a.y+a.height*.5}] : [],
        });
        await finger('touchStart', a.x+24);
        await finger('touchMove', a.x+55);
        await finger('touchMove', b.x+b.width*.6);
        await p.waitForTimeout(480);
        assert.equal(await p.locator('video.scene-preview').count(),0);
        await finger('touchEnd');
        if (id) await p.waitForFunction(id => {
          const video = document.querySelector('dialog[open] video.scene-preview');
          return video?.src.endsWith('/'+id+'.mp4') && video.muted && video.currentTime>.4 &&
            document.activeElement?.dataset.sceneId===id;
        },id);
        else await p.waitForTimeout(500);
        assert.ok(await to.isVisible());
      };
      await p.goto('/');
      await button('Explore scenes').tap();
      await swipe(tile('io-plains'),tile('titan'),'titan');
      assert.equal(await tile('titan').locator('span').evaluate(el => getComputedStyle(el).opacity), '0');
      assert.deepEqual([...requests],['/scenes/titan.mp4']);
      await p.screenshot({path:'/tmp/touch-slide.jpg',quality:95});
      await p.emulateMedia({ reducedMotion:'reduce' });
      await swipe(tile('kraken'),tile('kraken'));
      assert.equal(requests.size,1);
      await p.emulateMedia({ reducedMotion:'no-preference' });
      await swipe(tile('kraken'),tile('kraken'),'kraken');
      await tile('kraken').tap();
      await p.locator('.pilot').waitFor({state:'attached'});
      await p.goto('/planets/jupiter');
      await button('Explore scenes at Jupiter').tap();
      await swipe(button('Moon resonance'),button('Compare tides'),'tide-lineup');
      await button('Compare tides').tap();
      await p.locator('.tide-gestures').waitFor();
      await p.goto('/planets/jupiter/moons/io');
      await button('Explore scenes at Io').tap();
      await button('Moon resonance').focus();
      await p.keyboard.press('ArrowUp');
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.sceneId),'io-heat');
      await p.keyboard.press('ArrowUp');
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.sceneId),'io-plains');
      console.log('Touch slide, reduced motion, variable-width tiles and tap passed in both galleries');
    } else {
      const playing = async (id) => {
        await p.waitForFunction((id) => {
          const video = document.querySelector('video.scene-preview');
          return (
            video?.src.endsWith('/' + id + '.mp4') &&
            video.currentTime > 0.5 &&
            !video.paused &&
            video.muted &&
            video.dataset.ready
          );
        }, id);
        assert.equal(await p.locator('video.scene-preview').count(), 1);
      };
      await tile('kraken').hover();
      await playing('kraken');
      const label = tile('kraken').locator('span');
      assert.equal(await label.evaluate(el => getComputedStyle(el).opacity), '0');
      await p.waitForFunction(() => document.querySelector('video.scene-preview')?.ended);
      await p.waitForFunction(el => getComputedStyle(el).opacity === '1', await label.elementHandle());
      assert.equal(requests.size, 1);
      await p.keyboard.press('Tab');
      await tile('titan').focus();
      await p.keyboard.press('ArrowDown');
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.sceneId),'io-heat');
      await p.keyboard.press('ArrowUp');
      await p.keyboard.press('ArrowRight');
      await p.keyboard.press('ArrowRight');
      await playing('ring-ice');
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.locator('video.scene-preview').waitFor({ state: 'detached' });
      await tile('io-transit').hover();
      await p.waitForTimeout(650);
      assert.equal(requests.size, 2);
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      for (const id of ['inside-io', 'resonance', 'io-heat', 'io-transit', 'europa', 'titan', 'io-plains', 'ganymede-grooves', 'callisto-basin']) {
        await tile(id).hover();
        await playing(id);
      }
      await p.keyboard.press('Escape');
      await gallery.waitFor({ state: 'hidden' });
      await p.locator('video.scene-preview').waitFor({ state: 'detached' });
      await p.goto('/planets/jupiter');
      await button('Explore scenes at Jupiter').click();
      await button('Io’s tides').hover();
      await playing('io-flex');
      await button('Io’s tides').click();
      await p.locator('.pilot').waitFor({ state: 'attached' });
      assert.equal(await p.locator('video.scene-preview').count(), 0);
      await p.goto('/planets/jupiter');
      const entry = button('Explore scenes at Jupiter');
      await entry.click();
      await p.waitForTimeout(2400);
      assert.ok(await button('Io’s tides').isVisible(), 'picker closed during approach');
      await p.keyboard.press('Escape');
      await p.keyboard.press('ArrowUp');
      await entry.waitFor({state:'hidden'});
      await p.keyboard.press('ArrowDown');
      await entry.waitFor();
      console.log('Desktop previews played, switched and stopped', [...requests]);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
