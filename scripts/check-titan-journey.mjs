import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { journeyVoice } from './journey-voice.mjs';

const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1240, height: 768 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update depth/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(journeyVoice, 'local');
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.scenes = [];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (name) => scenes.map((s) => s.getObjectByName(name)).find((m) => m?.visible);
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = async (name) => {
      await button(name).waitFor();
      if (await p.locator('.journey[data-idle]').count()) await p.mouse.move(37, 44);
      await button(name)[touch ? 'tap' : 'click']();
    };
    const spoken = (text) => p.waitForFunction((t) => readings.at(-1)?.text.includes(t), text);
    const shot = async (id) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/titan-guide-' + touch + '-' + id + '.jpg', quality: 95 });
    };
    try {
      await p.goto('/?scene=kraken&journey=outer-worlds', { waitUntil: 'networkidle' });
      await press('About this stop · Kraken Mare');
      await press('Narrate journey');
      await spoken('light break');
      await press('Start a methane shower');
      await spoken('spreading rings');
      await press('Land beside Dragonfly');
      await p.waitForURL(
        (u) => u.searchParams.get('scene') === 'titan' && u.searchParams.get('journey') === 'outer-worlds',
      );
      if (!touch) await spoken('northern sea');
      await spoken('Ahmakiq');
      const landing = p.url();
      await shot('dunes');
      await press('Follow a grain into Dragonfly');
      await spoken('gold grains');
      await p.waitForFunction(() => !!find('DrACO sample route'));
      await p.waitForTimeout(1200);
      await shot('sample');
      await press('About this stop · Dragonfly on Titan');
      await press('Pause journey');
      await press('Resume journey');
      await spoken('gold grains');
      await press('Launch a scouting flight');
      await spoken('scouting loop');
      await press('Trace the scouting loop');
      await spoken('solid line');
      await p.waitForFunction(
        () => find('Dragonfly LV')?.material.uniforms.scoutTime.value > 7 && !!find('Dragonfly flight path'),
      );
      await shot('flight');
      await press('Clear the scouting loop');
      await spoken('scouting loop');
      await press('Next stop');
      await spoken('water ice');
      await p.waitForFunction(() => !!find('A ring ice'));
      await p.goto(landing, { waitUntil: 'networkidle' });
      await button('Follow a grain into Dragonfly').waitFor();
      assert.equal(await button('Trace the scouting loop').count(), 0);
      assert.deepEqual(errors, []);
      console.log('Outer Worlds from rain through Dragonfly to rings', touch);
    } catch (e) {
      console.log(
        p.url(),
        errors,
        await p.evaluate(() => [
          readings.map((r) => r.text.slice(0, 30)),
          Array.from(document.querySelectorAll('.journey button'), (b) => b.ariaLabel),
        ]),
      );
      await shot('error');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
