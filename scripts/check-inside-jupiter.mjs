import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const width = touch ? 390 : 1140,
      height = touch ? 844 : 740;
    const p = await browser.newPage({
      baseURL,
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(12000);
    const revisit = !touch && process.env.REVISITS === '1';
    if (revisit)
      await p.addInitScript(() => {
        // Count explicit GPU releases, independent of JavaScript garbage collection.
        window.resources = {};
        const gl = WebGL2RenderingContext.prototype;
        for (const kind of ['Buffer', 'Framebuffer', 'Texture']) {
          resources[kind] = 0;
          for (const action of ['create', 'delete']) {
            const method = action + kind,
              fn = gl[method];
            gl[method] = function (...args) {
              const result = fn.apply(this, args);
              if (action === 'create' && result) resources[kind]++;
              if (action === 'delete' && args[0]) resources[kind]--;
              return result;
            };
          }
        }
      });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update|React has detected/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.scenes = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (id) => scenes.map((s) => s.getObjectByName(id)).find(Boolean);
    });
    const at = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const press = async (name) => {
      if (await p.locator('dialog[open][data-idle]').count()) await at(12, 144);
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const shot = async (n) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/jup-' + touch + '-' + n + '.jpg', quality: 94 });
    };
    try {
      await p.goto('/planets/jupiter' + (touch ? '?inside=1' : ''));
      if (!touch) {
        await p.waitForTimeout(1450);
        await p.mouse.move(330, 250);
        await press('Explore scenes at Jupiter');
        await shot('menu');
        await press('Inside Jupiter');
      }
      await p.waitForURL((u) => u.searchParams.get('inside') === '1');
      await p.waitForFunction(
        () => find('Jupiter cloud shell')?.material.uniforms.clouds.value?.image.width === 3600,
      );
      await p.waitForTimeout(1400);
      await shot('wide');
      if (touch) {
        await press('About the cutaway');
        await press('Cinema mode');
      } else await p.keyboard.press('c');
      assert.equal(await p.locator('dialog[open] button').count(), 0);
      await at(width / 2, height / 2);
      await p.waitForFunction(() => find('Jupiter section 0').material.uniforms.mark.value === 0.125);
      assert.equal(await p.locator('dialog[open] button').count(), 0);
      if (touch) await at(12, 144);
      else await p.keyboard.press('Escape');
      await press('About the cutaway');
      assert.match(await p.locator('dialog[open] aside').innerText(), /Diffuse core/);
      await shot('core');
      await press('About the cutaway');
      await press('Show magnetic field');
      await p.waitForFunction(
        () => find('Illustrative magnetic field')?.material.uniforms.amount.value === 1,
      );
      await shot('field');
      if (!touch) await press('Pause motion');
      const pixels = () => p.screenshot({ clip: { x: 0, y: height / 2 - 120, width, height: 240 } });
      await p.waitForTimeout(400);
      const paused = await pixels();
      await p.waitForTimeout(400);
      assert.ok(paused.equals(await pixels()));
      await press('Resume motion');
      await p.waitForTimeout(460);
      assert.ok(!paused.equals(await pixels()));
      await press('Trace Io’s footprint');
      for(const id of ['io','europa','ganymede']){
        if(id!=='io')await press('Trace '+id[0].toUpperCase()+id.slice(1));
        await p.waitForURL(u=>u.searchParams.get('footprint')===id);
        await p.waitForFunction(id=>find('Auroral footprints')?.getObjectByName(id)?.material.uniforms.ready.value,id);
        await p.waitForTimeout(1150);
        await shot(id);
        const edge=await p.evaluate(id=>new Promise(resolve=>{
          const moon=find('Auroral footprints').getObjectByName(id);
          moon.onAfterRender=(_gl,_scene,camera)=>{
            const center=moon.getWorldPosition(moon.position.clone());
            center.x+=Math.sign(center.x)*moon.geometry.parameters.radius;
            resolve(Math.abs(center.project(camera).x));
            moon.onAfterRender=()=>{};
          };
        }),id);
        assert.ok(edge<.99,id+' clipped at '+edge);
        assert.ok(await p.evaluate(()=>!find('Jupiter section 0').visible && !find('Illustrative magnetic field').visible));
      }
      await press('Compare all three footprints');
      await p.waitForURL(u=>u.searchParams.get('footprint')==='all');
      await p.waitForFunction(()=>['io','europa','ganymede'].every(id=>
        find('Jupiter cutaway')?.getObjectByName(id)?.material.uniforms.ready.value
      ) && find('Jupiter cloud shell').material.uniforms.count.value===3);
      await p.waitForTimeout(1750);
      await press('Pause motion');
      await shot('all');
      const still=await pixels();
      await p.waitForTimeout(350);
      assert.ok(still.equals(await pixels()),'Comparison moved while paused');
      const centers=await p.evaluate(()=>new Promise(resolve=>{
        const skin=find('Jupiter cloud shell');
        skin.onAfterRender=(_gl,_scene,camera)=>{
          skin.onAfterRender=()=>{};
          resolve(['io','europa','ganymede'].map(id=>{
            const moon=find('Jupiter cutaway').getObjectByName(id);
            const {x,y}=moon.getWorldPosition(moon.position.clone()).project(camera);
            return {x,y};
          }));
        };
      }));
      for(const {x,y} of centers) assert.ok(Math.max(Math.abs(x),Math.abs(y))<.98,JSON.stringify(centers));
      await at((1+centers[2].x)*width/2,(1-centers[2].y)*height/2);
      await p.waitForURL(u=>u.searchParams.get('footprint')==='ganymede');
      await press('Resume motion');
      await press('About the cutaway');
      assert.match(await p.locator('dialog[open] aside').innerText(),/Ganymede.*[\s\S]+ultraviolet/);
      await press('About the cutaway');
      await press('Show magnetic field');
      await p.waitForURL(u=>!u.searchParams.has('footprint'));
      await press('Hide magnetic field');
      await p.waitForTimeout(900);
      if (touch) {
        const c = await p.context().newCDPSession(p);
        const point = (x) => [{ x, y: height / 2 }];
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(340) });
        for (let x = 320; x > 40; x -= 20)
          await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x) });
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await p.mouse.move(825, 370);
        await p.mouse.down();
        await p.mouse.move(330, 370, { steps: 20 });
        await p.mouse.up();
      }
      await p.waitForFunction(() => !find('Jupiter section 0').visible);
      await shot('closed');
      await at(width / 2, height / 2);
      await p.waitForFunction(() => find('Jupiter section 0').visible);
      await press('Back to Jupiter');
      await p.waitForURL((u) => !u.searchParams.has('inside'));
      await p.waitForFunction(() => !find('Jupiter cutaway'));
      if (revisit) {
        let baseline;
        for (let i = 1; i <= 12; i++) {
          await p.mouse.move(160 + i, 320);
          await press('Explore scenes at Jupiter');
          await press('Inside Jupiter');
          await press('Show magnetic field');
          await p.waitForFunction(
            () => find('Illustrative magnetic field')?.material.uniforms.amount.value === 1,
          );
          await press('Back to Jupiter');
          await p.waitForTimeout(650);
          const count = await p.evaluate(() => resources);
          if (i === 2) baseline = count;
          if (i === 12) {
            console.log('GPU objects after warmup and visit 12', baseline, count);
            for (const key in count)
              assert.ok(count[key] <= baseline[key] + 1, key + ' count grew across visits');
          }
        }
      }
      assert.deepEqual(errors, []);
      console.log(
        touch ? 'touch' : 'desktop',
        'open, pick core, field, footprints, pause, drag, reopen and return passed',
      );
    } catch (e) {
      console.log(errors.join(' ').slice(0, 420), p.url());
      await shot('failure');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
