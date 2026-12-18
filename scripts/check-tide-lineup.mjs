// Inspect the rendered portraits against the original orbital meshes on the
// same frame, including changes of pace, scrubbing and circular comparison.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1060, height: 632 };
    const p = await browser.newPage({
      baseURL,
      viewport,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(-300));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async url => { window.copied = url; }},
      });
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = () => {
          if (s.getObjectByName('resonance-plane-io')) window.system = s;
          if (s.getObjectByName('Tide portrait io')) window.portraits = s;
        };
      });
    });
    if (touch) {
      await p.goto('/planets/jupiter');
      await p.getByRole('button', { name: 'Explore scenes at Jupiter' }).tap();
      const tile = p.getByRole('button', { name: 'Compare tides', exact: true });
      await tile.locator('img').evaluate((img) => img.decode());
      await tile.tap();
    } else await p.goto('/?scene=tide-lineup');
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => window.system && window.portraits);
    const frames = async (count, photo = false) =>
      p.evaluate(
        async ({ count, photo }) => {
          const rows = [];
          for (let i = 0; i < count; i++) {
            window.ms += 1000 / 24;
            await new Promise(requestAnimationFrame);
            const values = ['io', 'europa', 'ganymede'].map((id) => {
              const globe = portraits.getObjectByName('Tide portrait ' + id);
              const clock = portraits.getObjectByName('Tide clock ' + id);
              const orbit = system.getObjectByName('resonance-plane-' + id);
              let model;
              orbit.traverse((o) => {
                if (o.isMesh && o.userData.destination?.id === id) model = o;
              });
              const { x, z } = model.parent.position;
              if (
                !globe.material.map?.image?.src.includes(id + '_diffuse') ||
                globe.scale.distanceTo(model.scale) > 1e-6 ||
                (clock && Math.abs(clock.material.uniforms.angle.value - Math.atan2(-z, x)) > 1e-6)
              )
                throw Error('portrait diverged from ' + id);
              return globe.scale.x;
            });
            rows.push({
              values,
              jpg: photo
                ? document.querySelector('[data-solar-canvas] canvas').toDataURL('image/jpeg', 0.95).split(',')[1]
                : undefined,
            });
          }
          return rows;
        },
        { count, photo },
      );
    const read = async () => (await frames(2)).at(-1).values;
    await frames(36);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/tide-lineup-' + touch + '.jpg', quality: 96 });
    if (process.env.LAP) {
      const tap = async name => {
        const button = p.getByRole('button',{name,exact:true});
        if (touch) await button.tap();
        else await button.click();
      };
      const counts = () => p.evaluate(() => ['io','europa','ganymede'].map(
        id => portraits.getObjectByName('Tide clock '+id).material.uniforms.completed.value
      ));
      if (touch) await p.touchscreen.tap(22,30);
      else await p.mouse.click(22,30);
      await tap('More');
      if (process.env.HEAT) {
        await tap('Juno infrared hot spots');
        await frames(4);
        if (touch) await p.touchscreen.tap(22,30);
        else await p.mouse.click(22,30);
        await tap('More');
      }
      const start = await read();
      if (process.env.LIGHT_LAP) {
        await p.keyboard.press('v');
        const command = p.getByRole('textbox',{name:'Command'});
        await command.fill('Show me one lap of stretching');
        await command.press('Enter');
        await p.waitForFunction(()=>portraits.getObjectByName('Tide clock io').material.uniforms.completed.value===0);
      } else await tap('Play one Ganymede lap');
      await frames(2);
      assert.deepEqual(await counts(),[0,0,0]);
      if (process.env.LIGHT_LAP) {
        const active=await p.evaluate(()=>['io','europa','ganymede'].some(
          id=>portraits.getObjectByName('Tide clock '+id).material.uniforms.highlight.value>.1));
        assert.ok(active, 'stretch guide missing');
      }
      const folder = !touch && process.env.FRAMES;
      if (folder) await mkdir(folder, { recursive: true });
      for (let quarter=1; quarter<=4; quarter++) {
        for(let i=0;i<8;i++) {
          const batch=await frames(24,!!folder);
          if (folder) await Promise.all(batch.map(({jpg},j) =>
            writeFile(folder+'/'+(192*(quarter-1)+24*i+j)+'.jpg',Buffer.from(jpg,'base64'))));
        }
        assert.deepEqual(await counts(), [quarter,Math.floor(quarter/2),Math.floor(quarter/4)]);
      }
      const finish=await read();
      assert.deepEqual(finish,start);
      await frames(8);
      assert.deepEqual(await read(),finish);
      await p.screenshot({path:'/tmp/one-lap-'+touch+'.jpg',quality:96});
      const width = viewport.width;
      if (touch) {
        const cdp = await p.context().newCDPSession(p);
        for (const [type,x] of [['touchStart',330],['touchMove',230],['touchMove',150],['touchEnd',0]]) {
          await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:420}]:[]});
        }
      } else {
        await p.mouse.move(.8*width,310);
        await p.mouse.down();
        await p.mouse.move(.34*width,310,{steps:8});
        await p.mouse.up();
      }
      await frames(4);
      assert.deepEqual(await counts(),[2,1,0]);
      const held = await read();
      const more = async () => {
        if (touch) await p.touchscreen.tap(22,30);
        else await p.mouse.click(22,30);
        await tap('More');
      };
      await more();
      await tap('Copy view link');
      const link = await p.evaluate(()=>window.copied);
      console.log('Rewound link', link);
      await p.goto(link);
      if (process.env.HEAT) assert.equal(new URL(p.url()).searchParams.get('jiram'),'map');
      await p.waitForLoadState('networkidle');
      await p.waitForFunction(()=>window.system && window.portraits);
      await frames(24);
      assert.deepEqual(await counts(),[2,1,0]);
      const restored=await read();
      assert.ok(restored.every((v,i)=>Math.abs(v-held[i])<1e-6));
      assert.deepEqual(await read(),restored);
      if (process.env.HEAT) {
        const coverage = await p.evaluate(async () => {
          const io = portraits.getObjectByName('Tide portrait io');
          const map = io.getObjectByName('JIRAM 4.8 μm');
          const canvas = document.createElement('canvas');
          canvas.width = innerWidth;
          canvas.height = innerHeight;
          const ctx = canvas.getContext('2d');
          const sample = async visible => {
            map.visible = visible;
            await new Promise(requestAnimationFrame);
            ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'),0,0,innerWidth,innerHeight);
            return ctx.getImageData(0,0,innerWidth,innerHeight).data;
          };
          const before = await sample(true), clear = await sample(false), again = await sample(true);
          let lit = 0, elsewhere = 0, drift = 0;
          for (let i=0; i<before.length; i+=4) {
            if (before[i] !== again[i]) drift++;
            if (before[i] < clear[i]+12) continue;
            const x=(i/4)%innerWidth, y=Math.floor(i/4/innerWidth);
            if (innerWidth>innerHeight ? x>innerWidth*.38 : y>innerHeight*.38) elsewhere++;
            lit++;
          }
          return {sites:map.geometry.attributes.position.count,lit,elsewhere,drift};
        });
        console.log('Io portrait',coverage);
        assert.ok(coverage.sites===266 && coverage.lit>120 && !coverage.elsewhere && !coverage.drift);
        await p.screenshot({path:'/tmp/portrait-heat-'+touch+'.jpg',quality:96});
      }
      await more();
      await tap('Replay this lap');
      await frames(2);
      assert.deepEqual(await counts(),[0,0,0]);
      assert.notDeepEqual(await read(),restored);
      assert.deepEqual(errors,[]);
      console.log(touch?'Touch':'Mouse','counted 4, 2, 1 and held starting phase');
      await p.close();
      continue;
    }
    const initial = await read();
    if (touch) {
      assert.deepEqual(await read(), initial);
      const cdp = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ['touchStart', 45],
        ['touchMove', 65],
        ['touchMove', 85],
        ['touchEnd', 0],
      ]) {
        await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 422 }] : [] });
      }
      await frames(4);
      assert.notDeepEqual(await read(), initial);
    } else {
      const folder = process.env.FRAMES;
      if (folder) await mkdir(folder, { recursive: true });
      const states = [];
      for (let sec = 0; sec < 32; sec++) {
        const record = folder && sec < 8;
        const batch = await frames(24, !!record);
        states.push(...batch.map((r) => r.values));
        if (record)
          await Promise.all(
            batch.map(({ jpg }, i) =>
              writeFile(folder + '/' + (24 * sec + i) + '.jpg', Buffer.from(jpg, 'base64')),
            ),
          );
      }
      const cycles = initial.map(
        (_, i) =>
          states.filter((v, j) => v[i] >= states[(j + 767) % 768][i] && v[i] > states[(j + 1) % 768][i]).length,
      );
      assert.deepEqual(cycles, [4, 2, 1]);
      console.log('Rendered stretch cycles', cycles);
      await p.keyboard.press('Space');
      await frames(4);
      await p.mouse.move(120, 315);
      await p.mouse.down();
      await p.mouse.move(225, 315, { steps: 8 });
      await p.mouse.up();
    }
    const held = await read();
    assert.deepEqual(await read(), held);
    const tap = async (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    await tap(22, 30);
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    await press('Compare circular orbits');
    await frames(6);
    const round = await read();
    assert.notDeepEqual(round, held);
    await p.keyboard.press('ArrowRight');
    assert.deepEqual(await read(), round);
    await p.keyboard.press('o');
    await frames(4);
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 422 }] });
      await p.locator('[data-name="Europa"][data-held]').waitFor();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.locator('.tide-gestures').waitFor();
    }
    await press('Follow Europa');
    await p.locator('[data-follow="europa"]').waitFor();
    await p.evaluate(() => { window.portraits = null; });
    if (touch) {
      await tap(20, 50);
      await press('Back');
    } else await p.keyboard.press('Escape');
    await p.locator('.tide-gestures').waitFor();
    await p.waitForFunction(() => window.portraits?.getObjectByName('Tide portrait europa'));
    await frames(5);
    // Detour into another simulation. A stale scene reference could still
    // pass the scale checks, so require new portraits after the return.
    const angles = () => p.evaluate(() => ['io', 'europa', 'ganymede'].map(
      (id) => window.portraits.getObjectByName('Tide clock ' + id).material.uniforms.angle.value,
    ));
    const frozen = await read();
    const phase = await angles();
    await p.keyboard.press('v');
    const field = p.getByRole('textbox', { name: 'Command' });
    await field.fill('Fly over Io');
    await field.press('Enter');
    await p.locator('.tide-gestures').waitFor({ state: 'hidden' });
    await p.evaluate(() => { window.portraits = null; });
    for (let i = 0; i < 3 && !(await p.locator('.tide-gestures').count()); i++) {
      await p.keyboard.press('Escape');
      await p.waitForTimeout(150);
    }
    await p.waitForFunction(() => window.portraits?.getObjectByName('Tide portrait europa'));
    await frames(8);
    assert.deepEqual(await read(), frozen);
    assert.deepEqual(await angles(), phase);
    await p.keyboard.press('c');
    await frames(2);
    assert.ok(await p.evaluate(() => !portraits.getObjectByName('Tide clock io')));
    assert.deepEqual(errors, []);
    console.log(touch ? 'Touch' : 'Mouse', 'scrub, pause, circles, focus, Back, cinema passed');
    await p.close();
  }
} finally {
  await browser.close();
}
