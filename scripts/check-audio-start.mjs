// Exercise startup races in Chrome with real audio graphs and controlled
// failures of the optional output routing API.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const scenario of ['unsupported', 'throw', 'reject', 'mute', 'exit']) {
    const baseURL = process.argv[2] ?? 'http://localhost:4326';
    const page = await browser.newPage({ baseURL });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
    await page.addInitScript((scenario) => {
      window.contexts = [];
      if (scenario === 'unsupported') delete AudioContext.prototype.setSinkId;
      else if (scenario === 'throw')
        AudioContext.prototype.setSinkId = () => {
          throw new Error('Routing unavailable');
        };
      else
        AudioContext.prototype.setSinkId = () =>
          new Promise((_, reject) => {
            window.fail = () => reject(new Error('Simulated routing rejection'));
          });
      window.AudioContext = class extends AudioContext {
        constructor(...args) {
          super(...args);
          contexts.push(this);
        }
      };
    }, scenario);
    await page.goto('/planets/jupiter/moons/europa?ocean=1');
    const press = (name) => page.getByRole('button', { name, exact: true }).click();
    await press('Enable illustrated ocean sounds');
    const retry = scenario === 'throw' || scenario === 'reject';
    if (scenario !== 'unsupported' && scenario !== 'throw') {
      await page.waitForFunction(() => !!window.fail);
      if (scenario === 'mute') {
        await press('Raise ocean sounds');
        await press('Mute ocean sounds');
      }
      if (scenario === 'exit') {
        await press('Back to Europa');
        await page.waitForFunction(() => !document.querySelector('dialog.ice-view[open]'));
      }
      await page.evaluate(() => window.fail());
    }
    if (scenario === 'unsupported' || retry) {
      await page.waitForFunction(() => contexts.at(-1)?.sinkId === '' && contexts.at(-1).state === 'running');
      await press('Raise ocean sounds');
      await press('Mute ocean sounds');
    }
    await page.waitForFunction(() => contexts.length && contexts.every((ctx) => ctx.state === 'closed'));
    assert.equal(await page.evaluate(() => contexts.length), retry ? 2 : 1);
    assert.deepEqual(errors, []);
    console.log(scenario, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
