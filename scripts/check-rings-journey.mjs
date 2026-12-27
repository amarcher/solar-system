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
      window.scenes = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (name) => scenes.map((s) => s.getObjectByName(name)).find(Boolean);
    });
    const press = async (name, role = 'button') => {
      if (await p.locator('.journey[data-idle],.ice-view[data-idle]').count()) {
        if (touch) await p.touchscreen.tap(15, 300);
        else await p.mouse.move(52, 57);
      }
      await p.getByRole(role, { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const watchGeometry = async (name) => {
      await p.waitForFunction((id) => !!find(id), name);
      await p.evaluate((id) => {
        window.released = false;
        find(id).geometry.addEventListener('dispose', () => { window.released = true; });
      }, name);
    };
    const shot = async (name) => {
      await p.waitForTimeout(1300);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/life-' + touch + '-' + name + '.jpg', quality: 94 });
    };
    try {
      await p.goto(touch ? '/planets/saturn?journey=life-of-rings' : '/');
      if (!touch) {
        await press('Explore scenes');
        await shot('menu');
        await press('The Life and Death of Rings journey', 'link');
      }
      const steps = [
        ['A moon held together', 'See the wide orbit after three hours', 'ring-wide'],
        ['A moon comes apart', 'Trace the breakup', 'ring-close'],
        ['The shepherd', 'Compare the wakes without Pan', 'ring-pan'],
        ['Inside the A ring', 'Go down to the ice', 'ice'],
        ['Rain from space', 'Trace charged grains', 'ring-rain'],
      ];
      for (const [i, [title, demo, slug]] of steps.entries()) {
        if (i) await press('Next stop');
        await p.getByRole('button', { name: 'About this stop · ' + title }).waitFor();
        await p.waitForURL((u) => u.searchParams.get('stop') === slug);
        console.log(touch, slug);
        if (i === 0) {
          await press('About this stop · ' + title);
          await shot('notes');
          await press('Pause journey');
          await press('Resume journey');
        }
        if (i === 2) await p.waitForFunction(() => window.released);
        if (i === 2 || i === 3) await p.reload();
        await press(demo);
        if (i === 0)
          await p.waitForFunction(() => document.querySelector('.ice-view input')?.value === '180');
        if (i === 1) await p.waitForFunction(() => !!find('Inner fragment'));
        if (i === 2) await p.waitForFunction(() => find('Inner wake')?.material.uniforms.pull.value === 0);
        if (i === 3) {
          await p.waitForFunction(() => find('A ring ice')?.parent.position.y === 0);
          await press('Freeze at impact');
          const sample = async t => {
            await p.waitForFunction(value => find('Colliding ice 0').material.uniforms.elapsed.value === value, t);
            // The elapsed getter changes synchronously. Wait for the renderer
            // to submit the corresponding positions and gauge to the GPU.
            await p.evaluate(() => {
              window.sampleDrawn = false;
              const mesh = find('Colliding ice 0');
              const previous = mesh.onAfterRender;
              mesh.onAfterRender = function (...args) {
                previous.apply(this,args);
                window.sampleDrawn = true;
                this.onAfterRender = previous;
              };
            });
            await p.waitForFunction(() => window.sampleDrawn);
            return p.evaluate(() => {
              const gauge = find('Rebound distances');
              const [a,b,c,d] = gauge.material.uniforms.spans.value.toArray();
              return { gold: b-a, blue: d-c, visible: gauge.visible, drift: find('A ring ice').material.uniforms.elapsed.value };
            });
          };
          const contact = await sample(0);
          await press('Compare the rebounds');
          const after = await sample(2);
          assert.ok(after.visible && Math.abs(after.gold/after.blue - .45) < 1e-6);
          await shot('rebound');
          await press('Two seconds before impact');
          const before = await sample(-2);
          assert.ok(before.visible && Math.abs(before.gold - after.blue) < 1e-6 && !before.blue);
          assert.equal(before.drift, contact.drift);
          await press('Freeze at impact');
          assert.ok(Math.abs((await sample(0)).gold) < 1e-6);
          console.log('Matched gaps',before,after);
        }
        if (i === 4) await p.waitForFunction(() => find('Charged grains')?.visible);
        if (i === 1) await watchGeometry('Ice moon fragments');
        await shot(i);
      }
      await press('Hide the paths');
      await p.waitForFunction(() => !find('Charged grains').visible);
      await press('Show the paths');
      await press('Pause ring rain');
      const clock = () => p.evaluate(() => find('Charged grains').material.uniforms.clock.value);
      await p.waitForTimeout(300);
      const t = await clock();
      await p.waitForTimeout(500);
      assert.equal(await clock(), t);
      await press('Resume ring rain');
      await p.waitForTimeout(600);
      assert.ok((await clock()) > t);
      await p.reload();
      await press('Trace charged grains');
      await watchGeometry('Charged grains');
      await press('End journey');
      await press('Back to ring ice');
      await p.waitForFunction(() => window.released);
      await press('Back to Saturn');
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(
        p.url(),
        errors.join(' ').slice(-600),
        await p.locator('dialog[open] button').evaluateAll((a) => a.map((b) => b.ariaLabel)),
      );
      await p.screenshot({ path: '/tmp/life-error.jpg' });
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
