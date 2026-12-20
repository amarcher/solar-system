// The app and its assets remain reachable. Only the live NASA feed fails.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [true, false]) {
    const p = await browser.newPage({
      viewport: touch ? {width: 390, height: 844} : {width: 1100, height: 720},
      isMobile: touch, hasTouch: touch,
    });
    const errors = [];
    let requests = 0;
    let down = true;
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(10000);
    await p.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname === '/api/astronomy-news') {
        requests++;
        if (down) return route.fulfill({status:503, json:[]});
        // Local Vite preview has no serverless API. Simulate feed recovery
        // separately from the real, bundled archive.
        if (['localhost','127.0.0.1'].includes(base.hostname))
          return route.fulfill({json: [{
            title: 'Test report', link: 'https://science.nasa.gov/', excerpt: '',
            published: new Date().toISOString().slice(0,10),
          }]});
      }
      return route.continue();
    });
    const press = async name => {
      const button = p.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    const shot = async name => {
      if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS + name + touch + '.jpg', quality:95});
    };
    await p.goto(base.href);
    await press('Explore scenes');
    await press('NASA news');
    const reader = p.getByRole('dialog', {name:'NASA news'});
    await reader.getByText('Recent reports are unavailable.').waitFor();
    await reader.locator('.news-reader__archive img').evaluateAll(images => Promise.all(images.map(i=>i.decode())));
    assert.equal(await reader.getByRole('link').count(),0);
    await shot('outage');
    await press('NASA archive');
    const seen = new Set();
    const headline = reader.getByRole('link');
    const total = Number((await reader.locator('footer span').innerText()).split('/')[1]);
    assert.ok(total >= 14);
    for (let i=0; i<total; i++) {
      await reader.getByText('NASA archive', {exact:true}).waitFor();
      const link = await headline.getAttribute('href');
      const published = await reader.locator('time').getAttribute('datetime');
      assert.match(link,/^https:\/\/(www|science|www\.jpl)\.nasa\.gov\//);
      assert.ok(Date.parse(published)<=Date.now());
      assert.ok(!seen.has(link));
      seen.add(link);
      const photo = reader.locator('.news-reader__photo');
      if (i === 1) {
        assert.equal(new URL(p.url()).searchParams.get('story'), 'curiosity');
        await p.reload();
        await reader.getByText('NASA archive', {exact:true}).waitFor();
        assert.equal(await headline.getAttribute('href'), link);
      }
      if (link.includes('hubble/') || link.includes('orion-nebula') || link.includes('galaxy-in-flux')) {
        await photo.locator('img').evaluate(img => img.decode());
        await shot('report'+i);
        if (touch) await photo.tap();
        else await photo.click();
        await p.locator('dialog.atlas footer').waitFor();
        if (!i) {
          await press('Locate supernova');
          // A centered marker alone can pass while the chart is still
          // nearly black. Check that the galaxy is actually visible.
          const light = await p.evaluate(async () => {
            const src = document.querySelector('[data-solar-canvas] canvas');
            const canvas = document.createElement('canvas');
            canvas.width = 160;
            canvas.height = 100;
            const ctx = canvas.getContext('2d');
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            ctx.drawImage(src, 0, 0, 160, 100);
            const data = ctx.getImageData(48, 20, 64, 60).data;
            let bright = 0;
            for (let j=1; j<data.length; j+=4) if (data[j] > 95) bright++;
            return bright;
          });
          console.log('Bright pixels in the central crop', light);
          assert.ok(light > 30);
          await p.waitForTimeout(300);
          await shot('star');
        }
        await press('Back');
        await press('Back');
      } else if (link.includes('first-images-from-nancy-grace-roman')) {
        await reader.locator('.news-reader__roman img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
        await shot('roman');
        for (const name of ['Orion Nebula','Milky Way core','Fornax A','Abell 3128']){
          await press('Explore '+name);
          await p.locator('dialog.atlas footer').waitFor();
          await press('Back');
          assert.equal(await headline.getAttribute('href'),link);
        }
        await press('Play Beta Carinae');
        await p.waitForFunction(()=>document.querySelector('.roman-clip video')?.readyState>=2);
        await press('Back to story');
      } else if (link.includes('beta-carinae')) {
        await press('Play Roman coronagraph sequence');
        await p.waitForFunction(()=>document.querySelector('.roman-clip video')?.readyState>=2);
        await press('Back to story');
      } else if (link.includes('/specular-spectacular/')) {
        await press('See Cassini’s reflection on Kraken Mare');
        await press('Zoom to the sunglint');
        await press('Fly over Kraken Mare');
        await p.waitForURL(/scene=kraken/);
        await p.goBack();
        await p.getByRole('button',{name:'Fly over Kraken Mare'}).waitFor();
        await press('Show full photo');
        await press('Close photo');
      } else if (link.includes('jovian-moons-volcanic-rage')) {
        await press('Look inside Io');
        await p.waitForURL(/section=io/);
        await p.goBack();
      } else if (link.includes('/blogs/dragonfly/')) {
        await reader.locator('.news-reader__model img').evaluate(img=>img.decode());
        await shot('dragonfly');
        await press('Open Dragonfly landing map');
        await press('Zoom to Ahmakiq Undae');
        await shot('region');
        await press('Land in the illustrated dunes');
        await p.waitForURL(/scene=titan/);
        await p.waitForTimeout(2200);
        await shot('dunes');
        await p.goBack();
        await p.getByRole('button',{name:'Land in the illustrated dunes'}).waitFor();
        await press('Show Titan');
        await press('Close map');
      } else if (link.includes('mars-rovers')) {
        await press('Open Curiosity panorama');
        await reader.locator('.curiosity__image img').first().evaluate(img=>img.decode());
        await press('Back to story');
      } else if (link.includes('bennu') || link.includes('voyager')) {
        await press(link.includes('bennu') ? 'Explore Bennu in 3D' : 'Send a signal to Voyager');
        await press('Back to report');
      } else {
        await reader.locator('.news-reader__comparison img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
        await reader.locator('.news-reader__comparison').click();
        await press('Back to story');
      }
      await reader.waitFor();
      assert.equal(await headline.getAttribute('href'), link);
      assert.equal(await reader.locator('time').getAttribute('datetime'), published);
      assert.equal(requests, 1);
      console.log(touch ? 'Touch' : 'Mouse', published, await headline.innerText());
      await press('Next story');
    }
    assert.ok(seen.has('https://science.nasa.gov/resource/specular-spectacular/'));
    assert.equal(await headline.getAttribute('href'), [...seen][0]);
    down = false;
    await press('Check latest news');
    await headline.waitFor();
    assert.equal(await reader.locator('strong').first().innerText(), 'NASA');
    assert.equal(requests, 2);
    assert.ok(!new URL(p.url()).searchParams.has('story'));
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
