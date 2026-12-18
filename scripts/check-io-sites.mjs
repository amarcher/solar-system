import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const data = JSON.parse(await readFile('src/data/ioHeat.json', 'utf8'));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const width = touch ? 390 : 1040,
      height = touch ? 844 : 650;
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(0, 300));
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === 'http://localhost:4318' ? r.continue() : r.abort(),
    );
    p.setDefaultTimeout(4000);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (link) => {
            window.copied = link;
            window.orbitAtCopy = window.map.parent.parent.position.toArray();
          },
        },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (gl, scene, eye) => {
          const map = scene.getObjectByName('JIRAM 4.8 μm');
          if (!map) return;
          const center = map.parent.parent.parent.getWorldPosition(map.position.clone());
          window.minDistance = Math.min(window.minDistance ?? Infinity, eye.position.distanceTo(center));
          window.map = map;
          window.point = (i) => {
            const world = map.position
              .clone()
              .fromBufferAttribute(map.geometry.attributes.position, i)
              .applyMatrix4(map.matrixWorld);
            const screen = world.clone().project(eye);
            return [((screen.x + 1) * innerWidth) / 2, ((1 - screen.y) * innerHeight) / 2];
          };
        };
      });
    });
    await p.goto('http://localhost:4318/?scene=kraken');
    await p.waitForLoadState('networkidle');
    const tap = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    for (const [id, name] of [
      [207, 'Loki Patera'],
      [173, 'Pele'],
      [168, 'Chors Patera'],
      [2, 'JRM002'],
    ]) {
      const index = data.findIndex((row) => row[0] === id);
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill(id === 207 ? 'Show me the brightest hot spot on Io' : 'Find ' + name);
      await field.press('Enter');
      const label = p.locator('.pilot-source strong');
      await label.waitFor();
      assert.equal(await label.innerText(), name);
      // A cross-planet approach lasts 1.55 s. Local turns last 0.92 s.
      await p.waitForTimeout(id === 207 ? 2000 : 1350);
      await p.waitForFunction(() => window.map);
      const get = () => p.evaluate((i) => [...point(i), map.material.uniforms.chosen.value], index);
      const [x, y, chosen] = await get();
      console.log({ touch, name, x, y, chosen, errors });
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/io-' + id + '-' + touch + '.jpg', quality: 95 });
      assert.equal(chosen, index);
      const lit = await p.evaluate(async (i) => {
        await new Promise((r) => requestAnimationFrame(r));
        const canvas = document.querySelector('[data-solar-canvas] canvas');
        const crop = document.createElement('canvas');
        crop.width = crop.height = 42;
        const ctx = crop.getContext('2d');
        const [cx, cy] = point(i);
        ctx.drawImage(
          canvas,
          Math.round((cx * canvas.width) / innerWidth) - 21,
          Math.round((cy * canvas.height) / innerHeight) - 21,
          42,
          42,
          0,
          0,
          42,
          42,
        );
        const rgba = ctx.getImageData(0, 0, 42, 42).data;
        let count = 0;
        for (let j = 0; j < 42 * 42; j++) {
          const r = Math.hypot((j % 42) - 20.5, Math.floor(j / 42) - 20.5);
          if (r > 14 && r < 19 && rgba[4 * j + 1] > 165) count++;
        }
        return count;
      }, index);
      console.log('bright ring pixels', lit);
      assert.ok(lit > 50);
      assert.ok(Math.hypot(x - width / 2, y - height / 2) < 20);
      if (id === 207) {
        await label.waitFor({ state: 'detached' });
        await p.waitForFunction(() => window.map.material.uniforms.chosen.value === -1);
      } else await p.getByRole('button', { name: 'Close', exact: true }).click();
      const [px, py] = await get();
      await tap(px, py);
      await label.waitFor();
      assert.equal(await label.innerText(), name);
      if (touch && id === 173) {
        await p.getByRole('button', { name: 'Close', exact: true }).click();
        const session = await p.context().newCDPSession(p);
        const [x, y] = await get();
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await p.waitForTimeout(700);
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      } else await p.getByRole('button', { name: 'Inspect hot spot' }).click();
      const info = p.locator('[data-panel="info"]');
      assert.match(await info.innerText(), new RegExp('JRM' + String(id).padStart(3, '0')));
      assert.ok((await info.innerText()).includes(data[index][3].toPrecision(3) + ' GW/μm'));
      await p.waitForTimeout(300);
      const box = await info.boundingBox();
      const [markX,markY] = await get();
      assert.ok(box.x+box.width < markX-20 || box.y > markY+20, 'notes overlap the selected glow');
      assert.ok(await info.evaluate(el=>el.scrollWidth<=el.clientWidth),'notes overflow horizontally');
      const nasa=info.getByRole('link',{name:/NASA/});
      if (id===2) assert.equal(await nasa.count(),0);
      else assert.match(await nasa.getAttribute('href'),/^https:\/\/(www|science)\.nasa\.gov\//);
      if (id !== 2) {
        const open = p.getByRole('button', { name: 'Spacecraft image of ' + name });
        const press = button => touch ? button.tap() : button.click();
        await press(open);
        const dialog = p.locator('dialog.jupiter-photo');
        const img = dialog.locator('img');
        await img.waitFor();
        await img.evaluate(el=>el.decode());
        const pia = {207:'26525',173:'02510',168:'26371'}[id];
        assert.equal(await img.getAttribute('src'), '/scenes/PIA'+pia+'.jpg');
        const fit = await img.boundingBox();
        assert.ok(fit.x>=-.01 && fit.y>=60 && fit.x+fit.width<=width+.1 && fit.y+fit.height<=height-60);
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/io-photo-'+id+'-'+touch+'.jpg',quality:96});
        await press(dialog.getByRole('button',{name:'Zoom in'}));
        const zoom = await img.boundingBox();
        assert.ok(zoom.width>fit.width*1.8);
        const center = (width / 2 - zoom.x) / zoom.width;
        assert.ok(Math.abs(center - {207:.655,173:.732,168:.455}[id]) < .01);
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/io-zoom-'+id+'-'+touch+'.jpg',quality:96});
        await press(dialog.getByRole('button',{name:'Full image'}));
        assert.deepEqual(await img.boundingBox(), fit);
        await press(dialog.getByRole('button',{name:'Return to scene'}));
        await info.waitFor();
        assert.equal((await get())[2],index);
      }
      if (process.env.SHOTS && id === 207) await p.screenshot({ path: '/tmp/io-info-' + touch + '.jpg' });
      if (id === 207) {
        assert.match(await info.innerText(), /ranks 1 of 266/);
        const arrow = p.getByRole('button', { name: 'Next fainter hot spot' });
        if (touch) await arrow.tap();
        else await arrow.click();
        await label.waitFor();
        assert.equal(await label.innerText(), 'Kurdalagon Patera');
        const next = data.findIndex((row) => row[0] === 146);
        await p.waitForTimeout(1400);
        const follow = await p.evaluate(
          (i) => ({ chosen: map.material.uniforms.chosen.value, position: point(i) }),
          next,
        );
        console.log('Next reading', follow);
        assert.equal(follow.chosen, next);
        assert.ok(Math.hypot(follow.position[0] - width / 2, follow.position[1] - height / 2) < 22);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-next-' + touch + '.jpg', quality: 96 });
        await p.keyboard.press('v');
        const ask = p.getByRole('textbox', { name: 'Command' });
        await ask.fill('Why is that spot so bright?');
        await ask.press('Enter');
        await p.locator('form [role=status]').filter({hasText:'Kurdalagon Patera averaged'}).waitFor();
        assert.equal(await p.evaluate(() => map.material.uniforms.chosen.value), next);
        await ask.fill('Compare this with Loki');
        await ask.press('Enter');
        await p.waitForFunction(() =>
          document.querySelector('form [role=status]')?.textContent.includes('1.46 times'),
        );
        assert.equal(await p.evaluate(() => map.material.uniforms.chosen.value), next);
      }
      await p.getByRole('button', { name: 'Close', exact: true }).click();
    }
    await p.keyboard.press('v');
    await p.getByRole('textbox', { name: 'Command' }).fill('Find Pele on Io');
    await p.keyboard.press('Enter');
    const copy = p.getByRole('button', { name: 'Copy view link' });
    await copy.waitFor();
    await p.waitForTimeout(1100);
    if (touch) await copy.tap();
    else await copy.click();
    const href = await p.evaluate(() => window.copied);
    const orbitAtCopy = await p.evaluate(() => window.orbitAtCopy);
    console.log(href);
    const distance = await p.evaluate(() => window.minDistance);
    console.log('closest camera in Jupiter radii', distance / 0.9);
    assert.ok(distance / 0.9 > 1.09);
    const portrait = !touch;
    await p.setViewportSize(portrait ? { width: 390, height: 844 } : { width: 1040, height: 650 });
    await p.goto(href);
    const url = new URL(p.url());
    assert.equal(url.searchParams.get('jiram'), 'JRM173');
    const phase = Number(url.searchParams.get('viewpoint').split(',')[5]);

    await p.waitForFunction(() => window.map);
    await p.waitForTimeout(1200);
    assert.equal(await p.locator('.pilot-source strong').innerText(), 'Pele');
    const site = data.findIndex((row) => row[0] === 173);
    const sample = () =>
      p.evaluate((i) => {
        const [x, y] = point(i);
        return {
          error: Math.hypot(x - innerWidth / 2, y - innerHeight / 2),
          chosen: map.material.uniforms.chosen.value,
          orbit: map.parent.parent.position.toArray(),
        };
      }, site);
    const first = await sample();
    console.log({ portrait, phase, first });
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/shared-io-' + portrait + '.jpg', quality: 96 });
    assert.equal(first.chosen, site);
    assert.ok(first.orbit.every((v, i) => Math.abs(v - orbitAtCopy[i]) < 1e-5));
    assert.ok(first.error < 21);
    await p.waitForTimeout(350);
    assert.deepEqual((await sample()).orbit, first.orbit);
    await p.keyboard.press('Space');
    await p.waitForTimeout(450);
    assert.notDeepEqual((await sample()).orbit, first.orbit);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
