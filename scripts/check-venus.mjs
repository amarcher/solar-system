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
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = () => {
          const sky = s.getObjectByName('Venus cloud deck');
          if (!sky) return;
          const h = sky.material.uniforms.height.value;
          window.h = h;
          const gas = s.getObjectByName('Venus gas volume');
          window.gas = gas ? {volume:gas.scale.x ** 3, warm:gas.material.uniforms.thermal.value} : null;
          if (window.flight) flight.push(h);
        };
      });
    });
    const press = async (name) => {
      if (await p.locator('.ice-view[data-idle]').count()) {
        if (touch) await p.touchscreen.tap(15, 260);
        else await p.mouse.move(52, 57);
      }
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    try {
      await p.goto(touch ? '/planets/venus?descent=1' : '/planets/venus');
      if (!touch) {
        await press('Explore scenes at Venus');
        await press('Descent to Venus');
      }
      await p.waitForFunction(() => Number.isFinite(window.h), null, { timeout: 18000 });
      await press('Show instruments');
      await press('Stop at Earth pressure');
      await p.waitForFunction(() => Math.abs(h - 50.4) < 0.005);
      assert.match(await p.locator('.venus-reading').textContent(), /1.01 bar/);
      await press('Show pressure balloon');
      await p.waitForFunction(()=>window.gas && Math.abs(gas.volume-1)<.0001);
      assert.equal(new URL(p.url()).searchParams.get('balloon'),'1');
      await press('Hide instruments');
      if (!touch) {
        await p.keyboard.press('c');
        await p.waitForTimeout(500);
        const a = await p.screenshot();
        await p.waitForTimeout(450);
        assert.ok(a.equals(await p.screenshot()), 'paused cloud motion');
        await p.keyboard.press('c');
      }
      await press('Resume motion');
      await p.waitForFunction(() => h < 48);
      await press('Land on Venus');
      await p.waitForFunction(() => h === 0);
      await p.waitForFunction(()=>gas && !gas.warm && Math.abs(gas.volume-.01095)<.0001);
      await press('Show instruments');
      await press('Match air temperature');
      await p.waitForFunction(()=>gas.warm && Math.abs(gas.volume-.0232)<.0001);
      assert.equal(new URL(p.url()).searchParams.get('balloon'),'thermal');
      await press('Hold gas temperature constant');
      await p.waitForFunction(()=>!gas.warm && Math.abs(gas.volume-.01095)<.0001);
      await press('Hide instruments');
      await press('Show the greenhouse effect');
      await p.waitForFunction(()=>!window.gas && !location.search.includes('balloon'));
      await press('Pause motion');
      await press('Hide infrared paths');
      await press('About Venus descent');
      await p.getByText(/Regional elevations use Magellan/).waitFor();
      await press('About Venus descent');
      if (!touch) {
        await press('Replay descent');
        await p.keyboard.press('c');
        await p.evaluate(() => (window.flight = []));
        await p.waitForFunction(() => flight.at(-1) === 0, null, { timeout: 90000 });
        const samples = await p.evaluate(() => flight);
        assert.ok(
          samples[0] > 75 && samples.length > 475 && samples.every((h, i) => !i || h <= samples[i - 1]),
        );
        console.log('Continuous descent frames', samples.length);
        await p.keyboard.press('c');
      }
      await press('Back to Venus');
      await p.waitForFunction(() => !location.search.includes('descent=1'));
      await press('Explore scenes at Venus');
      await p.getByRole('button', { name: 'Fly over Venus' }).waitFor();
      assert.deepEqual(errors, []);
      console.log('Venus, pressure, touchdown, heat and return', touch);
    } catch (e) {
      console.error(
        errors,
        p.url(),
        await p.locator('dialog[open] button').evaluateAll((a) => a.map((b) => b.ariaLabel || b.textContent)),
      );
      await p.screenshot({ path: '/tmp/vfail.jpg' });
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
