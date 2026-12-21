import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1150, height: 720 },
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|Maximum update depth|React has detected/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.levels = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (renderer) => {
          const sky = s.getObjectByName('Mercury solar disk');
          if (!sky || !window.sampling) return;
          const gl = renderer.getContext(),
            h = gl.drawingBufferHeight;
          const row = new Uint8Array(h * 4);
          gl.readPixels(gl.drawingBufferWidth >> 1, 0, 1, h, gl.RGBA, gl.UNSIGNED_BYTE, row);
          let white = 0;
          for (let i = 0; i < h; i++) if (row[4 * i + 2] > 223) white++;
          levels.push([sky.material.uniforms.angle.value, white]);
        };
      });
    });
    const press = async (name) => {
      if (touch) await p.touchscreen.tap(15, 260);
      else await p.mouse.move(52, 57);
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    try {
      await p.goto(touch ? '/planets/mercury?dawn=1' : '/planets/mercury');
      if (!touch) {
        await press('Explore scenes at Mercury');
        await press('Double sunrise');
      }
      const slider = p.getByRole('slider', { name: 'Earth days from perihelion' });
      await slider.waitFor();
      await p.waitForFunction(
        () => Number(document.querySelector('dialog[open] input[type=range]')?.value) > -8.4,
      );
      await press('Replay sunrise');
      if (!touch) {
        await p.keyboard.press('c');
        await p.evaluate(() => (window.sampling = true));
        await p.waitForFunction(() => levels.at(-1)?.[0] > 0.042, undefined, { timeout: 57000 });
        const levels = await p.evaluate(() => {
          window.sampling = false;
          return window.levels;
        });
        const phases = [];
        for (const [, n] of levels) if (phases.at(-1) !== n > 3) phases.push(n > 3);
        console.log('Rendered solar limb', levels.length, phases);
        assert.deepEqual(phases, [false, true, false, true]);
        await p.keyboard.press('c');
      }
      await slider.evaluate((s) => {
        s.value = '-4';
        s.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.waitForTimeout(240);
      assert.equal(await slider.inputValue(), '-4');
      await press('Try a circular orbit');
      assert.equal(await slider.inputValue(), '-4');
      await press('Restore elliptical orbit');
      await press('Resume motion');
      await p.waitForTimeout(430);
      assert.ok(Number(await slider.inputValue()) > -4);
      await press('About the double sunrise');
      await p.getByText(/Regional elevations use MESSENGER/).waitFor();
      await press('About the double sunrise');
      await press('Ice on Mercury');
      const time = p.getByRole('slider', { name: 'Sun hour angle in degrees' });
      await p.waitForFunction(() => Number(document.querySelector('dialog[open] input[type=range]')?.value) > -54);
      await p.waitForURL((u) => u.searchParams.get('site') === 'prokofiev');
      await time.evaluate((s) => {
        s.value = '0';
        s.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.waitForTimeout(240);
      assert.equal(await time.inputValue(), '0');
      const lit = await p.screenshot();
      await press('Hide cold traps');
      await p.waitForTimeout(250);
      assert.ok(!lit.equals(await p.screenshot()));
      await press('About Prokofiev');
      await p.getByText(/no direct sun/).waitFor();
      await press('About Prokofiev');
      await press('Double sunrise on Mercury');
      await p.waitForURL((u) => !u.searchParams.has('site'));
      await slider.waitFor();
      await press('Back to Mercury');
      await p.waitForFunction(() => !location.search.includes('dawn=1'));
      await press('Explore scenes at Mercury');
      await p.getByRole('button', { name: 'Fly over Mercury' }).waitFor();
      await p.getByRole('button', { name: 'Ice on Mercury', exact: true })[touch ? 'tap' : 'click']();
      await time.waitFor();
      await press('Back to Mercury');
      assert.deepEqual(errors, []);
      console.log('Mercury, compare, resume, return', touch);
    } catch (e) {
      console.error(
        errors,
        p.url(),
        await p.locator('dialog[open] button').evaluateAll((a) => a.map((b) => b.ariaLabel || b.textContent)),
      );
      await p.screenshot({ path: '/tmp/mfail.jpg' });
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
