import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const origin = new URL(process.argv[2] ?? 'http://localhost:4318').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ' + new URL(origin).hostname,
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1120, height: 760 },
    reducedMotion: 'reduce',
  });
  await context.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  const failures = [];
  context.on('page', (page) =>
    page.on('pageerror', (error) => failures.push([page.url(), error.message, error.stack])),
  );
  const p = await context.newPage();
  await p.goto('/');
  const button = (name) => p.getByRole('button', { name, exact: true });
  await button('Time controls').click();
  await p.getByRole('radio', { name: 'Paused' }).click();
  await p.locator('#time-controls-date').fill('2031-02-03');
  await button('Explore scenes').click();
  const gallery = p.locator('.scene-picker');
  const links = gallery.getByRole('link');
  await links.first().waitFor();
  await gallery.locator('img').evaluateAll((nodes) => Promise.all(nodes.map((n) => n.decode())));
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 700],
    [390, 701],
    [390, 720],
    [390, 721],
    [390, 767],
    [390, 844],
    [560, 320],
    [568, 320],
    [640, 320],
    [620, 521],
    [844, 391],
    [844, 390],
    [760, 521],
    [768, 1024],
    [1120, 760],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(120);
    const metrics = await gallery.evaluate((el) => ({
      scroll: el.scrollHeight - el.clientHeight,
      crop: el.scrollWidth - el.clientWidth,
      minimum: Math.min(...[...el.querySelectorAll('a, button')].map(n => Math.min(n.clientWidth, n.clientHeight))),
      overlap: [...el.querySelectorAll('a span')].filter(n => {
        const box = n.getBoundingClientRect();
        const tile = n.closest('a').getBoundingClientRect();
        return box.left < tile.left - 1 || box.top < tile.top - 1 ||
          box.right > tile.right + 1 || box.bottom > tile.bottom + 1;
      }).map(n => n.innerText),
      clipped: [...el.querySelectorAll('span')]
        .filter((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)
        .map((n) => n.innerText),
    }));
    console.log(width, height, metrics);
    assert.ok(metrics.minimum >= 44 && !metrics.overlap.length);
    assert.ok(metrics.scroll < 2 && metrics.crop < 2 && !metrics.clipped.length);
  }
  const paths = await links.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
  assert.equal(new Set(paths).size, 29);
  assert.ok(paths.some((path) => path.startsWith('/#moon-lab=2031-02-03T')));
  const popup = context.waitForEvent('page');
  await gallery.getByRole('link', { name: /Moon phases/ }).click({ button: 'middle' });
  const moon = await popup;
  await moon.locator('dialog.lunar').waitFor();
  assert.ok(moon.url().includes('#moon-lab=2031-02-03T'));
  assert.ok(await gallery.isVisible());
  await moon.close();
  for (const href of paths.filter((path) => !path.includes('#moon-lab'))) {
    const dest = await context.newPage();
    await dest.goto(href);
    const params = new URL(dest.url()).searchParams;
    const scene = params.get('scene');
    const journey = params.get('journey');
    if (journey)
      await dest.locator('.journey[data-route="' + journey + '"][data-scene]').waitFor({state: 'attached', timeout: 15000});
    else if (params.has('pale')) await dest.getByRole('dialog', { name: 'A Pale Blue Dot' }).waitFor();
    else if (params.has('rings')) await dest.locator('dialog.ice-view[open]').waitFor();
    else if (params.get('shot') === 'night') await dest.getByRole('button', { name: 'Explore scenes at Earth' }).waitFor();
    else if (scene)
      await dest
        .locator(scene === 'eclipse' ? '.tycho-eclipse' : '.pilot')
        .waitFor({ state: 'attached', timeout: 13000 });
    else if (params.get('observation') === 'voyager') await dest.getByRole('dialog', { name: 'Voyager 1 light-day' }).waitFor();
    else if (params.get('observation') === 'bennu') await dest.locator('dialog.bennu footer').waitFor();
    else await dest.locator('dialog.atlas footer').waitFor();
    console.log('New page', href);
    await dest.close();
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
