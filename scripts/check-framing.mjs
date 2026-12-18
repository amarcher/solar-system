import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_renderer, _scene, camera) => {
          if (!scene.getObjectByName('planet-axis-earth')) return;
          // Move only Jupiter's invisible tap padding into the foreground to
          // reproduce an overlap independently of today's planetary alignment.
          window.overlapEarth = () => {
            const earth = scene.getObjectByName('planet-axis-earth');
            const pad = scene
              .getObjectByName('planet-axis-jupiter')
              .parent.children.find((o) => o.userData.planetHitArea);
            const point = earth.getWorldPosition(camera.position.clone()).lerp(camera.position, 0.5);
            pad.position.copy(pad.parent.worldToLocal(point));
          };
          window.marked = () =>
            scene.children.length &&
            [...scene.getObjectsByProperty('visible', true)]
              .filter((o) => o.name.startsWith('aim-'))
              .map((o) => o.name);
          // Place a competing giant's invisible pad in front, 20 pixels to
          // the right of a tap that is 15 pixels from Neptune's centre.
          window.compete = (x, y) => {
            const pad = scene
              .getObjectByName('planet-axis-jupiter')
              .parent.children.find((o) => o.userData.planetHitArea);
            const v = camera.position
              .clone()
              .set(((x + 20) * 2) / innerWidth - 1, 1 - (y * 2) / innerHeight, 0.99)
              .unproject(camera);
            v.sub(camera.position)
              .normalize()
              .multiplyScalar(camera.position.length() * 0.5)
              .add(camera.position);
            pad.position.copy(pad.parent.worldToLocal(v));
          };
          window.readView = () => {
            const points = {};
            scene.traverseVisible((o) => {
              const body = o.userData.destination;
              if (body?.kind !== 'planet') return;
              const v = o.getWorldPosition(camera.position.clone()).project(camera);
              points[body.id] = [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2];
            });
            return { points, camera: camera.position.toArray() };
          };
        };
      });
    });
    await page.goto(base.href);
    await page.waitForFunction(() => window.readView && Object.keys(window.readView().points).length >= 9);
    const inspect = async (width, height) => {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(550);
      const { points, camera } = await page.evaluate(() => window.readView());
      for (const [id, [x, y]] of Object.entries(points))
        assert.ok(x > 0 && x < width && y > 0 && y < height, JSON.stringify({ id, x, y, width, height }));
      const overlaps = await page.evaluate(() =>
        [...document.querySelectorAll('.scene-label')].flatMap((el) => {
          if (el.classList.contains('scene-label--hidden')) return [];
          const box = el.getBoundingClientRect();
          return Object.entries(window.readView().points)
            .filter(([, [x, y]]) => x > box.left && x < box.right && y > box.top && y < box.bottom)
            .map(([id]) => [id, el.textContent]);
        }),
      );
      assert.deepEqual(overlaps, []);
      console.log(width, height, Object.keys(points).length, camera);
      return { points, camera };
    };
    await inspect(320, 568);
    await inspect(844, 390);
    const { points } = await inspect(touch ? 390 : 1120, touch ? 844 : 760);
    const target = touch ? 'neptune' : 'earth';
    const [x, y] = points[target];
    if (touch) {
      const tx = Math.round(x) - 15,
        ty = Math.round(y);
      await page.evaluate(([x, y]) => window.compete(x, y), [tx, ty]);
      await page.waitForTimeout(120);
      await page.touchscreen.tap(tx, ty);
    } else {
      await page.evaluate(() => window.overlapEarth());
      await page.waitForTimeout(100);
      await page.mouse.move(x, y);
      await page.waitForTimeout(120);
      assert.deepEqual(await page.evaluate(() => window.marked()), ['aim-earth']);
      await page.waitForTimeout(1000);
      assert.deepEqual(await page.evaluate(() => window.marked()), []);
      await page.mouse.click(x, y);
    }
    await page.waitForTimeout(650);
    console.log(target, page.url());
    assert.ok(page.url().includes('/planets/' + target));
    await page.goBack();
    await page.locator('.overview').waitFor();
    await page.mouse.move(56, 80);
    await page.getByRole('button', { name: 'Change view' }).click();
    await page.getByRole('radio', { name: 'Explore', exact: true }).click();
    await inspect(390, 844);
    if (process.env.CAPTURE) await page.screenshot({ path: '/tmp/ExplorePhone.jpg' });
    await inspect(1120, 760);
    await page.mouse.move(65, 100);
    await page.mouse.down();
    await page.mouse.move(225, 125, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    const before = await page.evaluate(() => window.readView().camera);
    assert.ok(Math.abs(before[0]) > 1, 'camera did not orbit');
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.readView().camera);
    assert.ok(Math.hypot(...after.map((v, i) => v - before[i])) < 0.1, 'manual view reset');
    // Revisit the same crowded inner planets regardless of today's date.
    await page.clock.setFixedTime(new Date('2026-12-17T08:00:00Z'));
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(base.href);
    await page.waitForFunction(() => window.readView && Object.keys(window.readView().points).length === 10);
    await inspect(320, 568);
    const earth = page.locator('.scene-label--right', { hasText: 'Earth' });
    await earth.waitFor();
    const neptune = await page.locator('.scene-label', { hasText: 'Neptune' }).boundingBox();
    const [nx] = await page.evaluate(() => window.readView().points.neptune);
    assert.ok(Math.abs(neptune.x + neptune.width / 2 - nx) < 2, 'Neptune label drifted toward Saturn');
    if (touch) await earth.tap();
    else await earth.click();
    await page.waitForURL('**/planets/earth');
    await page.setViewportSize({width:390,height:844});
    await page.goto(base.href);
    await page.waitForFunction(() => window.readView && Object.keys(window.readView().points).length === 10);
    await page.waitForTimeout(900);
    const targetName = touch ? 'Venus' : 'Mars';
    const label = page.getByRole('button',{name:'Explore '+targetName,exact:true});
    await page.waitForFunction(() => document.querySelectorAll('.scene-label--leader').length >= 1);
    const targets = await page.locator('.scene-label').evaluateAll(nodes=>nodes.map(n=>{
      const rect=n.getBoundingClientRect();
      return [n.textContent,n.className,rect.width,rect.height];
    }));
    console.log('Crowded overview',targets.filter(row=>row[1].includes('leader')));
    assert.equal(targets.length,11);
    for (const id of ['Venus','Mars']) {
      const row = targets.find(([name])=>name===id);
      assert.ok(row[1].includes('leader') && row[2]>=24 && row[3]>=24);
    }
    if (process.env.SHOTS && touch) await page.screenshot({path:'/tmp/overview-leaders.jpg',quality:96});
    assert.ok(targets.every(row=>row[2]>20 && row[3]>12));
    if (touch) await label.tap();
    else {
      await page.keyboard.press('Tab');
      for (let i=0; i<20 && !await label.evaluate(el=>el===document.activeElement); i++)
        await page.keyboard.press('Tab');
      assert.ok(await label.evaluate(el=>el===document.activeElement));
      await page.setViewportSize({width:320,height:568});
      await page.waitForTimeout(550);
      assert.ok(await label.evaluate(el=>el===document.activeElement && getComputedStyle(el).opacity==='1'));
      await page.keyboard.press('Enter');
    }
    await page.waitForURL('**/planets/'+targetName.toLowerCase());
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
