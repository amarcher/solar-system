import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] ?? 'http://localhost:4318');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1150, height: 760 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
    const press = (name) => {
      const item = typeof name === 'string' ? button(name) : page.getByRole('link', { name });
      return touch ? item.tap() : item.click();
    };
    const picker = async () => {
      if (await button('Open menu').isVisible()) await press('Open menu');
      await press('Explore scenes');
      await page
        .locator('.scene-picker img')
        .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
    };
    const requests = [];
    page.on('request', (r) => requests.push(new URL(r.url()).pathname));
    await page.goto(base.href);
    await page.locator('.app__toolbar').waitFor();
    const canvas = await page.locator('canvas').first().elementHandle();
    assert.ok(
      !requests.some((path) => path.endsWith('/galactic-center.webp') || path.endsWith('/orion.webp')),
    );
    if (touch) {
      await page.setViewportSize({ width: 844, height: 390 });
      await picker();
      assert.ok(await page.locator('.scene-picker').evaluate((el) => el.scrollHeight <= el.clientHeight));
      await press('Close scenes');
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await picker();
    await page.waitForTimeout(250);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/scenes-' + touch + '.jpg' });
    const gallery = page.locator('.scene-picker');
    assert.equal(await gallery.locator('.scene-picker__shot').count(), 20);
    assert.equal(await gallery.locator('.scene-picker__journey').count(), 9);
    assert.ok(
      !requests.some((path) => path.endsWith('galactic_center_2k.jpg') || path.endsWith('heic0601a.jpg')),
    );
    assert.ok(await gallery.evaluate(el=>el.scrollHeight<=el.clientHeight && el.scrollWidth<=el.clientWidth &&
      [...el.querySelectorAll('.scene-picker__shot span')].every(s=>s.scrollWidth<=s.clientWidth+1 && s.scrollHeight<=s.clientHeight+1)));
    const hrefs = await gallery
      .getByRole('link')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
    assert.equal(new Set(hrefs).size, 29);
    assert.ok(hrefs.includes('/planets/mercury?dawn=1&journey=impossible-worlds'));
    assert.ok(hrefs.includes('/?observation=perseverance&journey=human-footprint'));
    assert.ok(hrefs.includes('/planets/neptune?stop=home-neptune&journey=long-way-home'));
    assert.ok(hrefs.includes('/planets/earth?pale=1'));
    assert.ok(hrefs.includes('/?scene=eclipse&journey=standing-in-shadow'));
    assert.ok(hrefs.includes('/planets/earth?shot=night'));
    assert.deepEqual(await gallery.locator('.scene-picker__shot').evaluateAll(nodes=>nodes.slice(0,3).map(n=>n.dataset.sceneId)),['earth-night','kraken','io-plains']);
    assert.ok(hrefs.includes('/planets/saturn?rings=1'));
    assert.ok(hrefs.includes('/?scene=io-flex&section=io'));
    assert.ok(hrefs.some((url) => url.startsWith('/#moon-lab=')));
    await page.keyboard.press('Escape');
    await page.locator('.scene-picker').waitFor({ state: 'hidden' });
    await picker();
    assert.ok(hrefs.includes('/?observation=bennu'));
    await press(/A Pale Blue Dot journey/);
    await page.getByRole('dialog', { name: 'A Pale Blue Dot' }).waitFor();
    await press('Back to Earth');
    await page.goBack();
    await page.waitForURL(base.href);
    await picker();
    await press(/City lights/);
    await page.waitForURL('**/planets/earth?shot=night');
    await button('Explore scenes at Earth').waitFor();
    await page.goBack();
    await page.waitForURL(base.href);
    assert.ok(await canvas.evaluate(el=>el.isConnected));
    await picker();
    await press(/Fly into the rings/);
    await page.locator('dialog.ice-view[open]').waitFor();
    await press('Back to Saturn');
    await page.locator('dialog.ice-view').waitFor({state:'detached'});
    await page.goBack();
    await page.waitForURL(base.href);
    assert.ok(await canvas.evaluate(el=>el.isConnected));
    await picker();
    await press(/Look inside Io/);
    await page.locator('.pilot').waitFor({state:'attached'});
    await page.waitForURL('**/*section=io');
    await page.goBack();
    await page.locator('.pilot').waitFor({state:'detached'});
    await picker();
    await press(/Explore Bennu/);
    await page.locator('dialog.bennu').waitFor();
    await press('Back to report');
    await press('Close news');
    await picker();
    for (const [name, id, telescope] of [
      [/Galactic center/, 'galactic-center', 'roman'],
      [/Orion Nebula/, 'orion', 'hubble'],
    ]) {
      const expected = '/?atlas=' + id + '&image=' + telescope;
      assert.equal(await gallery.getByRole('link', { name }).getAttribute('href'), expected);
      await press(name);
      const footer = page.locator('dialog.atlas footer');
      await footer.waitFor();
      assert.equal(page.url(), new URL(expected, base).href);
      await page.goBack();
      await page.locator('dialog.atlas').waitFor({ state: 'detached' });
      assert.equal(page.url(), base.href);
      await page.goForward();
      await footer.waitFor();
      await press('Back');
      await footer.waitFor({ state: 'detached' });
      await press('Back');
      await page.locator('dialog.atlas').waitFor({ state: 'detached' });
      assert.equal(page.url(), base.href);
      assert.ok(await canvas.evaluate((el) => el.isConnected));
      await picker();
    }
    for (const [name, id] of [
      [/Volcanic plains/, 'io-plains'],
      [/Grooved ice/, 'ganymede-grooves'],
      [/Impact basin/, 'callisto-basin'],
      [/Io’s volcanoes/, 'io-heat'],
      [/Io crosses Jupiter/, 'io-transit'],
      [/Io eclipses the Sun/, 'europa-eclipse'],
    ]) {
      await press(name);
      await page.locator('.pilot').waitFor({ state: 'attached' });
      assert.equal(new URL(page.url()).searchParams.get('scene'), id);
      if (['io-plains','ganymede-grooves','callisto-basin'].includes(id)) {
        await page.waitForTimeout(1900);
        const reveal = () => {
          const y = page.viewportSize().height - 48;
          return touch ? page.touchscreen.tap(25, y) : page.mouse.click(25, y);
        };
        await reveal();
        const control=touch?'Fly':'Hover';
        await button(control).waitFor();
        await press(control);
        const next = button(touch ? 'Hover' : 'Fly');
        if (!(await next.isVisible())) await reveal();
        await next.waitFor();
        assert.ok(await canvas.evaluate(el=>el.isConnected));
      }
      await page.goBack();
      await page.locator('.pilot').waitFor({ state: 'detached' });
      await picker();
    }
    console.log('Gallery links, atlas history and Io entries passed', touch);
    await press(/Fly over Kraken Mare/);
    const pilot = page.locator('.pilot');
    await pilot.waitFor({ state: 'attached' });
    await page.waitForTimeout(1800);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/mare-' + touch + '.jpg' });
    const tapSky = async () => {
      if (touch) await page.touchscreen.tap(110, 175);
      else await page.mouse.click(110, 175);
    };
    await tapSky();
    await button(touch ? 'Fly' : 'Hover').waitFor();
    await button('Titan dunes').waitFor();
    await press('Back');
    await pilot.waitFor({ state: 'detached' });
    assert.equal(page.url(), base.href);
    await page.goForward();
    await pilot.waitFor({ state: 'attached' });
    await page.goBack();
    await pilot.waitFor({ state: 'detached' });
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    await picker();
    await press(/Moons in resonance/);
    await pilot.waitFor({ state: 'attached' });
    await page.waitForTimeout(1400);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/jovian-' + touch + '.jpg' });
    await page.keyboard.press('Escape');
    await pilot.waitFor({ state: 'detached' });
    await picker();
    await press(/Land beside Dragonfly/);
    await pilot.waitFor({ state: 'attached' });
    await page.waitForTimeout(500);
    await tapSky();
    await button('Kraken Mare').waitFor();
    await press('Back');
    await pilot.waitFor({ state: 'detached' });
    await picker();
    await press(/Jupiter over the ice/);
    await pilot.waitFor({ state: 'attached' });
    assert.equal(new URL(page.url()).searchParams.get('scene'), 'europa');
    await page.waitForTimeout(2700);
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/europa-' + touch + '.jpg' });
    const { width, height } = page.viewportSize();
    const point = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await point(width * 0.5, height * 0.35);
    await button('View from Jupiter’s cloud tops').waitFor();
    await press('Back');
    await page.waitForTimeout(1800);
    const dock = async () => {
      if (!(await button('More').isVisible())) await point(width * 0.5, height * 0.89);
    };
    await dock();
    await press('Fly');
    await page.waitForTimeout(1800);
    await dock();
    await press('Hover');
    await dock();
    await press('More');
    await press('Orbital resonance');
    await button('Compare circular orbits').waitFor();
    await press('Back');
    await page.waitForTimeout(1850);
    await dock();
    await press('Back');
    await pilot.waitFor({ state: 'detached' });
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    await picker();
    await press(/Moon phases/);
    await page.locator('dialog.lunar').waitFor();
    await press('Close Moon phases');
    await page.locator('dialog.lunar').waitFor({ state: 'detached' });
    assert.equal(page.url(), base.href);
    await page.goto(new URL('?scene=kraken', base).href);
    await pilot.waitFor({ state: 'attached' });
    await page.waitForTimeout(750);
    await tapSky();
    await button('Titan dunes').waitFor();
    await press('Back');
    await pilot.waitFor({ state: 'detached' });
    assert.equal(page.url(), base.href);
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch, reduced motion' : 'Mouse', 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
