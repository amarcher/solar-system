// Compare the actual output spectrum with the rendered portraits, on the live clock.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL: process.env.BASE_URL || 'http://localhost:4326',
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 540 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(8000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(process.env.BASE_URL || 'http://localhost:4326').origin
        ? r.continue()
        : r.abort(),
    );
    p.on('pageerror', console.error);
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = () => {
            if (s.getObjectByName('Tide portrait io')) window.portraits = s;
          };
      });
      const connect = GainNode.prototype.connect;
      GainNode.prototype.connect = function (dest, ...args) {
        if (dest === this.context.destination) {
          window.ear = this.context.createAnalyser();
          ear.fftSize = 8192;
          ear.smoothingTimeConstant = 0;
          connect.call(this, ear);
          window.read = () => {
            const data = new Float32Array(ear.frequencyBinCount);
            ear.getFloatFrequencyData(data);
            return [490, 294, 196].map((hz, i) => [
              portraits.getObjectByName('Tide portrait ' + ['io', 'europa', 'ganymede'][i]).scale.x,
              data[Math.round((hz * ear.fftSize) / ear.context.sampleRate)],
            ]);
          };
        }
        return connect.call(this, dest, ...args);
      };
    });
    await p.goto('/?scene=tide-lineup');
    await p.waitForFunction(() => window.portraits);
    const tap = () => (touch ? p.touchscreen.tap(22, 30) : p.mouse.click(22, 30));
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (!(await b.isVisible())) await tap();
      if (touch) await b.tap();
      else await b.click();
    };
    await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => !!window.ear), false);
    await press('More');
    await press('Enable illustrated tide sounds');
    await press('Close');
    await p.waitForFunction(() => window.ear?.context.state === 'running');
    const sample = async () => p.evaluate(() => read());
    const silence = async () => {
      await p.waitForTimeout(650);
      const v = await sample();
      console.log('paused', v);
      assert(v.every(([, db]) => db < -90));
    };
    if (touch) {
      await silence();
      await press('Resume');
      await p.waitForTimeout(800);
      assert((await sample()).every(([, db]) => db > -75));
    } else {
      await p.waitForTimeout(900);
      const rows = await p.evaluate(async () => {
        const rows = [];
        for (let i = 0; i < 165; i++) {
          rows.push(read());
          await new Promise((r) => setTimeout(r, 200));
        }
        return rows;
      });
      for (let i = 0; i < 3; i++) {
        const voice = rows.map((r) => r[i]);
        const db = voice.map((x) => x[1]);
        const lo = Math.min(...db),
          hi = Math.max(...db);
        const expected = voice.map(
          ([x]) => 20 * Math.log10(0.012 + 0.18 * (((x - 1) / [0.19, 0.115, 0.045][i] - 0.1) / 0.9) ** 2),
        );
        const error = db
          .slice(1)
          .map((v, j) => Math.abs(v - hi - expected[j] + Math.max(...expected)))
          .sort((a, b) => a - b);
        console.log(i, { lo, hi, p95: error[Math.floor(0.95 * error.length)] });
        assert(hi - lo > 19 && error[Math.floor(0.95 * error.length)] < 2);
      }
      await press('Pause');
      await silence();
      await press('Resume');
    }
    await press('Compare circular orbits');
    await p.waitForTimeout(1100);
    const a = await sample();
    await p.waitForTimeout(1200);
    const b = await sample();
    console.log('steady', a, b);
    assert(a.every(([x, db], i) => db > -75 && Math.abs(db - b[i][1]) < 0.25 && x === b[i][0]));
    await press('More');
    await press('Raise tide sounds');
    await p.waitForTimeout(800);
    assert((await sample()).every(([, db], i) => db - a[i][1] > 5));
    await press('Mute tide sounds');
    await p.waitForFunction(() => ear.context.state === 'closed');
    await p.close();
  }
} finally {
  await browser.close();
}
