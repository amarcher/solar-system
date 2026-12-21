// Run separately against the base and candidate production builds.
// A fresh browser per sample avoids measuring an already-open audio device.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const origin = process.argv[2] ?? 'http://localhost:4326';
for (let i = 0; i < Number(process.argv[3] ?? 5); i++) {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, serviceWorkers: 'block' });
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    await page.addInitScript(() => {
      const connect = GainNode.prototype.connect;
      GainNode.prototype.connect = function (target, ...args) {
        if (target === this.context.destination) {
          const meter = this.context.createAnalyser();
          connect.call(this, meter);
          window.meter = meter;
        }
        return connect.call(this, target, ...args);
      };
    });
    await page.goto(origin + '/planets/jupiter/moons/europa?ocean=1', { waitUntil: 'networkidle' });
    const speaker = page.getByRole('button', { name: 'Enable illustrated ocean sounds' });
    await speaker.waitFor({ timeout: 8000 });
    await page.evaluate(() => {
      window.framesAt = [];
      window.clickAt = 0;
      const data = new Float32Array(2048);
      document.addEventListener('click', () => (window.clickAt = performance.now()), {
        capture: true,
        once: true,
      });
      function frame() {
        const now = performance.now();
        framesAt.push(now);
        if (window.meter && !window.signalAt) {
          const ctx = meter.context;
          if (ctx.state === 'running' && (ctx.sinkId ?? '') === '') {
            meter.getFloatTimeDomainData(data);
            if (data.some((x) => Math.abs(x) > 0.001)) window.signalAt = now;
          }
        }
        requestAnimationFrame(frame);
      }
      frame();
    });
    await page.waitForTimeout(900);
    await speaker.click();
    await page.waitForTimeout(1300);
    const result = await page.evaluate(() => {
      const gaps = framesAt
        .slice(1)
        .flatMap((n, i) => (n >= clickAt && framesAt[i] <= clickAt + 1000 ? [n - framesAt[i]] : []));
      return {
        maxGapMs: +Math.max(...gaps).toFixed(1),
        signalMs: Math.round(window.signalAt - clickAt),
        frames: gaps.length,
      };
    });
    assert.ok(result.signalMs > 0 && result.frames > 1);
    console.log(JSON.stringify(result));
  } finally {
    await browser.close();
  }
}
