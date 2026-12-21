// Measure GPU submissions under the opaque Titan viewer, then ensure the
// original WebGL canvas draws again immediately after leaving the map.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] || 'http://localhost:4326');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({
    baseURL: base.href,
    viewport: { width: 1440, height: 810 },
    serviceWorkers: 'block',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.draws = 0;
    window.losses = 0;
    window.coastDraws = 0;
    window.canvases = new WeakSet();
    document.addEventListener('webglcontextlost', () => window.losses++, true);
    const proto = WebGL2RenderingContext.prototype;
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = proto[method];
      proto[method] = function (...args) {
        canvases.add(this.canvas);
        if (this.canvas === window.mainCanvas) window.draws++;
        else if (this.canvas.matches?.('.dragonfly-map__coast canvas')) window.coastDraws++;
        return draw.apply(this, args);
      };
    }
  });
  const button = (name) => p.getByRole('button', { name, exact: true });
  for (const observation of ['dragonfly', 'cassini']) {
    await p.goto('/?observation=' + observation, { waitUntil: 'networkidle' });
    await p.locator('dialog.dragonfly-map img').evaluate((img) => img.decode());
    await p.locator('[data-solar-canvas] canvas').evaluate((el) => {
      window.mainCanvas = el;
    });
    // A cold direct link should prime shaders before the visitor exits.
    await p.waitForFunction(() => canvases.has(mainCanvas), undefined, { timeout: 5000 });
    await p.waitForTimeout(600);
    const start = observation === 'dragonfly' ? 'Zoom to Ahmakiq Undae' : 'Zoom into Kraken Mare';
    await p.evaluate(() => {
      window.times = [];
      window.drawFrames = 0;
      let previous = 0;
      window.start = performance.now();
      window.draws = 0;
      const tick = (t) => {
        if (window.draws !== previous) window.drawFrames++;
        previous = window.draws;
        window.times.push(t);
        window.id = requestAnimationFrame(tick);
      };
      window.id = requestAnimationFrame(tick);
    });
    await button(start).click();
    await p.waitForTimeout(1200);
    if (observation === 'dragonfly') {
      await button('Locate Selk Crater').click();
      await button('Inspect Selk on radar').click();
      await button('Selk Crater').click();
      await p.waitForTimeout(950);
      await button('Find linear dunes').click();
    } else {
      await button('Explore coastline without labels').click();
      await button('Tilt into illustrated aerial view').click();
      await button('Follow Kraken Mare coastline').click();
    }
    await p.waitForTimeout(1300);
    const metrics = await p.evaluate(() => {
      cancelAnimationFrame(window.id);
      const gaps = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        draws,
        drawFrames,
        coastDraws,
        ms: performance.now() - start,
        frames: times.length,
        p95: gaps[Math.floor(0.95 * gaps.length)],
        max: gaps.at(-1),
      };
    });
    if (observation === 'cassini') assert.ok(metrics.coastDraws > 5, 'Aerial animation stopped');
    const steps = observation === 'dragonfly' ? ['selkRadar', 'selk', 'titan'] : ['coast', 'kraken', 'polar'];
    for (const next of [...steps, undefined]) {
      if (process.env.BASELINE) await p.locator('dialog.dragonfly-map header button').first().click();
      else await p.keyboard.press('Escape');
      if (next)
        await p.locator('dialog.dragonfly-map[open][data-view="' + next + '"]').waitFor({ timeout: 5000 });
    }
    await p.locator('dialog.dragonfly-map').waitFor({ state: 'detached' });
    await p.evaluate(() => {
      window.draws = 0;
    });
    await p.waitForFunction(() => window.draws > 0, undefined, { timeout: 5000 });
    const restored = await p.evaluate(() => mainCanvas.isConnected && !losses);
    console.log(JSON.stringify({ observation, ...metrics, restored }));
    assert.ok(restored && metrics.frames > 5);
    // Changed scene props and asynchronous textures can invalidate an
    // on-demand frame. Continuous playback of the hidden canvas cannot.
    if (!process.env.BASELINE) assert.ok(metrics.drawFrames < metrics.frames / 2);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
