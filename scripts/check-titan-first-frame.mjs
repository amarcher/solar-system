import { delayJupiter } from './check-jupiter-preview.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.env.BASE_URL || 'http://localhost:4326');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const moons = ['europa', 'io-plains', 'ganymede-grooves', 'callisto-basin'];
  for (const [scene, entry, path] of [
    ['resonance', 'resonance', '/planets/jupiter?scene=resonance&journey=outer-worlds'],
    ['resonance-phone', 'resonance', '/?scene=resonance'],
    ['gallery-resonance', 'resonance', '/'],
    ['gallery-rise', 'europa-rise', '/planets/jupiter'],
    ['gallery-rise-phone', 'europa-rise', '/planets/jupiter/moons/europa'],
    ['rise', 'europa-rise', '/?scene=resonance&rise=europa'],
    ['rise-phone', 'europa-rise', '/?scene=resonance&rise=europa'],
    ...moons.flatMap(id => [[id, id, '/?scene=' + id], [id + '-phone', id, '/?scene=' + id]]),
    ['gallery-europa', 'europa', '/'],
    ['gallery-io-phone', 'io-plains', '/'],
    ['stationary-europa', 'europa', '/?scene=europa'],
    ['late-maps', 'io-plains', '/?scene=io-plains'],
    ['missing-map', 'europa', '/?scene=europa'],
    ['detector', 'titan', '/?scene=titan&part=dragns'],
    ['detector-phone', 'titan', '/?scene=titan&part=dragns'],
    ['eclipse', 'eclipse', '/?scene=eclipse'],
    ['eclipse-phone', 'eclipse', '/?scene=eclipse'],
    ['lineup', 'tide-lineup', '/?scene=tide-lineup'],
    ['lineup-phone', 'tide-lineup', '/?scene=tide-lineup'],
    ['gallery-lineup', 'tide-lineup', '/'],
    ['gallery-lineup-phone', 'tide-lineup', '/'],
    ['gallery-eclipse', 'eclipse', '/'],
    ['gallery-eclipse-phone', 'eclipse', '/'],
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
    const jovian = moons.includes(entry) || entry === 'resonance' || entry === 'europa-rise';
    const flight = jovian || entry === 'eclipse' || entry === 'tide-lineup';
    const attribute = flight ? 'data-flight-entry' : 'data-titan-entry';
    const gallery = scene.startsWith('gallery');
    const journey = scene === 'journey';
    const portrait = scene.endsWith('-phone');
    const suffix = portrait && entry !== 'resonance' ? '-portrait' : '';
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
      if (jovian && !gallery && url.pathname.endsWith('/jupiter_diffuse.jpg')) {
        if (scene === 'missing-map') return route.abort();
        await waiting;
        await page.waitForTimeout(750);
      }
      // A late third map used to flash solid colors between the still and live moons.
      if ((entry === 'tide-lineup' || entry === 'resonance') && url.pathname.endsWith('/ganymede_diffuse.jpg'))
        await page.waitForTimeout(530);
      return route.continue();
    });
    const checkJupiter = scene === 'late-maps' ? await delayJupiter(page) : undefined;
    if (checkJupiter) await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene) (window.jovianScenes ??= []).push(detail);
      });
    });
    await page.goto(path, {
      waitUntil: 'domcontentloaded',
    });
    if (gallery) {
      assert.equal(covers.size, 0, 'ordinary overview fetched Titan covers');
      const open = async () => {
        const local = entry === 'europa-rise';
        const scenes = page.getByRole('button', { name: local ? 'Explore scenes at ' + (portrait ? 'Europa' : 'Jupiter') : 'Explore scenes', exact: true });
        const tile = page.locator((local ? '.world-scenes' : '.scene-picker') + ' [data-scene-id="' + entry + '"]');
        if (portrait) await scenes.tap();
        else await scenes.click();
        const image = flight ? entry : entry === 'titan' ? 'dunes' : 'coast';
        const path = '/scenes/arrival/' + image + suffix + '.webp';
        await page.waitForFunction((url) => performance.getEntriesByName(new URL(url, location.href).href).length > 0, path);
        assert.ok(covers.has(path));
        if (portrait) await tile.tap();
        else if (entry === 'eclipse') await tile.click();
        else {
          await tile.hover();
          await tile.locator('video[data-ready]').waitFor();
          await tile.click();
        }
      };
      await open();
      // Cancel a pending arrival. Reopening must arm a fresh handoff.
      if (portrait) {
        await page.locator('[data-solar-canvas] > [' + attribute + ']').waitFor();
        await page.goBack();
        await page.locator('[data-solar-canvas] > [' + attribute + ']').waitFor({state:'detached'});
        await open();
      }
    } else {
      assert.equal(await page.locator('#root').getAttribute(attribute), entry);
    }
    const poster = page.locator('[data-solar-canvas] > [' + attribute + '="' + entry + '"]');
    await poster.waitFor({ timeout: 8000 });
    await page.locator('[data-solar-canvas] canvas').waitFor();
    await page.waitForTimeout(400);
    assert.equal(await poster.isVisible(), true);
    if (flight) {
      const expected = '/scenes/arrival/' + entry + suffix + '.webp';
      if (gallery) assert.ok(covers.has(expected));
      else assert.deepEqual([...covers], [expected]);
      await poster.evaluate(async (el, path) => {
        if (!getComputedStyle(el).backgroundImage.includes(path)) throw Error('Wrong opening view');
        const image = new Image();
        image.src = path;
        await image.decode();
      }, expected);
    }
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
    if (jovian && !gallery) {
      await page.waitForTimeout(500);
      assert.ok(await poster.isVisible(), 'Untextured Jupiter exposed during ' + scene);
    }
    await poster.waitFor({ state: 'detached', timeout: 10000 });
    if (checkJupiter) await checkJupiter();
    await page.waitForTimeout(1200);
    const stages = [{ name: 'entry', start: 0 }];
    if (scene.startsWith('detector')) {
      for (const name of ['Show the drill', 'Show DraGNS detectors']) {
        stages.push({ name, start: frames.length });
        const action = page.getByRole('button', { name, exact: true });
        if (!(await action.isVisible())) {
          if (portrait) await page.touchscreen.tap(60, 90);
          else await page.mouse.click(60, 90);
        }
        if (portrait) await action.tap({ timeout: 4000 });
        else await action.click({ timeout: 4000 });
        await page.waitForTimeout(1100);
      }
    }
    if (scene === 'kraken' || scene === 'titan') {
      stages.push({ name: 'ascent', start: frames.length });
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(3400);
      stages.push({ name: 'descent', start: frames.length });
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(3000);
    }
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
    const { dark, jump, amber } = await page.evaluate(
      async ({ frames, entryEnd, orbitEnd, flight }) => {
        let amber = 0;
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
          // Space itself is dark. Require a lit object, then check that
          // Titan against space shows amber haze instead of gray infrared.
          const ascending = i >= entryEnd && i < orbitEnd;
          if (ascending && lit < 80 * 45 * 0.28) {
            const center = ctx.getImageData(36, 19, 8, 6).data;
            let color = 0;
            for (let p = 0; p < center.length; p += 4) color += center[p] - center[p + 2];
            if (color / 48 > 50) amber++;
          }
          if (lit < 80 * 45 * (flight || (orbitEnd && i >= entryEnd) ? 0.025 : 0.1)) dark.push(i);
        }
        return { dark, jump, amber };
      },
      { frames, flight, entryEnd: stages[1]?.start ?? frames.length, orbitEnd: stages.find(s => s.name === 'descent')?.start },
    );
    console.log(scene, {
      frames: frames.length, amber,
      jump: +jump.toFixed(2),
      dark: dark.map((frame) => ({ frame, stage: stages.findLast((s) => s.start <= frame).name })),
      errors,
    });
    // Gallery images previously jumped by 23–69 levels. Matching starting
    // cameras measured under 5, leaving room for different GPU timing.
    assert.ok(jump < 18, scene + ' entry changed by ' + jump.toFixed(2) + ' RGB levels');
    if (stages[1]?.name === 'ascent') assert.ok(amber >= 3, 'missing amber Titan in orbit');
    assert.deepEqual(dark, []);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
