import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      isMobile: touch,
      hasTouch: touch,
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|React has detected/.test(m.text())) errors.push(m.text().slice(-300));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (url) => (window.copied = url) },
      });
      window.ms = 0;
      performance.now = () => ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_, scene) => {
          if (!scene.getObjectByName('resonance-plane-io')) return;
          const g = scene.getObjectByName('Io mantle');
          window.original = scene.getObjectByName('Io original orbit');
          window.track = scene.getObjectByName('io guide path');
          const meter = scene.getObjectByName('Io tidal power');
          window.power = meter?.visible ? meter.material.uniforms.power.value : null;
          window.slice = g
            ? {
                oval: g.children[0].children[0].material.uniforms.oval.value,
                stretch: g.parent.scale.x,
                activity: g.children[0].children[0].material.uniforms.activity.value,
                position: g.parent.parent.position.toArray(),
              }
            : null;
        };
      });
    });
    // Sample the bound shader. A stale WebGL binding can disagree with
    // the JavaScript material even though both orbital meshes are correct.
    const reference = () => p.evaluate(() => new Promise((resolve,reject) => {
      const timeout = setTimeout(() => reject(Error('Orbit did not render')), 4000);
      const mesh = window.original;
      if (!mesh?.visible) throw Error('Missing original orbit');
      const previous = mesh.onAfterRender;
      mesh.onAfterRender = renderer => {
        clearTimeout(timeout);
        mesh.onAfterRender = previous;
        const gl = renderer.getContext(), program = gl.getParameter(gl.CURRENT_PROGRAM);
        const read = key => gl.getUniform(program, gl.getUniformLocation(program,key));
        resolve({
          width: read('viewport')[0], alpha: read('strength'),
          near: mesh.geometry.attributes.position.getX(0),
          live: window.track.geometry.attributes.position.getX(0),
        });
      };
    }));
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    const more = async () => {
      if (!(await button('More').isVisible())) {
        if (touch) await p.touchscreen.tap(22, 50);
        else await p.keyboard.press('m');
      }
      await press('More');
    };
    const sample = (count = 1) =>
      p.evaluate(async (n) => {
        const list = [];
        const c = document.createElement('canvas');
        c.width = 180;
        c.height = 150;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 24;
          await new Promise(requestAnimationFrame);
          const source = document.querySelector('[data-solar-canvas] canvas');
          const w = Math.min(source.width, source.height) * 0.51;
          ctx.drawImage(source, (source.width - w) / 2, (source.height - w) / 2, w, w, 0, 0, 180, 150);
          const rgba = ctx.getImageData(0, 0, 180, 150).data;
          let glow = 0;
          for (let i = 0; i < rgba.length; i += 4) if (rgba[i] > 190 && rgba[i] - rgba[i + 2] > 65) glow++;
          list.push({ ...window.slice, glow });
        }
        return list;
      }, count);
    try {
      await p.goto('/?scene=io-flex', { waitUntil: 'networkidle' });
      await sample(48);
      await more();
      await press('Inside Io');
      await sample(24);
      await p.waitForFunction(() => !!window.slice);
      const frames = await sample(192);
      const original = await p.evaluate(() => {
        if (!window.original || window.original.visible) throw Error('Unexpected initial comparison');
        return window.track.geometry.attributes.position.getX(0);
      });
      const count = (key) => [Math.min(...frames.map((f) => f[key])), Math.max(...frames.map((f) => f[key]))];
      console.log({ touch, activity: count('activity'), glow: count('glow'), stretch: count('stretch') });
      assert.ok(count('activity')[0] < 0.01 && count('activity')[1] > 0.95);
      assert.ok(count('stretch')[1] - count('stretch')[0] > 0.16);
      const avg = (group) => group.reduce((sum, f) => sum + f.glow, 0) / group.length;
      assert.ok(
        avg(frames.filter((f) => f.activity > 0.85)) > 1.2 * avg(frames.filter((f) => f.activity < 0.1)),
      );
      const map = p.locator('.io-orbit-guide');
      const diamond=map.locator('[data-flex] rect');
      const target=await diamond.boundingBox();
      const box=await map.boundingBox();
      const io=await map.locator('[data-moon="io"] ellipse').boundingBox();
      const sign=io.y+io.height/2>box.y+box.height/2?-1:1;
      const dy=target.y+target.height/2-(box.y+box.height/2);
      for(const side of [sign,-sign]){
        const point=[target.x+target.width/2,box.y+box.height/2+side*dy];
        if(touch)await p.touchscreen.tap(...point);
        else await p.mouse.click(...point);
        const picked=await sample(12);
        const now=await map.locator('[data-moon="io"] ellipse').boundingBox();
        console.log('Peak',side,picked.at(-1).activity,point,now);
        assert.ok(Math.hypot(now.x+now.width/2-point[0],now.y+now.height/2-point[1])<1);
        assert.equal(picked.at(-1).activity,1);
        assert.deepEqual(picked.at(-1).position,picked[4].position);
      }
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/io-flex-pick-'+touch+'.jpg'});
      await more();
      await press('Halve Io’s eccentricity');
      await sample(8);
      assert.equal(await p.evaluate(()=>window.power), .25);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/io-half-'+touch+'.png'});
      await more();
      await press('Restore original orbit');
      await sample(4);
      assert.equal(await p.evaluate(()=>window.power), null);
      await p.keyboard.press('Space');
      await more();
      await press('Turn off resonant tugs');
      const fading = await sample(48);
      const size = p.viewportSize();
      await p.setViewportSize({ ...size, width: size.width + 20 });
      fading.push(...await sample(144));
      const trace = await reference();
      console.log('Original Io orbit', trace);
      assert.equal(trace.width, size.width + 20);
      assert.equal(trace.near, original);
      assert.ok(trace.live > original && trace.alpha > .7);
      await p.setViewportSize(size);
      await sample(4);
      assert.equal((await reference()).width, size.width);
      const last = fading.at(-1);
      console.log('Tugs off, one Io orbit', last);
      assert.ok(last.oval > .12 && last.oval < .16 && last.activity < .04);
      assert.ok(fading.every((v,i) => !i || v.oval <= fading[i-1].oval));
      assert.ok(last.stretch > 1 && last.stretch < 1.13);
      assert.ok(avg(fading.slice(-32)) < avg(frames.filter(f=>f.activity>.85))*.8);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/io-damped'+touch+'.jpg'});
      await p.keyboard.press('Space');
      const hold = (await sample(20)).at(-1);
      assert.deepEqual((await sample(10)).at(-1), hold);
      await more();
      await press('Copy view link');
      const href = await p.evaluate(() => window.copied);
      assert.ok(href.includes('/section/io/'), href);
      await p.goto(href, { waitUntil: 'networkidle' });
      const restored = (await sample(50)).at(-1);
      assert.ok(href.includes('/forcing/off-'), href);
      assert.equal((await reference()).near, original);
      assert.ok(Math.abs(restored.oval - hold.oval) < .0001);
      assert.ok(Math.abs(restored.stretch - hold.stretch) < 0.001);
      assert.ok(Math.abs(restored.activity - hold.activity) < 0.002);
      await more();
      await press('Restore resonant tugs');
      assert.ok(Math.abs((await sample(5)).at(-1).oval - hold.oval) < .0001);
      await p.keyboard.press('Space');
      const recovery = await sample(192);
      assert.ok(recovery.at(-1).oval > .86 && recovery.some(f=>f.activity>.5));
      await sample(24);
      assert.equal(await p.evaluate(() => window.original.visible), false);
      await p.keyboard.press('Space');
      await p.keyboard.press('o');
      await sample(20);
      await p.keyboard.press('Space');
      const circle = await sample(48);
      assert.equal(await diamond.count(),0);
      assert.ok(circle.every((f) => f.activity === 0 && f.stretch === circle[0].stretch));
      assert.notDeepEqual(circle[0].position, circle.at(-1).position);
      await more();
      await press('Close cutaway');
      await p.waitForFunction(() => window.slice === null);
      assert.deepEqual(errors, []);
    } finally {
      console.log(errors, p.url());
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-final' + touch + '.jpg' });
      await p.close();
    }
  }
} finally {
  await browser.close();
}
