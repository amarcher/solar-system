import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 700 },
      hasTouch: touch,
    });
    const errors = [];
    const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
    await p.route('**/*', (route) =>
      new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort(),
    );
    p.on('pageerror', (e) => errors.push(e.stack || e.message));
    p.setDefaultTimeout(5000);
    const field = p.getByRole('textbox', { name: 'Command' });
    const ask = async (message) => {
      await field.fill(message);
      await field.press('Enter');
    };
    const preview = (name) => p.getByRole('button', { name, exact: true });
    for (const [start, end, choice] of [
      ['kraken', 'titan', 'Land beside Dragonfly'],
      ['resonance', 'tide-lineup', 'Compare tides'],
    ]) {
      await p.goto(new URL('/?scene=' + start, base).href);
      await p.waitForLoadState('networkidle');
      await p.keyboard.press('v');
      await ask('What should I see next?');
      if (start === 'kraken') {
        await preview('Cassini radar').waitFor();
        await ask('Something else?');
      }
      await preview(choice).waitFor();
      assert.equal(new URL(p.url()).searchParams.get('scene'), start);
      if (touch) await preview(choice).tap();
      else await ask('Yes please');
      await field.waitFor({ state: 'hidden' });
      await p.waitForURL((url) => url.searchParams.get('scene') === end);
      if (!(await preview('Back').isVisible())) await p.mouse.click(65, 95);
      await preview('Back').click();
      await p.waitForURL((url) => url.searchParams.get('scene') === start);
      console.log({ touch, start, end });
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
