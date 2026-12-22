import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4324');
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage({
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1150, height: 720 },
    });
    const errors = [];
    p.on('pageerror', (e) => {
      console.log(e.message.slice(0, 160));
      errors.push(e.message);
    });
    p.on('console', (m) => {
      if (/Shader Error|Maximum update depth|React has detected/.test(m.text())) errors.push(m.text());
    });
    p.setDefaultTimeout(14000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.crossing = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          if (s.getObjectByName('Methane shower')) window.raining = true;
          const wake = s.getObjectByName('Inner wake');
          if (wake) window.wake = wake.material.uniforms;
          const ice = s.getObjectByName('A ring ice');
          if (ice) window.iceTime = ice.material.uniforms.elapsed.value;
          const coast = s.children.find((o) => o.material?.uniforms?.mare?.value)?.material.uniforms;
          if (coast?.aperture?.value.w === 4 && coast.aperture.value.z > 0) {
            crossing.push([coast.aperture.value.z, coast.seconds.value, window.iceTime]);
          }
          if (
            s.children.some((o) => o.material?.uniforms?.mare?.value && o.material.uniforms.alpha.value === 1)
          )
            window.latest = 'Titan surface';
          for (const mesh of [
            'A ring ice',
            'resonance-plane-io',
            'Tide portrait io',
            'surface-tiles-europa',
          ]) {
            if (s.getObjectByName(mesh)) window.latest = mesh;
          }
        };
      });
    });
    // Check what the browser composites across document replacement.
    // Canvas readback misses the interval before WebGL has taken over.
    const reloadRings = async () => {
      const client = await p.context().newCDPSession(p);
      const frames = [];
      client.on('Page.screencastFrame', ({ sessionId, data }) => {
        frames.push(data);
        void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      });
      await client.send('Page.startScreencast', { format: 'jpeg', maxWidth: 320, maxHeight: 320 });
      await p.reload();
      await p.waitForFunction(() => (window.latest === 'A ring ice' || window.wake) &&
        !document.querySelector('[data-solar-canvas] > [data-flight-entry]'));
      await client.send('Page.stopScreencast');
      await client.detach();
      const peaks = await p.evaluate(async frames => {
        const ctx = new OffscreenCanvas(80, 80).getContext('2d', { willReadFrequently: true });
        const result = [];
        for (const data of frames) {
          const image = new Image();
          image.src = 'data:image/jpeg;base64,' + data;
          await image.decode();
          ctx.drawImage(image, 0, 0, 80, 80);
          // Exclude controls and captions. Both Saturn and Pan are central.
          const pixels = ctx.getImageData(26, 33, 28, 20).data;
          result.push(Math.max(...pixels.filter((_, i) => i % 4 !== 3)));
        }
        return result;
      }, frames);
      console.log('Ring reload frames and lowest peak', peaks.length, Math.min(...peaks));
      assert.ok(peaks.length > 1 && Math.min(...peaks) > 32, 'Blank ring reload frame');
    };
    const press = async (name) => {
      const el = p.getByRole('button', { name, exact: true });
      if (mobile) await el.tap();
      else await el.click();
    };
    await p.goto(new URL(mobile ? '/?scene=kraken&journey=outer-worlds' : '/', base).href);
    if (!mobile) {
      await press('Explore scenes');
      if (process.env.CAPTURE) {
        await p.waitForTimeout(2000);
        await p.screenshot({ path: '/tmp/guide-start.jpg' });
      }
      await p.getByRole('link', { name: 'Outer Worlds journey' }).click();
    }
    const chapter = async (name, mesh) => {
      await p.getByRole('button', { name: 'About this stop · ' + name }).waitFor();
      if (mesh) await p.waitForFunction((m) => window.latest === m, mesh);
      if (mobile && (await p.locator('.journey[data-idle]').count())) await p.touchscreen.tap(12, 280);
      else await p.mouse.move(356, 92);
      await p.waitForURL(url=>url.searchParams.get('journey')==='outer-worlds',{timeout:3000});
      console.log(mobile, name, p.url().slice(base.origin.length));
    };
    await chapter('Kraken Mare', 'Titan surface');
    await press('About this stop · Kraken Mare');
    if (process.env.CAPTURE) await p.screenshot({ path: '/tmp/guide-' + mobile + '.jpg' });
    await press('Pause journey');
    await press('Resume journey');
    await press('Start a methane shower');
    await p.waitForFunction(() => window.raining);
    await press('Next stop');
    await chapter('Saturn’s rings', 'A ring ice');
    const overlap = await p.evaluate(() => crossing);
    console.log('Coast and ring frames', overlap.length, overlap[0], overlap.at(-1));
    assert.ok(overlap.length > 5);
    assert.ok(overlap[0].every((value, i) => value < overlap.at(-1)[i]));
    assert.equal(new URL(p.url()).searchParams.get('stop'),'ice');
    await reloadRings();
    await chapter('Saturn’s rings', 'A ring ice');
    assert.equal(new URL(p.url()).searchParams.get('rings'),'1');
    await press('Explore Pan’s wakes');
    await p.waitForFunction(() => window.wake?.pull.value===1);
    await press('Compare the wakes without Pan');
    await p.waitForFunction(() => wake.pull.value===0);
    await press('Bring back the wakes');
    await p.waitForFunction(() => wake.pull.value===1);
    await press('About this stop · Saturn’s rings');
    await press('Pause journey');
    await press('Resume journey');
    await p.getByRole('button',{name:'Compare the wakes without Pan'}).waitFor();
    await reloadRings();
    await p.waitForFunction(()=>window.wake?.pull.value===1);
    await chapter('Saturn’s rings');
    await press('See Cassini’s photograph of Pan');
    await p.getByRole('button',{name:'Find Pan in the photograph'}).waitFor();
    await press('Return to the wake experiment');
    await press('Back to ring ice');
    await chapter('Saturn’s rings', 'A ring ice');
    await press('Back to Saturn');
    await press('Resume journey');
    await chapter('Saturn’s rings', 'A ring ice');
    await press('Next stop');
    await chapter('Jupiter’s rhythm', 'resonance-plane-io');
    await press('Next stop');
    await chapter('A tide in solid rock', 'Tide portrait io');
    if (mobile) {
      await p.touchscreen.tap(165, 120);
      await p.waitForFunction(() => location.search.includes('scene=io-flex'));
      await press('Resume journey');
      await chapter('A tide in solid rock', 'Tide portrait io');
    }
    await press('Previous stop');
    await chapter('Jupiter’s rhythm', 'resonance-plane-io');
    await press('Next stop');
    await chapter('A tide in solid rock', 'Tide portrait io');
    await press('Next stop');
    await chapter('A hidden ocean', 'surface-tiles-europa');
    await press('Compare Jupiter’s apparent size');
    await press('About this stop · A hidden ocean');
    await p.locator('.journey__caption').filter({hasText:/24 of our full Moons/}).waitFor();
    await press('Compare Jupiter’s apparent size');
    await press('End journey');
    assert.equal(await p.locator('.journey').count(), 0);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
