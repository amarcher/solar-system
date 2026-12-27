import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { delayPlanet, observePlanets } from './hold-planet-map.mjs';

const baseURL = new URL(process.env.BASE_URL || 'http://localhost:4318').origin;
const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const id of ['earth', 'mars', 'mercury', 'venus', 'jupiter', 'saturn', 'uranus', 'neptune']) {
    const page = await browser.newPage({
      baseURL, viewport: {width: 960, height: 600}, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', m => {
      if (m.type() === 'error' && /shader|webgl|three\./i.test(m.text())) errors.push(m.text());
    });
    await page.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    await page.addInitScript(observePlanets);
    const check = await delayPlanet(page, id);
    await page.goto('/planets/' + id, {waitUntil: 'domcontentloaded'});
    await check(async () => {
      await page.mouse.move(480, 300);
      await page.mouse.wheel(0, -360);
      await page.waitForTimeout(900);
      if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/' + id + '.png'});
    });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
