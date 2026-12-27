import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const route = '/planets/saturn/moons/enceladus';
const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const width = touch ? 390 : 1160,
      height = touch ? 844 : 740;
    const p = await b.newPage({
      baseURL,
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.setDefaultTimeout(11000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update|React has detected/.test(m.text()))
        errors.push(m.text().slice(0, 210));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.visits = [];
      window.find = (name) => visits.map((s) => s.getObjectByName(name)).find(Boolean);
      window.clearance = [];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) {
          visits.push(s);
          const original = s.onBeforeRender;
          s.onBeforeRender = function (gl, scene, cam, ...rest) {
            original.call(this, gl, scene, cam, ...rest);
            const ice = scene.getObjectByName('Enceladus south pole');
            if (ice && cam.isPerspectiveCamera) {
              const eye = ice.worldToLocal(cam.getWorldPosition(ice.position.clone()));
              window.plumeLens = cam.zoom;
              clearance.push((eye.length() - 1) * 252);
            }
          };
        }
      });
    });
    const at = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const press = async (name) => {
      if (await p.locator('dialog[open][data-idle]').count()) await at(10, 118);
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ep-' + touch + '-' + n + '.jpg', quality: 93 });
    };
    const pixels = () => p.screenshot({ clip: { x: 0, y: height * 0.22, width, height: height * 0.6 } });
    try {
      await p.goto(touch ? route : '/planets/saturn');
      await p.waitForTimeout(1550);
      if (!touch) await p.mouse.move(311, 121);
      await press('Explore scenes at ' + (touch ? 'Enceladus' : 'Saturn'));
      await p.waitForTimeout(600);
      await shot('menu');
      await press('Enceladus plumes');
      await p.waitForURL((u) => u.pathname === route && u.searchParams.get('plumes') === '1');
      await p.waitForFunction(() => find('Enceladus south pole')?.material.uniforms.mapped.value);
      await p.waitForTimeout(480);
      await shot('limb');
      await at(width / 2, height * 0.61);
      await p.getByRole('button', { name: 'Whole Enceladus' }).waitFor();
      await p.waitForTimeout(1410);
      await shot('pole');
      await press('Compare ice grains');
      if (touch) await press('Resume motion');
      await p.waitForFunction(() => find('310 m/s ice grain')?.position.length() > 1.8);
      await shot('compare');
      await press('Pause motion');
      await p.waitForTimeout(650);
      const paused = await pixels();
      await p.waitForTimeout(360);
      assert.ok(paused.equals(await pixels()), 'paused image should hold');
      await press('Cassini’s photographs of Enceladus');
      await p.getByText('Cassini · PIA14599', { exact: true }).waitFor();
      await p.waitForTimeout(200);
      await shot('crescent');
      const image = () => p.evaluate(() => find('Enceladus observation').material.map.image.naturalWidth);
      assert.equal(await image(), 958);
      await at(width / 2, height * 0.5);
      await p.getByRole('button', { name: 'Full image' }).waitFor();
      await p.waitForTimeout(200);
      await shot('backlight');
      await press('Geyser mosaic');
      await p.getByText('Cassini · PIA11688', { exact: true }).waitFor();
      assert.equal(await image(), 1580);
      await p.waitForTimeout(200);
      await shot('mosaic');
      await press('Inspect the jets');
      await p.waitForTimeout(200);
      await shot('jets');
      await press('Copy Cassini photo link');
      const link = await p.evaluate(() => window.copied);
      assert.equal(new URL(link).searchParams.get('cassini'), 'PIA11688');
      await press('Cassini photo notes');
      assert.match(await p.locator('dialog[open] aside').innerText(), /Alexandria/);
      await p.keyboard.press('Escape');
      await press('Back to the plume model');
      await p.waitForTimeout(320);
      assert.ok(paused.equals(await pixels()), 'leaving the photos should restore the paused comparison');
      await press('Resume motion');
      await p.waitForTimeout(400);
      assert.ok(!paused.equals(await pixels()));
      await press('Fly through the plumes');
      await p.waitForTimeout(2680);
      await shot('pass');
      // Isolate the ring shadow from the surface map and the moving jets.
      // Use the same paused camera in both renders, including on touch.
      await press('Pause motion');
      const wide = await p.evaluate(() => plumeLens);
      await at(width * .42, height * .50);
      await p.waitForFunction(z => plumeLens > 2.15*z, wide);
      await p.waitForTimeout(touch ? 100 : 1000);
      await shot('shadow');
      const shadow = await p.evaluate(async () => {
        const planet = find('Saturn cloud tops');
        const scene = visits.find(s => s.getObjectByName(planet.name) === planet);
        const read = () => new Promise(resolve => {
          const original = scene.onAfterRender;
          scene.onAfterRender = function(renderer, ...rest) {
            scene.onAfterRender = original;
            original.call(this, renderer, ...rest);
            const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
            const data = new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            resolve(data);
          };
        });
        const mat = planet.material, shader = mat.fragmentShader;
        const shaded = await read();
        mat.fragmentShader = shader.replace(/float transmission=[^;]+;/, 'float transmission=1.;');
        mat.needsUpdate = true;
        const unshaded = await read();
        mat.fragmentShader = shader;
        mat.needsUpdate = true;
        const restored = await read();
        let darker = 0, brighter = 0, drift = 0;
        for (let i=0;i<shaded.length;i+=4) {
          if (unshaded[i]-shaded[i]>16) darker++;
          if (shaded[i]-unshaded[i]>16) brighter++;
          if (Math.abs(shaded[i]-restored[i])>2) drift++;
        }
        return {darker,brighter,drift};
      });
      console.log({touch,shadow});
      assert.ok(shadow.darker > 400);
      assert.equal(shadow.brighter,0);
      assert.equal(shadow.drift,0);
      if (touch) await at(width*.5,height*.52);
      else await p.keyboard.press('Escape');
      await p.waitForFunction(z => Math.abs(plumeLens-z)<.001,wide);
      await press('Resume motion');
      if (process.env.FULL_PASS && !touch) await p.waitForTimeout(32000);
      const heights = await p.evaluate(() => clearance);
      assert.ok(heights.length > 30);
      assert.ok(Math.min(...heights) > 7.5 && Math.min(...heights) < 25);
      console.log(
        touch ? 'touch' : 'desktop',
        'sampled frames',
        heights.length,
        'minimum km',
        Math.min(...heights),
      );
      await press('Whole Enceladus');
      await press('Back to Enceladus');
      await p.waitForURL((u) => u.pathname === route && !u.searchParams.has('plumes'));
      await p.waitForFunction(() => !find('Enceladus plume system'));
      await p.goto(route + '?plumes=1');
      await press('About the plumes');
      assert.match(await p.locator('dialog[open] aside').innerText(), /Cassini/);
      await p.goto(link);
      await p.getByText('Cassini · PIA11688', { exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await p.getByRole('button', { name: 'See tiger stripes' }).waitFor();
      await p.waitForURL((u) => !u.searchParams.has('cassini') && u.searchParams.get('plumes') === '1');
      await p.route('**/PIA14599.jpg', (r) => r.abort());
      await press('Cassini’s photographs of Enceladus');
      await p.getByRole('alert').filter({ hasText: 'Photo unavailable' }).waitFor();
      assert.ok(await p.evaluate(() => find('Enceladus plume system').visible));
      await p.unroute('**/PIA14599.jpg');
      await p.goto('/?story=cassini-plumes');
      const report = p.locator('.news-reader h2 a[href*="dark-moon-dramatic-plume"]');
      await report.waitFor();
      await press('Open Cassini’s photograph of Enceladus');
      await p.getByText('Cassini · PIA14599', { exact: true }).waitFor();
      await press('Back to the plume model');
      await p.waitForFunction(() => find('Enceladus plume system')?.visible);
      await press('Back to the story');
      await report.waitFor();
      await press('Explore the plume model');
      await p.waitForFunction(() => find('Enceladus plume system')?.visible);
      await press('Compare ice grains');
      await p.waitForFunction(() => !!find('145 m/s ice grain'));
      await p.keyboard.press('Escape');
      await report.waitFor();
      assert.equal(new URL(p.url()).searchParams.get('story'), 'cassini-plumes');
      assert.deepEqual(errors, []);
    } catch (e) {
      await shot('error');
      console.log(
        p.url(),
        errors.slice(0, 3),
        await p.locator('dialog[open] button').evaluateAll((bs) => bs.map((b) => b.ariaLabel).slice(0, 12)),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await b.close();
}
