// Count actual WebGL work inside one animation frame. Timer queries are
// optional and asynchronous. Never stall the GPU for readback.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4331';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({
    baseURL, viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1.5, serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => new URL(r.request().url()).origin === new URL(baseURL).origin
    ? r.continue() : r.abort());
  await page.addInitScript(() => {
    localStorage.setItem('graphics-quality', 'detailed');
    window.ms = 0;
    performance.now = () => ms;
  });
  for (const [site, url] of [
    ['flight', '/planets/saturn?pilot=1&moon=titan&shot=kraken&fly=1&look=photo'],
    ['dunes', '/?scene=titan'],
  ]) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.locator('[data-solar-canvas] > [data-titan-entry]').waitFor({ state: 'detached' });
    const result = await page.evaluate(async () => {
      const canvas = document.querySelector('[data-solar-canvas] canvas');
      const gl = canvas.getContext('webgl2');
      const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const pending = [];
      const times = [];
      const draws = [];
      let count = 0, blits = 0;
      const keys = ['drawArrays', 'drawElements', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer'];
      for (const key of keys) {
        const fn = gl[key];
        gl[key] = function (...args) {
          if (key === 'blitFramebuffer') blits++;
          else count++;
          return fn.apply(this, args);
        };
      }
      const frame = () => new Promise(resolve => {
        ms += 1000 / 30;
        requestAnimationFrame(resolve);
      });
      for (let i = 0; i < 60; i++) await frame();
      const poll = () => {
        if (!timer) return;
        const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
        while (pending.length && (disjoint || gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE))) {
          const query = pending.shift();
          if (!disjoint) times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(query);
        }
      };
      // Start at the first GL clear, end after the final draw in the same
      // callback cycle. A query spanning two rAFs would include idle time.
      const clear = gl.clear;
      let query;
      gl.clear = function (...args) {
        if (timer && !query) {
          query = gl.createQuery();
          gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        }
        return clear.apply(this, args);
      };
      for (let i = 0; i < 120; i++) {
        count = blits = 0;
        await frame();
        if (query) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          pending.push(query);
          query = undefined;
        }
        draws.push([count, blits]);
        poll();
      }
      delete gl.clear;
      for (const key of keys) delete gl[key];
      for (let i = 0; i < 12 && pending.length; i++) {
        await frame();
        poll();
      }
      times.sort((a, b) => a - b);
      return {
        size: [canvas.width, canvas.height],
        frames: draws.length,
        min: Math.min(...draws.map(d => d[0])), max: Math.max(...draws.map(d => d[0])),
        blits: Math.max(...draws.map(d => d[1])), samples: times.length,
        medianMs: times[Math.floor(times.length * .5)], p95Ms: times[Math.floor(times.length * .95)],
      };
    });
    console.log(site, JSON.stringify(result));
    assert.ok(result.min >= 2, 'Missing landscape');
    if (!process.env.BASELINE) {
      assert.equal(result.blits, 0, 'Hidden multisample resolve');
      assert.ok(result.max < 10, 'Hidden orbit effects');
    }
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}
