import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 670 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID|Maximum update depth/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, opts) {
        return get.call(this, type, type === 'webgl2' ? { ...opts, preserveDrawingBuffer: true } : opts);
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          const deck = s.getObjectByName('weather-jupiter');
          if (!deck?.visible) return;
          window.material = deck.material;
          window.u = deck.material.uniforms;
          if (window.samples) samples.push([u.seconds.value, ...u.storm.value.toArray()]);
        };
      });
    });
    const shot = async (id) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/lightning-' + touch + '-' + id + '.jpg', quality: 95 });
    };
    const button = (name) => p.getByRole('button', { name, exact: true });
    const press = (name) => button(name)[touch ? 'tap' : 'click']();
    const more = async () => {
      if (!(await button('More').isVisible())) await p.keyboard.press('m');
      await press('More');
    };
    try {
      await p.goto('/planets/jupiter?scene=orbit&clouds=1', { waitUntil: 'networkidle' });
      await p.waitForFunction(() => window.u?.opacity.value > 0.99);
      await p.waitForTimeout(1300);
      assert.equal(await p.evaluate(() => u.storm.value.w), 0);
      if (!touch) {
        if (!(await button('Hover').isVisible())) await p.keyboard.press('m');
        await press('Hover');
        await p.waitForTimeout(900);
      }
      await shot('entry');
      await more();
      await p.evaluate(() => (window.samples = []));
      await press('Show lightning');
      await p.waitForFunction((t) => u.storm.value.w > (t ? 0.7 : 0.95), touch);
      if (!touch) await p.keyboard.press('Space');
      await shot('glow');
      await p.waitForTimeout(250);
      const read = () => p.evaluate(() => u.storm.value.toArray());
      const held = await read();
      await p.waitForTimeout(800);
      assert.deepEqual(await read(), held);
      // Compare the same paused view. Muting only the emission in the shader
      // leaves advection, density, viewing direction and sunlight unchanged.
      if (!touch) {
        const stats = await p.evaluate(async () => {
          const mat = window.material;
          const shader = mat.fragmentShader;
          const sample = async () => {
            for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
            const c = document.createElement('canvas');
            c.width = 320;
            c.height = 200;
            const ctx = c.getContext('2d');
            ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 320, 200);
            return ctx.getImageData(0, 0, 320, 200).data;
          };
          const lit = await sample();
          mat.fragmentShader = shader.replace('if(storm.w>0.)', 'if(false)');
          mat.needsUpdate = true;
          const dark = await sample();
          mat.fragmentShader = shader;
          mat.needsUpdate = true;
          const restored = await sample();
          let brighter = 0,
            peak = 0,
            drift = 0;
          for (let i = 2; i < lit.length; i += 4) {
            if (lit[i] - dark[i] > 8) brighter++;
            peak = Math.max(peak, lit[i] - dark[i]);
            drift = Math.max(drift, Math.abs(lit[i] - restored[i]));
          }
          return { brighter, peak, drift };
        });
        console.log(stats);
        assert.ok(stats.brighter > 120 && stats.peak > 15 && stats.drift < 2);
        await p.keyboard.press('Space');
        if (!(await button('Fly').isVisible())) await p.keyboard.press('m');
        await press('Fly');
        await p.waitForFunction(() => u.storm.value.w === 0);
        const frames = await p.evaluate(() => samples);
        console.log('Animated frames', frames.length, 'peak', Math.max(...frames.map((row) => row[4])));
        assert.ok(frames.length > 20);
      }
      await more();
      await press('Hide lightning');
      await p.waitForFunction(() => u.storm.value.w === 0);
      assert.deepEqual(errors, []);
      console.log('Lightning toggle and hold', touch);
    } catch (e) {
      console.log(
        errors,
        await p.evaluate(() => [
          window.u?.storm.value.toArray(),
          Array.from(document.querySelectorAll('.pilot button'), (b) => b.ariaLabel),
        ]),
      );
      await shot('error');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
