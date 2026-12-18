import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const data = JSON.parse(await readFile('src/data/ioHeat.json', 'utf8'));
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await b.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 700 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await p.route('**/*', (r) =>
      r.request().url().startsWith('http://localhost:4318/') ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          scene.traverse((o) => {
            if (
              o.userData.destination?.id === 'jupiter' &&
              o.geometry?.type === 'SphereGeometry' &&
              window.tracking
            ) {
              const distance = o.worldToLocal(eye.position.clone()).length() / o.geometry.parameters.radius;
              window.closest = Math.min(window.closest, distance);
            }
            if (o.userData.destination?.id !== 'io' || o.geometry?.type !== 'SphereGeometry') return;
            window.site = o.worldToLocal(eye.position.clone()).normalize().toArray();
            window.orbit = o.parent.position.toArray();
            const map = o.getObjectByName('JIRAM 4.8 μm');
            if (!map) return;
            window.projectSite = (index) => {
              const point = map.position
                .clone()
                .fromBufferAttribute(map.geometry.attributes.position, index)
                .applyMatrix4(map.matrixWorld)
                .project(eye);
              return [((point.x + 1) * innerWidth) / 2, ((1 - point.y) * innerHeight) / 2];
            };
          });
        };
      });
    });
    await p.goto('http://localhost:4318/?scene=io-heat');
    await p.waitForLoadState('networkidle');
    const command = async (msg) => {
      await p.keyboard.press('v');
      const input = p.getByRole('textbox', { name: 'Command' });
      await input.fill(msg);
      await input.press('Enter');
      await input.waitFor({ state: 'hidden' });
    };
    for (const code of [207, 173, 2]) {
      const index = data.findIndex((row) => row[0] === code);
      const [, lat, west, , designation] = data[index];
      const name = designation || 'JRM002';
      await command('Show me ' + name);
      const label = p.locator('.pilot-source strong');
      await label.waitFor();
      await p.waitForTimeout(1700);
      assert.equal(await label.innerText(), name);
      if (code === 173) {
        await p.getByRole('button', { name: 'Close', exact: true }).click();
        const xy = await p.evaluate((i) => projectSite(i), index);
        if (touch) await p.touchscreen.tap(...xy);
        else await p.mouse.click(...xy);
        await label.waitFor();
        assert.equal(await label.innerText(), name);
      }
      const land = p.getByRole('button', { name: 'Land at ' + name });
      await land.waitFor();
      await p.screenshot({ path: '/tmp/io47-' + touch + code + 'orbit.jpg' });
      const before = await p.evaluate(() => {
        window.tracking = true;
        window.closest = Infinity;
        return orbit;
      });
      if (touch) await land.tap();
      else await land.click();
      await label.waitFor({ state: 'detached' });
      await p.waitForTimeout(2900);
      const [x, y, z] = await p.evaluate(() => site);
      const latitude = (Math.asin(y) * 180) / Math.PI,
        longitude = (360 - (Math.atan2(z, -x) * 180) / Math.PI) % 360;
      console.log(touch, name, [latitude, longitude], [lat, west]);
      await p.screenshot({ path: '/tmp/io47-' + touch + code + 'ground.jpg' });
      assert.ok(Math.abs(latitude - lat) < 0.001 && Math.abs(longitude - west) < 0.001);
      if (code === 207) {
        await p.keyboard.press('v');
        const field = p.getByRole('textbox', { name: 'Command' });
        await field.fill('Why is there lava here?');
        await field.press('Enter');
        await p.getByText(/Europa and Ganymede tug on Io/).waitFor();
        await p.locator('.pilot-nearby img').evaluate(el => el.decode());
        await p.waitForTimeout(450);
        await p.screenshot({ path: '/tmp/io-answer-' + touch + '.jpg' });
        await field.fill('Is this lava real?');
        await field.press('Enter');
        await p.getByText(/The glowing cracks here are imagined/).waitFor();
        assert.ok((await p.evaluate(() => site)).every((v,i)=>Math.abs(v-[x,y,z][i])<.0001));
        await p.getByRole('button', { name: 'Io’s volcanoes' }).waitFor();
        await field.fill('Why does Io have volcanoes?');
        await field.press('Enter');
        const flex = p.getByRole('button', { name: 'Watch Io flex' });
        if (touch) await flex.tap();
        else await flex.click();
        await p.locator('.io-orbit-guide').waitFor();
        await p.waitForTimeout(2100);
        await p.screenshot({ path: '/tmp/io-flex-' + touch + '.jpg' });
        await command('Take me back to my spot');
        await p.locator('.io-orbit-guide').waitFor({state:'detached'});
        await p.waitForTimeout(2900);
        const returned = await p.evaluate(() => site);
        console.log('Back to Loki', returned);
        assert.ok(returned.every((v,i)=>Math.abs(v-[x,y,z][i])<.0001));
      }
      const ground = await p.evaluate(() => orbit);
      assert.notDeepEqual(ground, before);
      await p.keyboard.press('Escape');
      await label.waitFor();
      await p.waitForTimeout(1900);
      const closest = await p.evaluate(() => {
        window.tracking = false;
        return window.closest;
      });
      console.log('Closest approach in Jupiter radii', closest);
      assert.ok(Number.isFinite(closest) && closest > 1);
      assert.equal(await label.innerText(), name);
      assert.notDeepEqual(await p.evaluate(() => orbit), before);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
