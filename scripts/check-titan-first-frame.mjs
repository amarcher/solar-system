import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4326');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [scene, entry, path] of [
    ['gallery', 'kraken', '/'],
    ['gallery-phone', 'titan', '/'],
    ['flyover', 'kraken', '/planets/saturn?pilot=1&moon=titan&shot=kraken&fly=1&look=photo'],
    ['landing', 'titan', '/planets/saturn?pilot=1&moon=titan&land=1'],
    ['kraken', 'kraken', '/?scene=kraken'],
    ['titan', 'titan', '/?scene=titan'],
    ['kraken-phone', 'kraken', '/?scene=kraken'],
    ['titan-phone', 'titan', '/?scene=titan'],
    ['stationary', 'titan', '/?scene=titan'],
    ['stationary-phone', 'titan', '/?scene=titan'],
    ['journey', 'kraken', '/?scene=kraken&journey=outer-worlds'],
  ]) {
    const gallery = scene.startsWith('gallery');
    const journey = scene === 'journey';
    const portrait = scene.endsWith('-phone');
    const reduced = scene.startsWith('stationary');
    const page = await browser.newPage({
      baseURL: base.href,
      viewport: portrait ? { width: 390, height: 844 } : { width: 960, height: 540 },
      hasTouch: portrait,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const covers = new Set();
    let release;
    const waiting = new Promise((resolve) => {
      release = resolve;
    });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname.startsWith('/scenes/arrival/')) covers.add(url.pathname);
      if (url.pathname.includes('/PilotScene')) await waiting;
      return route.continue();
    });
    await page.goto(path, {
      waitUntil: 'domcontentloaded',
    });
    if (gallery) {
      assert.equal(covers.size, 0, 'ordinary overview fetched Titan covers');
      const open = async () => {
        const scenes = page.getByRole('button', { name: 'Explore scenes', exact: true });
        const tile = page.locator('.scene-picker [data-scene-id="' + entry + '"]');
        if (portrait) await scenes.tap();
        else await scenes.click();
        const path = portrait ? '/scenes/arrival/dunes-portrait.webp' : '/scenes/arrival/coast.webp';
        await page.waitForFunction((url) => performance.getEntriesByName(new URL(url, location.href).href).length > 0, path);
        assert.ok(covers.has(path));
        if (portrait) await tile.tap();
        else {
          await tile.hover();
          await tile.locator('video[data-ready]').waitFor();
          await tile.click();
        }
      };
      await open();
      // Cancel a pending arrival. Reopening must arm a fresh handoff.
      if (portrait) {
        await page.locator('[data-solar-canvas] > [data-titan-entry]').waitFor();
        await page.goBack();
        await page.locator('[data-solar-canvas] > [data-titan-entry]').waitFor({state:'detached'});
        await open();
      }
    } else {
      assert.equal(await page.locator('#root').getAttribute('data-titan-entry'), entry);
    }
    const poster = page.locator('[data-solar-canvas] > [data-titan-entry="' + entry + '"]');
    await poster.waitFor({ timeout: 8000 });
    await page.locator('[data-solar-canvas] canvas').waitFor();
    await page.waitForTimeout(400);
    assert.equal(await poster.isVisible(), true);
    assert.equal(await page.locator('.scene-label:visible').count(), 0);
    // Capture the compositor including DOM, terrain and HUD. A discarded
    // WebGL back buffer can read as black even when the display is fine.
    const cdp = await page.context().newCDPSession(page);
    const frames = [];
    cdp.on('Page.screencastFrame', ({ sessionId, data }) => {
      frames.push(data);
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 160, maxHeight: 90 });
    await page.waitForTimeout(150);
    release();
    await poster.waitFor({ state: 'detached', timeout: 10000 });
    await page.waitForTimeout(1200);
    const stages = [{ name: 'entry', start: 0 }];
    if (journey) {
      const stage = async (name, next, duration) => {
        const button = (label) => page.getByRole('button', { name: label, exact: true });
        await button(name).waitFor({ timeout: 15000 });
        await page.mouse.move(36 + stages.length, 44);
        const start = frames.length;
        stages.push({ name, start });
        await button(name).click({ timeout: 5000 });
        await button(next).waitFor({ timeout: 15000 });
        const arrived = frames.length;
        await page.waitForTimeout(duration);
        assert.ok(frames.length > arrived + 3, 'Missing playback after ' + name);
      };
      await page.waitForTimeout(4000);
      await stage('Start a methane shower', 'Land beside Dragonfly', 3000);
      await stage('Land beside Dragonfly', 'Follow a grain into Dragonfly', 1500);
      await stage('Follow a grain into Dragonfly', 'Launch a scouting flight', 1500);
      await stage('Next stop', 'Explore Pan’s wakes', 2000);
      await stage('Previous stop', 'Start a methane shower', 3000);
    }
    await cdp.send('Page.stopScreencast');
    assert.ok(frames.length > 3);
    const { dark, jump } = await page.evaluate(
      async ({ frames, entryEnd }) => {
        let previous;
        let jump = 0;
        const ctx = new OffscreenCanvas(80, 45).getContext('2d', { willReadFrequently: true });
        const dark = [];
        for (const [i, data] of frames.entries()) {
          const img = new Image();
          img.src = 'data:image/jpeg;base64,' + data;
          await img.decode();
          ctx.drawImage(img, 0, 0, 80, 45);
          const pixels = ctx.getImageData(0, 0, 80, 45).data;
          // Largest single-frame change during entry, before any journey actions.
          // Compare RGB only. Alpha is constant in these compositor JPEGs.
          if (previous && i < entryEnd) {
            let delta = 0;
            for (let p = 0; p < pixels.length; p++) delta += Math.abs(pixels[p] - previous[p]);
            jump = Math.max(jump, delta / (80 * 45 * 3));
          }
          previous = pixels;
          let lit = 0;
          for (let p = 0; p < pixels.length; p += 4) if (pixels[p] > 25) lit++;
          if (lit < 80 * 45 * 0.1) dark.push(i);
        }
        return { dark, jump };
      },
      { frames, entryEnd: stages[1]?.start ?? frames.length },
    );
    console.log(scene, {
      frames: frames.length,
      jump: +jump.toFixed(2),
      dark: dark.map((frame) => ({ frame, stage: stages.findLast((s) => s.start <= frame).name })),
      errors,
    });
    // Gallery images previously jumped by 23–69 levels. Matching starting
    // cameras measured under 5, leaving room for different GPU timing.
    assert.ok(jump < 18, scene + ' entry changed by ' + jump.toFixed(2) + ' RGB levels');
    assert.deepEqual(dark, []);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
