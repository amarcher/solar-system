// Read the live preview feed, exercise the reader and a real destination,
// then force an outage to check recovery. No external links are opened.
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
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 740 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    let offline = false, requests = 0;
    await p.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== base.origin) return r.abort();
      if (url.pathname === '/api/astronomy-news') requests++;
      if (offline && url.pathname === '/api/astronomy-news') return r.fulfill({ status: 503, json: [] });
      return r.continue();
    });
    p.setDefaultTimeout(12000);
    await p.goto(touch ? '/?scene=kraken' : '/');
    const reader = p.getByRole('dialog', { name: 'NASA news' });
    const press = async (name) => {
      const button = p.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    async function open() {
      if (touch) {
        await p.locator('.pilot').waitFor({ state: 'attached' });
        await p.keyboard.press('v');
        const input = p.getByRole('textbox', { name: 'Command' });
        await input.fill('Space news');
        await input.press('Enter');
      } else {
        await press('Explore scenes');
        await press('NASA news');
      }
      await reader.waitFor();
    }
    const response = p.waitForResponse((r) => r.url().endsWith('/api/astronomy-news'));
    await open();
    const items = await (await response).json();
    assert.ok(items.length, 'No live reports available');
    const anchor = reader.getByRole('link');
    const canvas = await p.locator('canvas').first().elementHandle();
    const cdp = await p.context().newCDPSession(p);
    const swipe = async (el, distance) => {
      await el.scrollIntoViewIfNeeded();
      const box = await el.boundingBox();
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      if (touch) {
        const finger = (type, dx) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: dx === undefined ? [] : [{ x: x + dx, y }],
        });
        await finger('touchStart', 0);
        for (let i = 1; i <= 8; i++) await finger('touchMove', distance * i / 8);
        await finger('touchEnd');
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + distance, y, { steps: 8 });
        await p.mouse.up();
      }
      await p.waitForTimeout(250);
      assert.equal(p.context().pages().length, 1, 'drag opened a source link');
    };
    if (items.length > 1) {
      await press('Browse headlines');
      const choices = reader.locator('.news-reader__headlines button');
      await choices.first().waitFor();
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/headlines-'+touch+'.jpg',quality:95});
      if (items.length > 3) {
        await swipe(choices.first(), -100);
        assert.ok((await choices.first().innerText()).includes(items[3].title));
        await press('Previous headlines');
      }
      if (touch) await choices.first().tap();
      else await choices.first().click();
      assert.equal(await anchor.getAttribute('href'),items[0].link);
      assert.equal(requests,1);
      await swipe(anchor, 100);
      assert.equal(await anchor.getAttribute('href'), items.at(-1).link);
      await swipe(anchor, -100);
      assert.equal(await anchor.getAttribute('href'), items[0].link);
    }
    let visit,
      mapped = 0;
    for (const item of items) {
      assert.equal(await anchor.getAttribute('href'), item.link);
      assert.equal(await reader.locator('time').getAttribute('datetime'), item.published);
      if (item.excerpt) assert.equal(await reader.locator('p').innerText(), item.excerpt);
      if (item.link.endsWith('stars-dance-and-sing-with-gaia/')) {
        await press('Explore Gaia star motion');
        await p.getByRole('slider',{name:'Months since 2014'}).fill('24');
        await press('Parallax only');
        await press('Follow one star');
        await press('Back to the story');
        assert.equal(await anchor.getAttribute('href'),item.link);
        assert.equal(requests,1);
      }
      if (item.link.endsWith('solstice-a-year-of-california-sunsets/')) {
        await press('A year of sunsets');
        const month=p.getByRole('slider',{name:'Month'});
        await month.fill('6');
        await p.getByText(/29.3° north/).waitFor();
        await month.fill('0');
        await p.getByText(/28.0° south/).waitFor();
        await press('Back to the story');
        assert.equal(await anchor.getAttribute('href'),item.link);
        assert.equal(requests,1);
      }
      if (item.link.endsWith('first-images-from-nancy-grace-roman-space-telescope/')) {
        await press('Explore Milky Way core');
        await p.locator('dialog.atlas footer').waitFor();
        await press('Back');
        assert.equal(await anchor.getAttribute('href'),item.link);
        assert.equal(await reader.locator('time').getAttribute('datetime'),item.published);
        console.log('Restored live Roman first images report');
      }
      if (item.link.endsWith('masks-glare-of-nearby-star-beta-carinae/')) {
        await press('Play Roman coronagraph sequence');
        await p.waitForFunction(()=>document.querySelector('.roman-clip video')?.currentTime>.25);
        await press('Back to story');
        assert.equal(await anchor.getAttribute('href'),item.link);
      }
      // Only these two models have both a hover movie and a Back to report action.
      const model = reader.getByRole('button', {name: /^(Explore Bennu in 3D|Send a signal to Voyager)$/});
      if (await model.count()) {
        await model.locator('img').evaluate((img) => img.decode());
        if (!touch) {
          await model.hover();
          await p.waitForFunction(() => {
            const video = document.querySelector('.news-reader__model video');
            return video?.muted && video.currentTime > 0.25;
          });
        }
        if (process.env.SHOTS) await p.screenshot({
          path: '/tmp/report-' + (item.link.includes('bennu') ? 'bennu' : 'voyager') + '-' + touch + '.jpg',
          quality: 95,
        });
        if (items.length > 1) {
          await swipe(model, -24);
          assert.equal(await anchor.getAttribute('href'), item.link);
          await swipe(model, -100);
          assert.equal(await anchor.getAttribute('href'), items[(items.indexOf(item) + 1) % items.length].link);
          await press('Previous story');
        }
        if (touch) await model.tap();
        else await model.click();
        await press('Back to report');
        await reader.waitFor();
        assert.equal(await anchor.getAttribute('href'), item.link);
        console.log('Opened model and returned to report', item.title);
      }
      if (item.link.includes('terras-parting-shot')) {
        await press('Compare Terra’s Gulf Coast images');
        await reader.getByRole('slider', { name: 'Compare Gulf Coast images' }).waitFor();
        await press('Back to story');
        assert.equal(await anchor.getAttribute('href'), item.link);
      }
      if (item.link.includes('asteroid-bennu-sample-phosphourous-critical-for-life')) {
        await press('Explore Bennu in 3D');
        await p.locator('dialog.bennu').waitFor();
        await p.locator('.bennu [role=status]').waitFor({state:'detached'});
        await press('Back to report');
        await reader.waitFor();
        assert.equal(await anchor.getAttribute('href'), item.link);
      }
      if (item.link.includes('nasas-mars-rovers-close-out-year')) {
        for (const rover of ['Curiosity', 'Perseverance']) {
          await press('Open ' + rover + ' panorama');
          await reader.locator('.curiosity__image img').first().evaluate(img=>img.decode());
          await press('Back to story');
          assert.equal(await anchor.getAttribute('href'), item.link);
        }
      }
      for (const name of ['Explore Haumea’s interior', 'Open Odyssey images']) {
        if (await reader.getByRole('button', { name }).count()) {
          await press(name);
          await reader.locator('.odyssey__plate img').first().evaluate(img => img.decode());
          await press('Back to story');
          assert.equal(await anchor.getAttribute('href'), item.link);
        }
      }
      const photo = reader.locator('.news-reader__photo:not(.news-reader__rovers *, [aria-label="Explore Haumea’s interior"], [aria-label="Open Odyssey images"])');
      if (await photo.count()) {
        await photo.locator('img').evaluate((img) => img.decode());
        if (process.env.SHOTS)
          await p.screenshot({ path: '/tmp/story-' + touch + '-' + mapped + '.jpg', quality: 94 });
        if (touch) await photo.tap();
        else await photo.click();
        await p.locator('dialog.atlas footer').waitFor();
        if (item.link.includes('ngc-1365-the-great-barred-spiral-galaxy')) {
          assert.match(await p.locator('.atlas header span').innerText(), /NGC 1365 · Webb/);
          assert.equal(await p.locator('.atlas footer a').first().getAttribute('href'),
            'https://science.nasa.gov/asset/webb/ngc-1365-miri-image/');
        }
        if (item.link.includes('darker-side-of-star-formation')) {
          await p.getByRole('dialog', {name: 'Northern Coalsack sky map'}).waitFor();
          await p.waitForTimeout(1900);
          assert.match(await p.locator('dialog.atlas footer').innerText(), /R. Sahai/);
          for (let i = 0; i < 3; i++) {
            if (i) {
              await press('Locate next globule');
              await p.waitForTimeout(270);
              const ring = await p.locator('.atlas__ring').boundingBox();
              assert.ok(Math.abs(ring.x + ring.width / 2 - p.viewportSize().width / 2) < 1);
              assert.ok(Math.abs(ring.y + ring.height / 2 - p.viewportSize().height / 2) < 1);
            }
            if (process.env.SHOTS) await p.screenshot({path:'/tmp/north-' + touch + '-' + i + '.jpg', quality:94});
          }
        }
        if (item.link.includes('catches-an-exploding-star')) {
          await p.locator('.atlas__core').waitFor();
          assert.equal(await p.locator('dialog.atlas footer a').getAttribute('href'), item.link);
          await press('Locate supernova');
          await p.waitForTimeout(320);
          const center = await p.locator('.atlas__ring').boundingBox();
          assert.ok(Math.abs(center.x + center.width / 2 - p.viewportSize().width / 2) < 1);
          assert.ok(Math.abs(center.y + center.height / 2 - p.viewportSize().height / 2) < 1);
          if (process.env.SHOTS)
            await p.screenshot({ path: '/tmp/supernova-' + touch + '.jpg', quality: 95 });
        }
        await press('Back');
        await press('Back');
        await reader.waitFor();
        assert.equal(await anchor.getAttribute('href'), item.link);
        console.log('Opened report photo and returned:', item.title);
      }
      const map = reader.locator('.news-reader__map');
      if (await map.count()) {
        const label = await map.innerText();
        await press(label);
        await p.locator('dialog.atlas').waitFor();
        await p.waitForTimeout(680);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/atlas-' + touch + '-' + mapped + '.jpg' });
        const ring = p.locator('.atlas__ring');
        const initial = await ring.boundingBox();
        assert.ok(Math.abs(initial.x + initial.width / 2 - p.viewportSize().width / 2) < 2);
        await p.keyboard.press('ArrowLeft');
        await p.waitForFunction(
          () => Math.abs(parseFloat(document.querySelector('.atlas__ring').style.left) - 50) > 1,
        );
        await press('Center target');
        const roman = p.getByRole('button', { name: 'Open Roman mosaic' });
        if (await roman.count()) {
          await press('Open Roman mosaic');
          await p.locator('dialog.atlas footer').waitFor();
          assert.match(await p.locator('dialog.atlas footer').innerText(), /Caltech/);
          await press('Back');
          await roman.waitFor();
          console.log('Opened Roman mosaic from a live NASA story.');
        }
        await press('Map sources');
        assert.ok(await p.locator('.atlas aside').isVisible());
        await press('Back');
        await reader.waitFor();
        assert.equal(await anchor.getAttribute('href'), item.link);
        assert.ok(await canvas.evaluate((el) => el.isConnected));
        mapped++;
      }
      const world = reader.locator('.news-reader__visit').first();
      if ((await world.count()) && !visit) visit = { label: await world.innerText(), link: item.link };
      if (items.length > 1) await press('Next story');
    }
    console.log('Mapped reports:', mapped);
    assert.ok(visit, 'No story covers a supported world');
    for (let i = 0; i < items.length && (await anchor.getAttribute('href')) !== visit.link; i++)
      await press('Next story');
    await p.waitForTimeout(550);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/news-' + touch + '.jpg' });
    const visitButton = reader.getByRole('button', { name: visit.label, exact: true });
    if (touch) await visitButton.tap();
    else await visitButton.click();
    await reader.waitFor({ state: 'detached' });
    const world = visit.label.slice('Explore '.length);
    if (touch) await p.locator('.pilot-panel strong').filter({ hasText: world }).first().waitFor();
    else await p.waitForURL((url) => url.pathname.endsWith('/' + world.replace(/^The /, '').toLowerCase()));
    assert.ok(await canvas.evaluate((el) => el.isConnected));
    await p.waitForTimeout(1400);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/world-' + touch + '.jpg' });
    offline = true;
    const fetched = requests;
    if (touch) {
      if (!(await p.getByRole('button', {name:'Back', exact:true}).isVisible())) await p.keyboard.press('m');
      await press('Back');
    } else {
      await p.goBack();
      await p.locator('.detail').waitFor({ state: 'detached' });
    }
    await reader.waitFor();
    assert.equal(await anchor.getAttribute('href'), visit.link);
    assert.equal(requests, fetched);
    if (touch) {
      await visitButton.tap();
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', {name:'Command'});
      await field.fill('Back to the story');
      await field.press('Enter');
    } else {
      await visitButton.click();
      await press('Go back');
    }
    await reader.waitFor();
    assert.equal(await anchor.getAttribute('href'), visit.link);
    assert.equal(requests, fetched);
    await press('Next story');
    assert.equal(await anchor.getAttribute('href'), items[(items.findIndex(i=>i.link===visit.link)+1)%items.length].link);
    await press('Close news');
    console.log('Restored the report and continued offline', touch);

    await open();
    await reader.getByText('Recent reports are unavailable.').waitFor();
    assert.equal(await anchor.count(), 0);
    offline = false;
    await press('Try again');
    await anchor.waitFor();
    await press('Close news');
    if (touch) {
      // Reuse this verified response even if the network goes away
      // between choosing a planet and widening back to all stories.
      await p.setViewportSize({ width: 320, height: 568 });
      for (const [world, path] of [['Mars', 'mars'], ['Titan', 'saturn/moons/titan']]) {
        await p.goto('/planets/' + path);
        await press('Explore scenes at ' + world);
        await press('NASA news about ' + world);
        await reader.getByRole('link').or(reader.getByRole('button', { name: 'All stories' })).first().waitFor();
        const original = await anchor.count() ? await anchor.getAttribute('href') : null;
        const count = requests;
        offline = true;
        await reader.evaluate((dialog) => { dialog.scrollTop = dialog.scrollHeight; });
        const close = reader.getByRole('button', { name: 'Close news' });
        assert.ok((await close.boundingBox()).y >= (await reader.boundingBox()).y);
        if (await reader.getByRole('button', {name: 'All stories'}).count()) {
          await press('All stories');
          await anchor.waitFor();
          assert.equal(requests, count);
          if (original) assert.equal(await anchor.getAttribute('href'), original);
        }
        await press('Close news');
        assert.equal(new URL(p.url()).pathname, '/planets/' + path);
        offline = false;
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      touch ? 'Flight' : 'Orrery',
      items.length,
      'reports,',
      world,
      'visit and outage recovery passed',
    );
    await p.close();
  }
} finally {
  await browser.close();
}
