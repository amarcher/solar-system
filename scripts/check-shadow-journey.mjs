import { journeyVoice } from './journey-voice.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1140, height: 720 };
    const p = await b.newPage({
      baseURL,
      viewport,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /Shader Error|GL_INVALID|Maximum update depth/.test(m.text()))
        errors.push(m.text().slice(0, 330));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(journeyVoice, 'local');
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (href) => (window.copied = href) },
      }),
    );
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = async (name) => (touch ? button(name).tap() : button(name).click());
    const slider = p.getByRole('slider', { name: 'Eclipse time' });
    const snap = async (name) => {
      await p.waitForTimeout(430);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/route-' + touch + name + '.jpg', quality: 93 });
    };
    const stop = async (name, side) => {
      await button('About this stop · ' + name).waitFor();
      await p.waitForURL((url) => url.searchParams.get('stop') === 'shadow-' + side);
      if (side !== 'tycho') await p.locator('[data-perspective="' + side + '"]').waitFor();
      assert.match(await slider.getAttribute('aria-valuetext'), /Totality.*06:58 UTC/);
      await snap(side);
    };
    try {
      if (touch) await p.goto('/?scene=eclipse&journey=standing-in-shadow');
      else {
        await p.goto('/');
        await press('Explore scenes');
        await p.getByRole('link', { name: 'Standing in the Shadow journey' }).click();
      }
      await stop('A missing crescent', 'earth');
      await press('About this stop · A missing crescent');
      await press('Narrate journey');
      await p.waitForFunction(() => readings.length === 1);
      if (process.env.FULL && !touch) {
        for (const [label, sample, end, side] of [
          ['Watch the Moon turn copper', '05:55', '06:58', 'earth'],
          ['Trace the Moon into shadow', '06:00', '06:58', 'space'],
          ['Watch sunlight return', '08:36', '09:25', 'tycho'],
        ]) {
          await press(label);
          await slider.hover();
          const waitTime = (t) =>
            p.waitForFunction(
              (t) =>
                document
                  .querySelector('[aria-label="Eclipse time"]')
                  ?.getAttribute('aria-valuetext')
                  .includes(t),
              t,
              { timeout: 125000 },
            );
          await waitTime(sample);
          await snap(side + '-during');
          await button('Play').waitFor({ timeout: 125000 });
          await waitTime(end);
          console.log(side, await slider.getAttribute('aria-valuetext'));
          await snap(side + '-after');
          await p.mouse.move(60, 95);
          if (side !== 'tycho') await press('Next stop');
        }
        assert.deepEqual(errors, []);
        await p.close();
        continue;
      }
      await press('Next stop');
      await stop('Two shadows', 'space');
      await p.waitForFunction(() => readings.length === 2 && readings[0].canceled);
      await press('Moon from Earth');
      await press('Resume journey');
      await stop('Two shadows', 'space');
      await press('About this stop · Two shadows');
      await press('Copy chapter link');
      const link = await p.evaluate(() => window.copied);
      assert.equal(link, baseURL + '/?scene=eclipse&stop=shadow-space&journey=standing-in-shadow');
      await press('Pause journey');
      await press('Resume journey');
      await press('Next stop');
      await stop('Sunrise behind Earth', 'tycho');
      await press('Previous stop');
      await stop('Two shadows', 'space');
      await press('Trace the Moon into shadow');
      await p.waitForTimeout(1700);
      assert.match(await slider.getAttribute('aria-valuetext'), /Partial eclipse.*05:3[89]|05:4[01]/);
      await press('Pause');
      const held = await slider.inputValue();
      await press('Next stop');
      assert.equal(await slider.inputValue(), held);
      await press('Play');
      await p.waitForTimeout(2100);
      const minutes = Number(await slider.inputValue()) - Number(held);
      assert.ok(minutes >= 1 && minutes <= 4, 'Retain the slower experiment speed after pausing');
      await press('End journey');
      assert.ok(!new URL(p.url()).searchParams.has('journey'));
      await p.goto(link);
      await stop('Two shadows', 'space');
      assert.deepEqual(errors, []);
      console.log('Eclipse journey passed', touch);
    } catch (e) {
      console.log(
        errors,
        p.url(),
        await p.evaluate(() =>
          Array.from(document.querySelectorAll('button'))
            .filter((el) => el.getClientRects().length)
            .map((el) => el.ariaLabel)
            .slice(-24),
        ),
      );
      throw e;
    }
    await p.close();
  }
} finally {
  await b.close();
}
