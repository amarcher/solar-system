import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { journeyVoice } from './journey-voice.mjs';

const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const native = !!process.env.NATIVE;
  for (const touch of native ? [false] : [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1240, height: 820 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update depth/.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(12000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.clock.setFixedTime(new Date('2026-12-17T01:30:00Z'));
    await p.addInitScript(journeyVoice, native ? 'native' : 'local');
    const shot = async (label) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/footprint-' + touch + '-' + label + '.jpg', quality: 94 });
    };
    const click = (loc) => (touch ? loc.tap() : loc.click());
    const press = (name) => click(p.getByRole('button', { name, exact: true }));
    const bar = p.locator('.journey[data-route="human-footprint"]');
    try {
      const stops = ['perseverance', 'curiosity', 'huygens', 'bennu', 'voyager'];
      const link = (id) => '/?observation=' + id + '&journey=human-footprint';
      await p.goto(touch ? link(stops[0]) : '/', { waitUntil: 'networkidle' });
      if (!touch) {
        await press('Explore scenes');
        await click(p.getByRole('link', { name: 'The Human Footprint journey' }));
      }
      const dots = bar.locator('.journey__dots');
      const start = Date.now();
      for (const [i, id] of stops.entries()) {
        await dots.waitFor();
        await p.waitForURL(
          (url) =>
            url.searchParams.get('observation') === id &&
            url.searchParams.get('journey') === 'human-footprint',
        );
        if (!i) {
          await click(dots);
          await shot('notes');
          await press('Narrate journey');
        }
        for (const n of [2 * i, 2 * i + 1]) {
          if (n % 2)
            await press(
              [
                'Find the wheel tracks',
                'Explore the layers',
                'Compare their sizes',
                'Locate Nightingale',
                'Send a simulated signal',
              ][i],
            );
          await p.waitForFunction((n) => readings.length === n + 1, n);
          console.log(touch, id, p.url(), await p.evaluate(() => readings.at(-1).text.slice(0, 40)));
          if (native) {
            await p.waitForFunction((n) => readings[n]?.ended, n, { timeout: 95000 });
            await p.mouse.move(30, 20);
            await p.mouse.move(60, 40);
            console.log('Elapsed seconds', (Date.now() - start) / 1000);
          }
          await p.waitForTimeout(1150);
          await shot(id + (n % 2 ? '-demo' : ''));
        }
        if (i !== 4) await press('Next stop');
      }
      await press('End journey');
      await bar.waitFor({ state: 'detached' });
      assert.ok(!p.url().includes('journey'));
      for (const id of stops) {
        await p.goto(link(id), { waitUntil: 'networkidle' });
        await dots.waitFor();
        assert.equal(await p.evaluate(() => readings.length), 0);
      }
      await press('Previous stop');
      await p.waitForURL((url) => url.searchParams.get('observation') === 'bennu');
      await click(dots);
      await press('Pause journey');
      await press('Resume journey');
      await dots.waitFor();
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(p.url(), errors, (await p.locator('body').innerText()).slice(0, 280));
      await shot('fail');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
