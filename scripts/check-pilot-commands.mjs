// Drive both local input paths through the on-screen form. Dictation uses a
// synthetic transcript so no microphone or paid voice session is required.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          this.onresult({ results: [[{ transcript: window.words }]] });
          this.onend();
        }
        abort() {}
      };
    });
    page.setDefaultTimeout(7500);
    await page.goto('/?scene=kraken');
    await page.locator('.pilot').waitFor({ state: 'attached' });
    const canvas = await page.locator('[data-solar-canvas] canvas').elementHandle();
    const field = page.getByRole('textbox', { name: 'Command' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    async function say(text, stays = false) {
      if (!(await field.isVisible())) {
        await page.evaluate(() => document.activeElement?.blur());
        await page.keyboard.press('v');
      }
      await field.waitFor();
      if (touch) {
        await page.evaluate((t) => {
          window.words = t;
        }, text);
        await button('Listen once').tap();
      } else {
        await field.fill(text);
        await field.press('Enter');
      }
      if (stays) assert.ok(await field.isVisible(), text);
      else await field.waitFor({ state: 'hidden' });
    }
    for (const text of [
      'Tell me about Titan’s dunes',
      'Never show me Jupiter’s tides',
      'What if we visited Kraken Mare?',
      'Don’t show me the news',
      'Show me Europa then land on Titan',
    ])
      await say(text, true);
    await say('Land here', true);
    await page.getByText(/sea has no landing pad/).waitFor();
    await say('Show me Earth in infrared');
    await page.getByRole('slider', { name: 'Compare infrared views of Earth' }).waitFor();
    await button('Back to story').click();
    await button('Close news').click();
    await say('Find the Orion Nebula');
    await page.locator('dialog.atlas').waitFor();
    await button('Back').click();
    await say('Freeze there');
    await page.keyboard.press('m');
    await button('Resume').waitFor();
    await say('Show me Io and Europa lining up');
    await page.waitForURL('**/?scene=resonance');
    await page.waitForTimeout(5500);
    await page.keyboard.press('m');
    await button('Replay alignment').waitFor();
    await button('Back').click();
    await page.waitForURL('**/?scene=kraken');
    await page.evaluate(()=>document.activeElement?.blur());
    await page.keyboard.press('m');
    await button('Resume').waitFor();
    await say('Resume the scene');
    await say('Stella, can we watch a lunar eclipse from Tycho crater?');
    const range = page.getByRole('slider', { name: 'Eclipse time' });
    await range.waitFor();
    await say('Show me Jupiter from Europa');
    await page.waitForURL('**/?scene=europa');
    await page.locator('.pilot').waitFor({ state: 'attached' });
    await say('Show me the resonance of Io and Europa');
    await say('Can we compare circular orbits?');
    await say('Show me Io and Europa lining up');
    await page.waitForTimeout(6200);
    await page.keyboard.press('m');
    await button('Replay alignment').waitFor();
    await say('Can you show me Mars?');
    await page.locator('.pilot-panel strong').filter({ hasText: 'Mars' }).waitFor();
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    assert.deepEqual(errors, []);
    console.log(touch ? 'Dictated' : 'Typed', 'commands passed');
    await page.close();
  }
} finally {
  await browser.close();
}
