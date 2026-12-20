import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { journeyVoice } from './journey-voice.mjs';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const mode of process.env.NATIVE ? ['native'] : ['local', 'touch', 'remote']) {
    const touch = mode === 'touch';
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1160, height: 768 },
    });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(journeyVoice, mode);
    const press = async (name) => {
      if (await p.locator('.journey[data-idle]').count()) await p.mouse.move(137, 270);
      const b = p.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    const read = async (n, part) => {
      await p.waitForFunction((n) => readings[n - 1]?.starts === 1, n);
      const all = await p.evaluate(() => readings);
      assert.equal(all.length, n);
      assert.ok(all.every((r) => r.local));
      assert.ok(all[n - 1].text.includes(part), all[n - 1].text);
      assert.ok(all.slice(0, -1).every((r) => r.canceled || r.ended));
      console.log(mode, n, part, all[n - 1].voice);
    };
    try {
      await p.goto('/?scene=kraken&journey=outer-worlds');
      const notes = 'About this stop · Kraken Mare';
      await press(notes);
      await p.waitForTimeout(480);
      assert.equal(await p.evaluate(() => readings.length), 0);
      if (mode === 'remote') {
        assert.equal(await p.getByRole('button', { name: 'Narrate journey' }).count(), 0);
        assert.ok(await p.locator('.journey__caption').isVisible());
        continue;
      }
      await press('Narrate journey');
      await read(1, 'light break');
      await p.locator('.journey__dots svg[data-here]').waitFor();
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/narrate-' + mode + '.jpg', quality: 95 });
      assert.equal(await p.locator('.journey__caption').count(), 0);
      if (mode === 'native') {
        await p.waitForFunction(() => readings[0].ended, null, { timeout: 24000 });
        await p.mouse.move(205, 291);
        await press('Next stop');
        await read(2, 'water ice');
        await press('End journey');
        await p.waitForFunction(() => readings[1].canceled);
        continue;
      }
      await press('Start a methane shower');
      await read(2, 'spreading rings');
      await press(notes);
      await press('Pause journey');
      await p.waitForFunction(() => readings[1].canceled);
      await press('Resume journey');
      await read(3, 'spreading rings');
      await press('Next stop');
      await read(4, 'water ice');
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/narrate-rings-' + mode + '.jpg', quality: 95 });
      await press('Explore Pan’s wakes');
      await read(5, 'Ride alongside Pan');
      await press('Compare the wakes without Pan');
      await read(6, 'ripples disappear');
      await press('Bring back the wakes');
      await read(7, 'Ride alongside Pan');
      await press('Next stop');
      await read(8, 'Ganymede');
      await press('Next stop');
      await read(9, 'outlines');
      await press('Next stop');
      await read(10, 'ridges');
      await press('About this stop · A hidden ocean');
      await press('Stop journey narration');
      await p.waitForFunction(() => readings[9].canceled);
      assert.equal(await p.locator('.journey__dots svg[data-here]').count(), 0);
      await press('Previous stop');
      await p.waitForTimeout(800);
      assert.equal(await p.evaluate(() => readings.length), 10);
      if (!touch) {
        const notes = p.getByRole('button', { name: 'About this stop · A tide in solid rock' });
        if ((await notes.getAttribute('aria-expanded')) !== 'true') await notes.click();
        await press('Narrate journey');
        await read(11, 'outlines');
        await p.evaluate(() => {
          Object.defineProperty(document, 'hidden', { value:true, configurable:true });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await p.waitForFunction(() => readings[10].canceled);
        await p.evaluate(() => {
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await p.waitForTimeout(400);
        assert.equal(await p.evaluate(() => readings.length), 11);
        assert.equal(await p.locator('.journey__dots svg[data-here]').count(), 0);
      }
      await press('End journey');
      assert.deepEqual(errors, []);
    } catch (error) {
      console.log(
        errors,
        await p.evaluate(() => [
          location.search,
          readings.map((r) => [r.text.slice(0, 12), r.voice, r.starts, r.canceled, r.error]),
        ]),
      );
      throw error;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
