// Observe the local WebGL camera. Only the animation clock is controlled.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const reduced of [false, true]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: reduced ? { width: 390, height: 844 } : { width: 960, height: 600 },
      isMobile: reduced,
      hasTouch: reduced,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react|gl_invalid/i.test(m.text()))
        errors.push(m.text().slice(0, 250));
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_gl, scene, eye) => {
          if (!scene.children.some((o) => o.material?.uniforms?.mare)) return;
          const craft=scene.getObjectByName('Dragonfly LV');
          if(craft?.visible && craft.material.uniforms.parked.value===1){
            window.gravel = craft.parent.children.find(m => m.material?.defines?.GRAVEL);
            if(!window.craft) {
              craft.geometry.computeBoundingBox();
              const box=craft.geometry.boundingBox.clone().applyMatrix4(craft.matrixWorld);
              window.craft={top:box.max.y,at:craft.position.toArray(),triangles:craft.geometry.index.count/3};
            }
            const point=craft.getWorldPosition(eye.position.clone()).project(eye);
            window.shipCenter=point.toArray();
          }
          window.pose = { x: eye.position.x, y: eye.position.y, z: eye.position.z, pitch: eye.rotation.x };
        };
      });
    });
    if (process.env.DRAGONFLY) {
      const activate = async (name) => {
        const b = p.getByRole('button', { name, exact: true });
        if (reduced) await b.tap();
        else await b.click();
      };
      if (reduced) {
        await p.goto('/planets/saturn/moons/titan');
        await activate('Explore scenes at Titan');
        await activate('Dragonfly landing map');
      } else await p.goto('/?observation=dragonfly');
      const map = p.getByRole('dialog', { name: 'Dragonfly landing region' });
      await map.waitFor();
      await map.locator('img').evaluate((img) => img.decode());
      const canvas = await p.locator('[data-solar-canvas] canvas').first().elementHandle();
      await activate('Zoom to Ahmakiq Undae');
      if (!reduced) await p.waitForTimeout(950);
      await activate('Locate Selk Crater');
      assert.equal(await map.getAttribute('data-view'), 'selk');
      let release;
      const delayed = new Promise(resolve => { release = resolve; });
      await p.route('**/scenes/selk-radar.jpg', async route => {
        await delayed;
        await route.continue();
      });
      await activate('Inspect Selk on radar');
      await map.locator('img').waitFor();
      assert.equal(await map.getAttribute('aria-busy'), 'true');
      assert.ok(await map.locator('img').evaluate(img => img.naturalWidth > 0));
      release();
      const radar = p.getByRole('dialog', {name:'Selk · Cassini radar'});
      await radar.locator('img').evaluate(img => img.decode());
      await activate('Selk Crater');
      assert.equal(await radar.getAttribute('data-view'), 'crater');
      await activate('Find linear dunes');
      assert.equal(await radar.getAttribute('data-view'), 'dunes');
      await activate('Show full radar');
      await activate('Back to landing map');
      await map.locator('img').evaluate(img => img.decode());
      assert.equal(await map.getAttribute('data-view'), 'selk');
      if (!reduced) await p.waitForTimeout(950);
      const region = map.locator('.dragonfly-map__dunes');
      const box = await region.boundingBox();
      assert.ok(box.width > 120 && box.x >= 0 && box.x + box.width <= p.viewportSize().width);
      if (folder)
        await p.screenshot({ path: folder + '/' + (reduced ? 'selk-mobile' : 'selk') + '.jpg', quality: 94 });
      // Choose the western part of the field, away from the center.
      const x = box.x + box.width * 0.13,
        y = box.y + box.height * 0.63;
      if (reduced) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      await map.waitFor({ state: 'detached' });
      assert.equal(new URL(p.url()).searchParams.get('scene'), 'titan');
      assert.ok(await canvas.evaluate((el) => el.isConnected));
    } else await p.goto('/?scene=titan');
    await p.waitForFunction(() => window.pose);
    await p.waitForLoadState('networkidle');
    const run = (count, save = false) =>
      p.evaluate(
        async ({ count, save }) => {
          const source = document.querySelector('[data-solar-canvas] canvas');
          const canvas = document.createElement('canvas');
          canvas.width = 960;
          canvas.height = 600;
          const ctx = canvas.getContext('2d');
          const list = [];
          for (let i = 0; i < count; i++) {
            window.ms += 1000 / 30;
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const sample = { ...window.pose };
            if (save) {
              ctx.drawImage(source, 0, 0, 960, 600);
              sample.data = canvas.toDataURL('image/jpeg', 0.96).split(',')[1];
            }
            list.push(sample);
          }
          return list;
        },
        { count, save },
      );
    const first = await p.evaluate(() => window.pose);
    const press = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (reduced) await b.tap();
      else await b.click();
    };
    const menu = async () => {
      if (reduced) await p.touchscreen.tap(120, 170);
      else await p.mouse.click(120, 170);
    };
    if (!reduced) {
      assert.equal(first.y, 36);
      for (let batch = 0; batch < 8; batch++) {
        const samples = await run(30, !!folder);
        if (folder)
          await Promise.all(
            samples.map((s, i) =>
              writeFile(folder + '/' + (batch * 30 + i) + '.jpg', Buffer.from(s.data, 'base64')),
            ),
          );
        console.log('second', batch + 1, 'height', samples.at(-1).y);
        if (batch === 1) {
          await p.keyboard.press('Space');
          const frozen = await run(8);
          assert.deepEqual(frozen[0], frozen.at(-1));
          await p.keyboard.press('Space');
        }
      }
    }
    const rest = await run(18);
    const craft=await p.evaluate(()=>({model:window.craft,center:window.shipCenter}));
    console.log('Dragonfly at rest',craft);
    assert.ok(craft.model.triangles>50000 && craft.model.triangles<80000);
    assert.ok(craft.center.every(v=>Math.abs(v)<1));
    assert.deepEqual(rest[0], rest.at(-1));
    assert.equal(Math.abs(rest[0].z), 0);
    assert.equal(Math.abs(rest[0].x), 0);
    // At (0,0) the ridge term vanishes. Check eye clearance above the
    // actual base and swell instead of an absolute height from an old dune.
    const surface = 0.18 + 2.9 * (0.5 + 0.5 * Math.cos(0.39)) ** 2;
    assert.ok(Math.abs(rest[0].y - surface - 1.65) < 1e-5);
    if (reduced) assert.deepEqual(rest[0], first);
    if (folder)
      await p.screenshot({ path: folder + '/' + (reduced ? 'portrait' : 'desktop') + '.jpg', quality: 95 });
    // Isolate light on the gravel. Keep the vehicle, sediment, skids,
    // camera and all geometry unchanged across the three WebGL renders.
    const shade = await p.evaluate(async () => {
      const gravel = window.gravel;
      const mask = gravel.material.uniforms.landerShade;
      const texture = mask.value;
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      const read = async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        ctx.drawImage(source, 0, 0);
        return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const baseline = await read();
      const before = gravel.onBeforeRender, after = gravel.onAfterRender;
      gravel.onBeforeRender = () => { mask.value = null; };
      gravel.onAfterRender = () => { mask.value = texture; };
      const unshaded = await read();
      gravel.onBeforeRender = before;
      gravel.onAfterRender = after;
      const restored = await read();
      let darker = 0, brighter = 0, changed = 0;
      for (let i = 0; i < baseline.length; i += 4) {
        const difference = unshaded[i] - baseline[i];
        if (difference > 3) darker++;
        if (difference < -3) brighter++;
        if (baseline[i] !== restored[i] || baseline[i+1] !== restored[i+1] || baseline[i+2] !== restored[i+2]) changed++;
      }
      return { darker, brighter, changed };
    });
    console.log('Gravel shadow', shade);
    assert.ok(shade.darker > 10 && shade.brighter === 0 && shade.changed === 0);
    if (process.env.DRAGONFLY) {
      await menu();
      await press('More');
      await press('Dragonfly landing map');
      await press('Zoom into landing region');
      await p.keyboard.press('Escape');
      await press('Close map');
      assert.deepEqual((await run(3)).at(-1), rest[0]);
    }
    await menu();
    await press('Fly');
    const flight = await run(65,!reduced&&!!folder);
    const over=flight.filter(({z})=>Math.abs(z-craft.model.at[2])<2.6);
    assert.ok(over.length>3);
    const clearance=Math.min(...over.map(({y})=>y))-craft.model.top;
    console.log('Overflight clearance above world bounds',clearance);
    assert.ok(clearance>.3);
    if(folder&&!reduced)await Promise.all(flight.map((f,i)=>writeFile(folder+'/'+(240+i)+'.jpg',Buffer.from(f.data,'base64'))));
    assert.ok(flight.at(-1).z < -12);
    await menu();
    await press('Land here');
    const down = await run(180);
    assert.ok(flight.at(-1).y - down.at(-1).y > 2);
    assert.deepEqual(down.at(-1), down.at(-2));
    assert.ok(down.every((row) => row.z === flight.at(-1).z && row.x === flight.at(-1).x));
    assert.ok(down.every((row, i) => !i || row.y <= down[i - 1].y));
    if (!reduced) {
      await p.reload();
      await p.waitForFunction(() => window.pose);
      await run(35);
      await p.keyboard.press('Escape');
      const hold = await run(12);
      assert.deepEqual(hold[1], hold.at(-1));
      assert.ok(hold.at(-1).y > 18);
      await p.keyboard.press('l');
      const descent = await run(210);
      assert.ok(descent.at(-1).y < hold.at(-1).y - 12);
      assert.equal(descent.at(-1).z, hold.at(-1).z);
    }
    assert.deepEqual(errors, []);
    console.log(reduced ? 'Reduced touch' : 'Mouse', 'landed', down.at(-1));
    await p.close();
  }
} finally {
  await browser.close();
}
