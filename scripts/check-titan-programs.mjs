// Compare production builds on one machine. Count real GL submissions and
// measure JS stalls in animation callbacks, not GPU or presentation time.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const current = process.env.BASE_URL || 'http://localhost:4331';
const builds = process.env.BEFORE_URL ? [process.env.BEFORE_URL, current] : [current];
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (let run = 0; run < Number(process.env.RUNS || 1); run++) {
    for (const scene of ['kraken', 'titan']) {
      for (const baseURL of run % 2 ? [...builds].reverse() : builds) {
        const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', m => {
          if (/shader error|GL_INVALID|context lost/i.test(m.text())) errors.push(m.text());
        });
        await page.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
        await page.addInitScript(() => {
          const stats = window.programs = { links: 0, batch: 0, waitMs: 0, longestMs: 0 };
          const proto = WebGL2RenderingContext.prototype;
          const { linkProgram, getProgramInfoLog } = proto;
          let consecutive = 0;
          proto.linkProgram = function (program) {
            stats.links++;
            stats.batch = Math.max(stats.batch, ++consecutive);
            return linkProgram.call(this, program);
          };
          proto.getProgramInfoLog = function (program) {
            consecutive = 0;
            const start = performance.now();
            const result = getProgramInfoLog.call(this, program);
            stats.waitMs += performance.now() - start;
            return result;
          };
          const raf = window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = callback => raf(time => {
            const start = performance.now();
            callback(time);
            stats.longestMs = Math.max(stats.longestMs, performance.now() - start);
          });
        });
        await page.goto('/?scene=' + scene, { waitUntil: 'networkidle' });
        await page.locator('[data-solar-canvas] canvas').first().waitFor();
        await page.locator('[data-solar-canvas] > [data-titan-entry]').waitFor({ state: 'detached', timeout: 12000 });
        await page.waitForTimeout(500);
        const stats = await page.evaluate(() => window.programs);
        console.log(JSON.stringify({ run, scene, baseURL, ...stats }));
        assert.deepEqual(errors, []);
        if (baseURL === current) assert.ok(stats.batch >= 5, 'sky, bed and site programs should link together');
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
